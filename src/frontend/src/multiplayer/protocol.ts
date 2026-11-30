/**
 * The multiplayer wire catalog and its codecs, mirrored from the backend.
 *
 * The frontend half of the protocol: the same message unions and payload shapes as
 * `src/backend/src/game/protocol.ts`, the same `MAX_MESSAGE_BYTES` cap, and the same
 * accept/reject behaviour for the client codec (parity is pinned by replaying the
 * backend's fixture set verbatim in `protocol.test.ts`). Everything here is pure:
 * text in, plain data out — no sockets, no timers, no DOM, no storage.
 *
 * Direction split (mirrors the backend, which only decodes client frames):
 * - `parseClientMessage` decodes/validates what this client sends (kept identical to the
 *   backend decoder so both ends agree on every fixture);
 * - `parseServerMessage` decodes/validates what the transport receives — the frontend's
 *   real decode path — returning the pinned shape (extra fields dropped, defensive
 *   copies of every nested array/object) or `{ ok: false, error: 'bad_message' }`;
 * - `parseLootboxOpened`/`lootboxOpenedMessage` mirror the backend's opener-only grant
 *   codec (AC-24): the payload is the reveal's server authority, so both directions are
 *   validated and copied here;
 * - `miniCubesRemoved` is the batched removal frame (AC-16): the decoder requires a
 *   non-empty player and a non-empty list of non-empty ids and returns a copied array; the
 *   parity builder validates and copies the same way the backend does, and the legacy
 *   one-id `miniCubeRemoved` shape stays unchanged (AC-9);
 * - `activityEvent` is the additive server-only feed frame (`live-activity-feed`):
 *   `parseActivityEvent` enforces the shared validation matrix and returns the pinned shape,
 *   `activityEventMessage` re-validates and copies (throwing `TypeError` on an invalid
 *   payload), and `parsePlacement` decodes the optional `activity` ring on
 *   `welcome`/`worldEntered` (absent → `[]`, over 20 or an invalid entry → `bad_message`).
 *   The client catalog is unchanged, so a client `activityEvent` frame is `bad_message`;
 * - `leaderboardUpdate` is the additive server-only ranking frame (`server-live-leaderboard`),
 *   mirrored from `game/protocol.ts`: `parseLeaderboardSnapshot` enforces the shared
 *   validation matrix and returns the pinned shape with fresh copies,
 *   `copyLeaderboardSnapshot` and `leaderboardUpdateMessage` re-validate + copy (throwing
 *   `TypeError` on invalid), and `parsePlacement` decodes the optional `leaderboard` snapshot
 *   on `welcome`/`worldEntered` (absent → omitted, invalid or a `serverId` differing from the
 *   enclosing placement → `bad_message`). The client catalog is unchanged, so a client
 *   `leaderboardUpdate` frame is `bad_message`;
 * - `encodeClientMessage` serialises one client message into the single JSON text frame;
 * - the diagnostic `ping`/`pong` pair is additive and mirrors the backend exactly: a
 *   `ping` is accepted only with a finite numeric `t`, a `pong` echo is decoded the same
 *   way, and `pongMessage(t)` builds the exact `{"type":"pong","t":…}` frame (AC-23);
 * - `leave` is the additive, self-only client frame (`presence-and-activity-liveness`):
 *   `parseClientMessage` accepts exactly `{ type: 'leave' }`, drops extra fields like every
 *   catalog message and adds no server message variant — the server removes only the
 *   sending connection's member and reports it through the existing `memberLeft`. The
 *   shared `ACTIVITY_EVENT_TTL_MS` is mirrored here verbatim from `game/protocol.ts`.
 * - `MemberState.appearance` is the additive public appearance projection
 *   (`remote-spaceship-customization` AC-7/AC-8/AC-9), mirrored from `game/protocol.ts`:
 *   optional in the wire type so every accepted member literal keeps compiling, always
 *   normalized on this side. {@link parseAppearance} is the single structural codec (plain
 *   object, ≤ 11 catalog slot keys, non-empty string values ≤ 40 characters, encoded
 *   appearance ≤ 700 UTF-8 bytes) and {@link memberAppearanceOf} is the one read gate
 *   (valid record → fresh copy, absent/invalid → `{}`). The transport decoder normalizes a
 *   present record, the world reducer copies it onto `WorldState.members` and fills `{}` when
 *   the optional field is absent, and a malformed or absent field can therefore never reach a
 *   renderer. The additive
 *   `memberAppearance` server frame replaces one member's record mid-session and
 *   `setAppearance` is the guest loadout report; `stateSync`/`levelAdvanced` gain no field.
 * - `claimAdReward`/`adRewardClaimed` and `Placement.adReward` are the additive rewarded-ads
 *   contract (`rewarded-ads-monetization` AC-14/AC-15), mirrored from `game/protocol.ts`.
 *   The claim id is an opaque 1–64 character string; the reward bounds are non-negative
 *   integers for lootboxes/keys and a finite non-negative number for coins; every
 *   `AdRewardState` timestamp is `null` (where the type allows it) or a **canonical**
 *   ISO-8601 UTC string (`new Date(value).toISOString() === value`). The transport decodes
 *   `adRewardClaimed` and the optional placement `adReward` through the shared codecs and
 *   drops unknown extra fields, exactly like every other catalog frame.
 *
 * Field validation is presence + type only, exactly like the backend: an unknown `type`,
 * a non-JSON frame, a non-object frame, a missing required field or a field of the wrong
 * type decode to `bad_message`. Field *values* are never judged here — `explode.id`,
 * `explode.level` and `cubeCompleted.level` are validated against the member's
 * authoritative cube by the server (AC-14/AC-15), and the client only ever reports what
 * the server told it. `MAX_MESSAGE_BYTES` is exported as the codec constant; the size
 * check itself belongs to the caller (the transport drops oversized frames).
 */

import { isValidSlotIdV3 } from '../game/parts-v3';
import type { CustomizationState, EconomyState, FaceId, MiniCubeId, UpgradeState } from '../game/types';

export type { CustomizationState, EconomyState, FaceId, MiniCubeId, UpgradeState };

/**
 * Pinned message-size cap in bytes (spec § Pinned constants: 1024), mirrored from
 * `game/protocol.ts`. Measured on the raw frame text; the caller drops anything above it.
 */
export const MAX_MESSAGE_BYTES = 1024;

/**
 * Pinned upper bound for a single orientation step count (yaw). The spec defines
 * `yawSteps` in `0..3` and `pitchSteps` in `-1..1`; this constant records the yaw
 * upper bound (the larger of the two).
 */
export const MAX_STEPS = 3;

/** Size cap applied to a `rotate` frame; identical to the global frame cap. */
export const MAX_ROTATE_BYTES = MAX_MESSAGE_BYTES;

/**
 * Pinned per-server activity ring size (`live-activity-feed`), mirrored from
 * `game/protocol.ts`: at most 20 accepted events, newest first (`index 0` is the newest).
 */
export const ACTIVITY_FEED_LIMIT = 20;

/**
 * Pinned activity lifetime (`presence-and-activity-liveness`): an event is fresh iff
 * `serverNow - event.at < ACTIVITY_EVENT_TTL_MS`; at exactly 5000 ms it is expired and never
 * travels in a `welcome`/`worldEntered` snapshot. On this side it is the display lifetime:
 * each event stays on screen for 5000 ms from first receipt. Mirrored verbatim from
 * `game/protocol.ts`.
 */
export const ACTIVITY_EVENT_TTL_MS = 5000;

/**
 * Pinned leaderboard row cap (`server-live-leaderboard`), mirrored from
 * `game/protocol.ts`: a snapshot carries at most the five highest-ranked current members.
 */
export const LEADERBOARD_TOP_LIMIT = 5;

/**
 * Pinned public-appearance bounds (`remote-spaceship-customization` AC-7/AC-9/AC-14),
 * mirrored verbatim from `game/protocol.ts`: at most one entry per catalog slot, part ids of
 * at most 40 characters (the longest catalog id is 30) and a JSON-encoded appearance of at
 * most 700 bytes. The whole worst-case `setAppearance` frame (~473 B) stays far below
 * {@link MAX_MESSAGE_BYTES}.
 */
export const APPEARANCE_MAX_ENTRIES = 11;

export const APPEARANCE_VALUE_MAX_LENGTH = 40;

export const APPEARANCE_JSON_MAX_BYTES = 700;

/**
 * Pinned ad-claim bounds and cooldown, mirrored verbatim from the backend
 * (`game/ads.ts`): an opaque claim id of 1–64 characters and the exactly-24-hour rolling
 * cooldown between successful claims (`rewarded-ads-monetization` AC-14/AC-20).
 */
export const AD_CLAIM_ID_MAX_LENGTH = 64;

export const AD_REWARD_COOLDOWN_MS = 86_400_000;

/** A world-plane point (`z = 0`), exactly as it travels on the wire. */
export interface Position {
  x: number;
  y: number;
}

/** The authoritative board of one level, as sent over the wire. */
export interface CubeState {
  levelIndex: number;
  gridSize: number;
  styleId: string;
  removedIds: string[];
  yawSteps: number;
  pitchSteps: number;
}

/** One server member as broadcast to that server's clients (cube state inlined). */
export interface MemberState {
  playerId: string;
  name: string;
  position: Position;
  levelIndex: number;
  gridSize: number;
  styleId: string;
  removedIds: string[];
  yawSteps: number;
  pitchSteps: number;
  /**
   * The member's public slot→part-id appearance projection (`remote-spaceship-customization`).
   * Optional in the wire type so every accepted member literal keeps compiling and an older
   * backend still decodes; every decode/copy path funnels the field through
   * {@link memberAppearanceOf}, so the runtime record is always `{}` or a valid 11-entry map.
   */
  appearance?: Record<string, string>;
}

/**
 * One accepted per-server activity event (`live-activity-feed`), mirrored from the backend.
 *
 * The envelope is always `id`, `at`, `serverId`, `type`, `playerId`, `name` (in that
 * construction order, which pins the encoded frame) plus the type-specific fields:
 * `level` for the three cube-completion types, `elapsedMs` for `fastClear` and `partId`
 * for `epicLoot`. No field is client-supplied: the decoder validates the shared matrix and
 * drops unknown extra fields.
 */
export type ActivityEvent =
  | {
      id: number;
      at: number;
      serverId: number;
      type: 'cubeCleared';
      playerId: string;
      name: string;
      level: number;
    }
  | {
      id: number;
      at: number;
      serverId: number;
      type: 'fastClear';
      playerId: string;
      name: string;
      level: number;
      elapsedMs: number;
    }
  | {
      id: number;
      at: number;
      serverId: number;
      type: 'levelMilestone';
      playerId: string;
      name: string;
      level: number;
    }
  | {
      id: number;
      at: number;
      serverId: number;
      type: 'epicLoot';
      playerId: string;
      name: string;
      partId: string;
    }
  | {
      id: number;
      at: number;
      serverId: number;
      type: 'memberJoined';
      playerId: string;
      name: string;
    }
  | {
      id: number;
      at: number;
      serverId: number;
      type: 'memberLeft';
      playerId: string;
      name: string;
    };

/**
 * One ranked leaderboard row (`server-live-leaderboard`), mirrored from the backend:
 * server-issued identity plus the member's session counters. Coins, upgrades and account
 * totals are never part of it.
 */
export interface LeaderboardEntry {
  playerId: string;
  name: string;
  cubesCompleted: number;
  clicks: number;
}

/**
 * One server's ranked session snapshot, carried by `leaderboardUpdate` and by the optional
 * `leaderboard` field of `welcome`/`worldEntered`.
 *
 * `entries` is already in server rank order (cubes desc → clicks desc → slot order) and is
 * capped at {@link LEADERBOARD_TOP_LIMIT}; `totals` is summed over **all** current members
 * of the server, including members outside the top five.
 */
export interface LeaderboardSnapshot {
  serverId: number;
  at: number;
  entries: LeaderboardEntry[];
  totals: {
    cubesCompleted: number;
    clicks: number;
    facesDestroyed: number;
  };
}

/**
 * The server-authoritative ad-reward state (`rewarded-ads-monetization` AC-14/AC-15),
 * mirrored from the backend. `lastClaimedAt`/`nextAvailableAt` are canonical ISO-8601 UTC
 * strings or `null` before the first claim; `serverTime` is always canonical. The countdown
 * is derived from `nextAvailableAt - serverTime`, never from the local clock.
 */
export interface AdRewardState {
  lastClaimedAt: string | null;
  nextAvailableAt: string | null;
  serverTime: string;
}

/** One successful ad claim's grant (AC-14/AC-16), mirrored from the backend. */
export interface AdReward {
  lootboxes: number;
  keys: number;
  coins: number;
}

/**
 * The `adRewardClaimed` payload (AC-14): the client's claim id, the grant and the resulting
 * authoritative state. A latest-claim replay carries the same shape without a new grant.
 */
export interface AdRewardClaimed {
  claimId: string;
  reward: AdReward;
  adReward: AdRewardState;
}

/**
 * The opener-only lootbox grant (AC-24): what the opening connection needs to play the
 * reveal, plus the absolute customization state after the open. `parts`/`appearance` are
 * plain maps on the wire; every decode copies them so no caller-owned object is aliased.
 */
export interface LootboxOpened {
  partId: string;
  slot: string;
  rarity: 'rare' | 'epic';
  duplicate: boolean;
  lootboxes: number;
  keys: number;
  parts: Record<string, number>;
  appearance: Record<string, string>;
}

/** The pinned error codes (spec § 8). */
export type ErrorCode =
  | 'bad_message'
  | 'not_joined'
  | 'rate_limited'
  | 'invalid_click'
  | 'invalid_completion'
  | 'resume_failed'
  | 'account_unverified'
  | 'not_authenticated'
  | 'insufficient_funds'
  | 'unknown_upgrade'
  | 'max_level'
  | 'no_lootbox'
  | 'no_key'
  | 'unknown_part'
  | 'not_owned'
  | 'unknown_slot'
  | 'ad_cooldown'
  | 'ad_unavailable';

/** Client → server catalog (spec § 8). */
export type ClientMessage =
  | { type: 'join'; mode?: 'account' | 'guest' }
  | { type: 'rejoin'; token: string }
  | { type: 'explode'; id: MiniCubeId; level: number }
  | { type: 'cubeCompleted'; level: number }
  | { type: 'rotate'; yawSteps: number; pitchSteps: number }
  | { type: 'purchaseUpgrade'; upgradeId: string }
  | { type: 'openLootbox' }
  | { type: 'equipPart'; partId: string }
  | { type: 'unequipPart'; slotId: string }
  | { type: 'setAppearance'; appearance: Record<string, string> }
  | { type: 'claimAdReward'; claimId: string }
  | { type: 'ping'; t: number }
  | { type: 'leave' };

/** Server → client catalog (spec § 8). `hello` is the exact retained `app.ts` envelope. */
export type ServerMessage =
  | { type: 'hello'; serverTime: string }
  | {
      type: 'welcome';
      playerId: string;
      name: string;
      token: string;
      serverId: number;
      maxUsers: number;
      position: Position;
      self: CubeState;
      roster: MemberState[];
      activity?: ActivityEvent[];
      leaderboard?: LeaderboardSnapshot;
      identity: Identity;
      economy?: EconomyState;
      upgrades?: UpgradeState;
      customization?: CustomizationState;
      adReward?: AdRewardState;
    }
  | {
      type: 'worldEntered';
      playerId: string;
      name: string;
      token: string;
      serverId: number;
      maxUsers: number;
      position: Position;
      self: CubeState;
      roster: MemberState[];
      activity?: ActivityEvent[];
      leaderboard?: LeaderboardSnapshot;
      identity: Identity;
      economy?: EconomyState;
      upgrades?: UpgradeState;
      customization?: CustomizationState;
      adReward?: AdRewardState;
    }
  | { type: 'memberJoined'; member: MemberState }
  | { type: 'memberLeft'; playerId: string; reason: 'left' | 'moved' }
  | { type: 'activityEvent'; event: ActivityEvent }
  | { type: 'leaderboardUpdate'; leaderboard: LeaderboardSnapshot }
  | { type: 'cubeRotated'; playerId: string; yawSteps: number; pitchSteps: number }
  | { type: 'memberAppearance'; playerId: string; appearance: Record<string, string> }
  | { type: 'miniCubeRemoved'; playerId: string; id: MiniCubeId }
  | { type: 'miniCubesRemoved'; playerId: string; ids: MiniCubeId[] }
  | {
      type: 'levelAdvanced';
      playerId: string;
      levelIndex: number;
      gridSize: number;
      styleId: string;
      position: Position;
      removedIds: [];
    }
  | {
      type: 'stateSync';
      playerId: string;
      levelIndex: number;
      gridSize: number;
      styleId: string;
      removedIds: string[];
      yawSteps: number;
      pitchSteps: number;
    }
  | { type: 'economyUpdate'; coins: number; clicks: number; facesDestroyed: number; cubesDestroyed: number }
  | { type: 'upgradesUpdate'; upgrades: UpgradeState }
  | { type: 'customizationUpdate'; lootboxes: number; keys: number; parts: Record<string, number>; appearance: Record<string, string> }
  | ({ type: 'lootboxOpened' } & LootboxOpened)
  | ({ type: 'adRewardClaimed' } & AdRewardClaimed)
  | { type: 'error'; code: ErrorCode; detail?: string }
  | { type: 'pong'; t: number };

/** A decoded client frame: either the validated message or the pinned decode failure. */
export type ClientMessageParseResult =
  | { ok: true; message: ClientMessage }
  | { ok: false; error: 'bad_message' };

/** A decoded server frame: either the validated message or the pinned decode failure. */
export type ServerMessageParseResult =
  | { ok: true; message: ServerMessage }
  | { ok: false; error: 'bad_message' };

/** A JSON object, as produced by `JSON.parse` for a well-formed frame. */
type JsonObject = Record<string, unknown>;

export type Identity =
  | { kind: 'account'; accountId: string; username: string }
  | { kind: 'guest'; playerId: string };

/** The placement payload shared by `welcome` (join/resume) and `worldEntered` (a mover). */
export interface Placement {
  playerId: string;
  name: string;
  token: string;
  serverId: number;
  maxUsers: number;
  position: Position;
  self: CubeState;
  roster: MemberState[];
  activity?: ActivityEvent[];
  leaderboard?: LeaderboardSnapshot;
  identity: Identity;
  economy?: EconomyState;
  upgrades?: UpgradeState;
  customization?: CustomizationState;
  adReward?: AdRewardState;
}

/** The payload of an authoritative board message (`stateSync`). */
export interface CubeSync {
  playerId: string;
  levelIndex: number;
  gridSize: number;
  styleId: string;
  removedIds: string[];
  yawSteps: number;
  pitchSteps: number;
}

/** Narrows an arbitrary decoded value to a plain JSON object (arrays and `null` excluded). */
function asJsonObject(value: unknown): JsonObject | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as JsonObject;
}

/** A required string field: non-empty, so `""` can never pass as an identity or an id. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** A required numeric field (JSON numbers are always finite once parsed). */
function isNumber(value: unknown): value is number {
  return typeof value === 'number';
}

/** A finite numeric field: the diagnostic ping's `t` never accepts NaN or Infinity. */
function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** A required integer field (rejects booleans, floats and non-numbers). */
function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/** A positive integer wire field: `0`, negatives, floats and non-numbers are invalid. */
function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/** A finite number `>= 0` wire field (event times and durations). */
function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** An array of strings (the wire `removedIds` shape); `[]` passes. */
function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/** The pinned error codes in catalog order — the only values an `error` frame may carry. */
const ERROR_CODES: readonly ErrorCode[] = [
  'bad_message',
  'not_joined',
  'rate_limited',
  'invalid_click',
  'invalid_completion',
  'resume_failed',
  'account_unverified',
  'not_authenticated',
  'insufficient_funds',
  'unknown_upgrade',
  'max_level',
  'no_lootbox',
  'no_key',
  'unknown_part',
  'not_owned',
  'unknown_slot',
  'ad_cooldown',
  'ad_unavailable',
];

/** A pinned error code (the `error` frame's `code` is a closed set, never free text). */
function isErrorCode(value: unknown): value is ErrorCode {
  return ERROR_CODES.some((code) => code === value);
}

/**
 * Whether `value` is a valid ad claim id: a string of 1–{@link AD_CLAIM_ID_MAX_LENGTH}
 * characters (AC-14), mirrored from the backend's `isValidClaimId`. The id is opaque — no
 * trimming, no charset restriction — because it only has to be stable for replay.
 */
export function isValidClaimId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= AD_CLAIM_ID_MAX_LENGTH;
}

function badClientMessage(): ClientMessageParseResult {
  return { ok: false, error: 'bad_message' };
}

function badServerMessage(): ServerMessageParseResult {
  return { ok: false, error: 'bad_message' };
}

/**
 * Decodes one public appearance projection (AC-7/AC-8/AC-9), mirroring the backend codec.
 *
 * A valid appearance is a plain object (never `null` or an array) with at most
 * {@link APPEARANCE_MAX_ENTRIES} entries, every key one of the 11 v3 catalog slot ids and every
 * value a non-empty string of at most {@link APPEARANCE_VALUE_MAX_LENGTH} characters. The
 * encoded object must not exceed {@link APPEARANCE_JSON_MAX_BYTES} UTF-8 bytes (multi-byte
 * values make the entry/value bounds alone insufficient). Returns a fresh copy in the input key
 * order, or `null` when any rule fails.
 *
 * Part ids are not resolved against the catalog here: the server owns semantic normalization
 * (unknown/wrong-slot ids) and the renderer resolves via `appearanceToShipParamsV3`.
 */
export function parseAppearance(value: unknown): Record<string, string> | null {
  const record = asJsonObject(value);
  if (record === null) {
    return null;
  }
  const keys = Object.keys(record);
  if (keys.length > APPEARANCE_MAX_ENTRIES) {
    return null;
  }
  const appearance: Record<string, string> = {};
  for (const key of keys) {
    if (!isValidSlotIdV3(key)) {
      return null;
    }
    const partId = record[key];
    if (!isNonEmptyString(partId) || partId.length > APPEARANCE_VALUE_MAX_LENGTH) {
      return null;
    }
    appearance[key] = partId;
  }
  if (new TextEncoder().encode(JSON.stringify(appearance)).length > APPEARANCE_JSON_MAX_BYTES) {
    return null;
  }
  return appearance;
}

/** Defensive copy of an appearance record (same key order, fresh object). */
export function copyAppearance(appearance: Record<string, string>): Record<string, string> {
  const copy: Record<string, string> = {};
  for (const key of Object.keys(appearance)) {
    copy[key] = appearance[key];
  }
  return copy;
}

/**
 * Normalizes a member's optional appearance (AC-7): the validated copy when the field is a
 * valid record, otherwise `{}`. This is the single read gate — a member without the optional
 * field (legacy backend or an accepted literal) and a malformed record both read as `{}`, and a
 * valid record is always a fresh copy the caller cannot alias.
 */
export function memberAppearanceOf(member: MemberState): Record<string, string> {
  return parseAppearance(member.appearance) ?? {};
}

/**
 * Decodes one `ActivityEvent` payload (the shared validation matrix from the spec).
 *
 * Returns the pinned shape with exactly the documented fields (unknown extras are dropped)
 * or `null` when any rule fails: positive-integer `id`/`serverId`/`level`, finite
 * non-negative `at`/`elapsedMs`, non-empty `playerId`/`name`/`partId`, the closed six-type
 * union and the type-specific required fields. Every returned object is a fresh value; the
 * key order is the pinned wire order (`id`, `at`, `serverId`, `type`, `playerId`, `name`,
 * then `level` / `elapsedMs` / `partId`).
 */
export function parseActivityEvent(value: unknown): ActivityEvent | null {
  const frame = asJsonObject(value);
  if (frame === null) {
    return null;
  }

  const { id, at, serverId, type, playerId, name } = frame;
  if (!isPositiveInteger(id) || !isNonNegativeFiniteNumber(at) || !isPositiveInteger(serverId)) {
    return null;
  }
  if (!isNonEmptyString(playerId) || !isNonEmptyString(name)) {
    return null;
  }

  switch (type) {
    case 'cubeCleared':
    case 'levelMilestone': {
      const level = frame.level;
      if (!isPositiveInteger(level)) {
        return null;
      }
      if (type === 'cubeCleared') {
        return { id, at, serverId, type: 'cubeCleared', playerId, name, level };
      }
      return { id, at, serverId, type: 'levelMilestone', playerId, name, level };
    }

    case 'fastClear': {
      const level = frame.level;
      const elapsedMs = frame.elapsedMs;
      if (!isPositiveInteger(level) || !isNonNegativeFiniteNumber(elapsedMs)) {
        return null;
      }
      return { id, at, serverId, type: 'fastClear', playerId, name, level, elapsedMs };
    }

    case 'epicLoot': {
      const partId = frame.partId;
      if (!isNonEmptyString(partId)) {
        return null;
      }
      return { id, at, serverId, type: 'epicLoot', playerId, name, partId };
    }

    case 'memberJoined':
      return { id, at, serverId, type: 'memberJoined', playerId, name };

    case 'memberLeft':
      return { id, at, serverId, type: 'memberLeft', playerId, name };

    default:
      return null;
  }
}

/**
 * Defensive copy of one activity event with the pinned wire key order.
 *
 * The input is expected to be a valid `ActivityEvent`; the exhaustive switch keeps the
 * key order identical to the backend's `copyActivityEvent` and the parser's output.
 */
export function copyActivityEvent(event: ActivityEvent): ActivityEvent {
  switch (event.type) {
    case 'cubeCleared':
      return {
        id: event.id,
        at: event.at,
        serverId: event.serverId,
        type: 'cubeCleared',
        playerId: event.playerId,
        name: event.name,
        level: event.level,
      };

    case 'fastClear':
      return {
        id: event.id,
        at: event.at,
        serverId: event.serverId,
        type: 'fastClear',
        playerId: event.playerId,
        name: event.name,
        level: event.level,
        elapsedMs: event.elapsedMs,
      };

    case 'levelMilestone':
      return {
        id: event.id,
        at: event.at,
        serverId: event.serverId,
        type: 'levelMilestone',
        playerId: event.playerId,
        name: event.name,
        level: event.level,
      };

    case 'epicLoot':
      return {
        id: event.id,
        at: event.at,
        serverId: event.serverId,
        type: 'epicLoot',
        playerId: event.playerId,
        name: event.name,
        partId: event.partId,
      };

    case 'memberJoined':
      return {
        id: event.id,
        at: event.at,
        serverId: event.serverId,
        type: 'memberJoined',
        playerId: event.playerId,
        name: event.name,
      };

    case 'memberLeft':
      return {
        id: event.id,
        at: event.at,
        serverId: event.serverId,
        type: 'memberLeft',
        playerId: event.playerId,
        name: event.name,
      };
  }
}

/**
 * Builds the server-only `activityEvent` frame (parity helper with the backend builder).
 *
 * The event is re-validated through {@link parseActivityEvent} and copied, so an invalid
 * payload (despite the static type) throws `TypeError` instead of being encoded. The client
 * catalog has no matching message: a client `activityEvent` frame is `bad_message`.
 */
export function activityEventMessage(event: ActivityEvent): ServerMessage {
  const parsed = parseActivityEvent(event);
  if (parsed === null) {
    throw new TypeError('invalid activityEvent payload');
  }
  return { type: 'activityEvent', event: parsed };
}

/**
 * A non-negative integer wire field: `0` is valid; negatives, floats, `NaN` and non-numbers
 * are not (the session counters and every total).
 */
function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * Decodes one `LeaderboardSnapshot` payload (the shared validation matrix).
 *
 * Returns the pinned shape with exactly the documented fields — positive-integer `serverId`,
 * finite non-negative `at`, 0…{@link LEADERBOARD_TOP_LIMIT} entries with non-empty
 * `playerId`/`name` and non-negative-integer counters, and a `totals` object with three
 * non-negative-integer counters — or `null` when any rule fails. Unknown extra fields are
 * dropped and every returned object (the entries array, each entry and the totals) is a
 * fresh copy in the pinned wire key order.
 */
export function parseLeaderboardSnapshot(value: unknown): LeaderboardSnapshot | null {
  const frame = asJsonObject(value);
  if (frame === null) {
    return null;
  }

  const { serverId, at, entries, totals } = frame;
  if (!isPositiveInteger(serverId) || !isNonNegativeFiniteNumber(at)) {
    return null;
  }
  if (!Array.isArray(entries) || entries.length > LEADERBOARD_TOP_LIMIT) {
    return null;
  }

  const copiedEntries: LeaderboardEntry[] = [];
  for (const candidate of entries) {
    const entry = asJsonObject(candidate);
    if (entry === null) {
      return null;
    }
    const { playerId, name, cubesCompleted, clicks } = entry;
    if (
      !isNonEmptyString(playerId) ||
      !isNonEmptyString(name) ||
      !isNonNegativeInteger(cubesCompleted) ||
      !isNonNegativeInteger(clicks)
    ) {
      return null;
    }
    copiedEntries.push({ playerId, name, cubesCompleted, clicks });
  }

  const totalsObject = asJsonObject(totals);
  if (totalsObject === null) {
    return null;
  }
  const { cubesCompleted, clicks, facesDestroyed } = totalsObject;
  if (
    !isNonNegativeInteger(cubesCompleted) ||
    !isNonNegativeInteger(clicks) ||
    !isNonNegativeInteger(facesDestroyed)
  ) {
    return null;
  }

  return {
    serverId,
    at,
    entries: copiedEntries,
    totals: { cubesCompleted, clicks, facesDestroyed },
  };
}

/**
 * Defensive copy of one leaderboard snapshot in the pinned wire key order.
 *
 * The input is expected to be a valid `LeaderboardSnapshot`; a payload that no longer
 * satisfies the validation matrix throws `TypeError` instead of leaking a malformed object.
 */
export function copyLeaderboardSnapshot(snapshot: LeaderboardSnapshot): LeaderboardSnapshot {
  const parsed = parseLeaderboardSnapshot(snapshot);
  if (parsed === null) {
    throw new TypeError('invalid leaderboard snapshot');
  }
  return parsed;
}

/**
 * Builds the server-only `leaderboardUpdate` frame (parity helper with the backend builder).
 *
 * The snapshot is re-validated through {@link parseLeaderboardSnapshot} and copied, so an
 * invalid payload (despite the static type) throws `TypeError` instead of being encoded.
 * The client catalog has no matching message: a client `leaderboardUpdate` frame is
 * `bad_message`.
 */
export function leaderboardUpdateMessage(snapshot: LeaderboardSnapshot): ServerMessage {
  const parsed = parseLeaderboardSnapshot(snapshot);
  if (parsed === null) {
    throw new TypeError('invalid leaderboardUpdate payload');
  }
  return { type: 'leaderboardUpdate', leaderboard: parsed };
}

/**
 * Whether `value` is a canonical ISO-8601 UTC timestamp (AC-14): a string whose
 * `toISOString()` round-trip is byte-identical. Date-only (`2026-11-28`), locale
 * (`11/28/2026`), offset (`+01:00`) and invalid dates all fail. `null` is judged by the
 * callers that allow it.
 */
function isCanonicalIsoUtc(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}

/**
 * Decodes one `AdRewardState` payload (AC-14), mirroring the backend codec:
 * `lastClaimedAt`/`nextAvailableAt` are `null` or canonical ISO-8601 UTC strings, and
 * `serverTime` is always canonical. Returns the pinned shape or `null` when any rule fails
 * (a missing field, a non-string or a non-canonical value). Unknown extra fields are
 * dropped, like every other codec here.
 */
export function parseAdRewardState(value: unknown): AdRewardState | null {
  const frame = asJsonObject(value);
  if (frame === null) {
    return null;
  }
  const { lastClaimedAt, nextAvailableAt, serverTime } = frame;
  if (lastClaimedAt !== null && !isCanonicalIsoUtc(lastClaimedAt)) {
    return null;
  }
  if (nextAvailableAt !== null && !isCanonicalIsoUtc(nextAvailableAt)) {
    return null;
  }
  if (!isCanonicalIsoUtc(serverTime)) {
    return null;
  }
  return { lastClaimedAt, nextAvailableAt, serverTime };
}

/**
 * Decodes one `AdReward` payload (AC-14), mirrored from the backend: `lootboxes`/`keys` are
 * integers `>= 0` and `coins` is a finite number `>= 0`. Returns the pinned shape or `null`
 * when any bound fails.
 */
export function parseAdReward(value: unknown): AdReward | null {
  const frame = asJsonObject(value);
  if (frame === null) {
    return null;
  }
  const { lootboxes, keys, coins } = frame;
  if (
    !isNonNegativeInteger(lootboxes) ||
    !isNonNegativeInteger(keys) ||
    !isNonNegativeFiniteNumber(coins)
  ) {
    return null;
  }
  return { lootboxes, keys, coins };
}

/** Defensive copy of one ad-reward state (fresh object, pinned key order). */
export function copyAdRewardState(state: AdRewardState): AdRewardState {
  return {
    lastClaimedAt: state.lastClaimedAt,
    nextAvailableAt: state.nextAvailableAt,
    serverTime: state.serverTime,
  };
}

/** Defensive copy of one ad reward (fresh object, pinned key order). */
export function copyAdReward(reward: AdReward): AdReward {
  return { lootboxes: reward.lootboxes, keys: reward.keys, coins: reward.coins };
}

/**
 * Builds the wire `AdRewardState` from server clock values (AC-14/AC-15), mirroring the
 * backend builder. Both output timestamps are canonical ISO-8601 UTC; `nextAvailableAt` is
 * exactly the pinned 24 h cooldown after `lastClaimedAt` (or `null` before the first claim).
 */
export function adRewardState(
  lastClaimedAtMs: number | null,
  serverTimeMs: number,
): AdRewardState {
  return {
    lastClaimedAt: lastClaimedAtMs === null ? null : new Date(lastClaimedAtMs).toISOString(),
    nextAvailableAt:
      lastClaimedAtMs === null
        ? null
        : new Date(lastClaimedAtMs + AD_REWARD_COOLDOWN_MS).toISOString(),
    serverTime: new Date(serverTimeMs).toISOString(),
  };
}

/**
 * Builds the server-only `adRewardClaimed` frame (parity helper with the backend builder).
 *
 * The payload is re-validated through {@link parseAdReward} and {@link parseAdRewardState}
 * and copied, so an invalid claim id, reward bound or timestamp (despite the static type)
 * throws `TypeError` instead of being encoded.
 */
export function adRewardClaimedMessage(payload: AdRewardClaimed): ServerMessage {
  const reward = parseAdReward(payload.reward);
  const adReward = parseAdRewardState(payload.adReward);
  if (!isValidClaimId(payload.claimId) || reward === null || adReward === null) {
    throw new TypeError('invalid adRewardClaimed payload');
  }
  return { type: 'adRewardClaimed', claimId: payload.claimId, reward, adReward };
}

/** Builds a client `claimAdReward` message (1–64 character opaque claim id). */
export function claimAdRewardMessage(claimId: string): ClientMessage {
  if (!isValidClaimId(claimId)) {
    throw new TypeError('invalid claimAdReward payload');
  }
  return { type: 'claimAdReward', claimId };
}

/**
 * Decodes one client frame.
 *
 * Kept behaviourally identical to the backend decoder (T4) — the same fixtures produce the
 * same results on both ends (parity, AC-20). Field *values* are not judged: the server
 * validates them against the member's authoritative cube (AC-14/AC-15).
 */
export function parseClientMessage(text: string): ClientMessageParseResult {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    return badClientMessage();
  }

  const frame = asJsonObject(decoded);
  if (frame === null) {
    return badClientMessage();
  }

  switch (frame.type) {
    case 'join': {
      if (frame.mode === undefined) {
        return { ok: true, message: { type: 'join' } };
      }
      if (frame.mode !== 'account' && frame.mode !== 'guest') {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'join', mode: frame.mode } };
    }

    case 'rejoin':
      if (!isNonEmptyString(frame.token)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'rejoin', token: frame.token } };

    case 'explode':
      if (!isNonEmptyString(frame.id) || !isNumber(frame.level)) {
        return badClientMessage();
      }
      // The wire type is the `face:row:col` template literal; existence is checked by the
      // server's `validateExplode`, so the decode only guarantees "a non-empty string id".
      return {
        ok: true,
        message: { type: 'explode', id: frame.id as MiniCubeId, level: frame.level },
      };

    case 'cubeCompleted':
      if (!isNumber(frame.level)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'cubeCompleted', level: frame.level } };

    case 'rotate':
      if (!isInteger(frame.yawSteps) || !isInteger(frame.pitchSteps)) {
        return badClientMessage();
      }
      return {
        ok: true,
        message: { type: 'rotate', yawSteps: frame.yawSteps, pitchSteps: frame.pitchSteps },
      };

    case 'purchaseUpgrade':
      if (!isNonEmptyString(frame.upgradeId)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'purchaseUpgrade', upgradeId: frame.upgradeId } };

    case 'openLootbox':
      return { ok: true, message: { type: 'openLootbox' } };

    case 'equipPart':
      if (!isNonEmptyString(frame.partId)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'equipPart', partId: frame.partId } };

    case 'unequipPart':
      if (!isNonEmptyString(frame.slotId)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'unequipPart', slotId: frame.slotId } };

    case 'setAppearance': {
      // Guest loadout report (AC-9): the whole record is validated and copied here, so a
      // non-object/oversized/unknown-slot appearance never reaches the server.
      const appearance = parseAppearance(frame.appearance);
      if (appearance === null) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'setAppearance', appearance } };
    }

    case 'claimAdReward':
      // Rewarded-ads claim intent (AC-14): the id is opaque but bounded to 1–64 characters.
      // The server owns the flag, account, rate limit, replay and cooldown rules.
      if (!isValidClaimId(frame.claimId)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'claimAdReward', claimId: frame.claimId } };

    case 'ping':
      // Diagnostic RTT echo: one finite number, nothing else (AC-23 parity with the
      // backend decoder). A missing, string, boolean or non-finite `t` is bad_message.
      if (!isFiniteNumber(frame.t)) {
        return badClientMessage();
      }
      return { ok: true, message: { type: 'ping', t: frame.t } };

    case 'leave':
      // Additive, self-only close intent (AC-8): exactly `{ type: 'leave' }`; every extra
      // field (including a forged `playerId`) is dropped, so nothing can select another
      // member. The server removes only the sending connection's member.
      return { ok: true, message: { type: 'leave' } };

    default:
      return badClientMessage();
  }
}

/** A world-plane position from the wire (defensive copy), or `null` when malformed. */
function parsePosition(value: unknown): Position | null {
  const position = asJsonObject(value);
  if (position === null || !isNumber(position.x) || !isNumber(position.y)) {
    return null;
  }
  return { x: position.x, y: position.y };
}

/** One authoritative board from the wire (defensive copy of `removedIds`), or `null`. */
function parseCubeState(value: unknown): CubeState | null {
  const cube = asJsonObject(value);
  if (
    cube === null ||
    !isNumber(cube.levelIndex) ||
    !isNumber(cube.gridSize) ||
    !isNonEmptyString(cube.styleId) ||
    !isStringArray(cube.removedIds) ||
    !isInteger(cube.yawSteps) ||
    !isInteger(cube.pitchSteps) ||
    cube.yawSteps < 0 ||
    cube.yawSteps > MAX_STEPS ||
    cube.pitchSteps < -1 ||
    cube.pitchSteps > 1
  ) {
    return null;
  }
  return {
    levelIndex: cube.levelIndex,
    gridSize: cube.gridSize,
    styleId: cube.styleId,
    removedIds: [...cube.removedIds],
    yawSteps: cube.yawSteps,
    pitchSteps: cube.pitchSteps,
  };
}

/** One member from the wire (flattened cube state included), or `null` when malformed. */
function parseMemberState(value: unknown): MemberState | null {
  const member = asJsonObject(value);
  if (member === null) {
    return null;
  }
  const position = parsePosition(member.position);
  if (
    position === null ||
    !isNonEmptyString(member.playerId) ||
    !isNonEmptyString(member.name) ||
    !isNumber(member.levelIndex) ||
    !isNumber(member.gridSize) ||
    !isNonEmptyString(member.styleId) ||
    !isStringArray(member.removedIds) ||
    !isInteger(member.yawSteps) ||
    !isInteger(member.pitchSteps) ||
    member.yawSteps < 0 ||
    member.yawSteps > MAX_STEPS ||
    member.pitchSteps < -1 ||
    member.pitchSteps > 1
  ) {
    return null;
  }
  // AC-7: a present appearance is normalized through the shared codec (invalid → `{}`), and an
  // absent field stays absent here — the transport keeps legacy payloads byte-faithful, while
  // the reducer's copy path is what guarantees every stored member carries a record.
  const appearance =
    member.appearance === undefined ? undefined : (parseAppearance(member.appearance) ?? {});
  return {
    playerId: member.playerId,
    name: member.name,
    position,
    levelIndex: member.levelIndex,
    gridSize: member.gridSize,
    styleId: member.styleId,
    removedIds: [...member.removedIds],
    yawSteps: member.yawSteps,
    pitchSteps: member.pitchSteps,
    ...(appearance === undefined ? {} : { appearance }),
  };
}

function parseIdentity(value: unknown): Identity | null {
  const obj = asJsonObject(value);
  if (obj === null) return null;
  if (obj.kind === 'account') {
    if (!isNonEmptyString(obj.accountId) || !isNonEmptyString(obj.username)) {
      return null;
    }
    return { kind: 'account', accountId: obj.accountId, username: obj.username };
  }
  if (obj.kind === 'guest') {
    if (!isNonEmptyString(obj.playerId)) {
      return null;
    }
    return { kind: 'guest', playerId: obj.playerId };
  }
  return null;
}

/** An economy state from the wire (defensive copy), or `null` when malformed. */
function parseEconomyState(value: unknown): EconomyState | null {
  const obj = asJsonObject(value);
  if (
    obj === null ||
    !isNumber(obj.coins) ||
    !isNumber(obj.clicks) ||
    !isNumber(obj.facesDestroyed) ||
    !isNumber(obj.cubesDestroyed)
  ) {
    return null;
  }
  return {
    coins: obj.coins,
    clicks: obj.clicks,
    facesDestroyed: obj.facesDestroyed,
    cubesDestroyed: obj.cubesDestroyed,
  };
}

/** An upgrade state from the wire (defensive copy), or `null` when malformed. */
function parseUpgradeState(value: unknown): UpgradeState | null {
  const obj = asJsonObject(value);
  if (obj === null) {
    return null;
  }
  const result: UpgradeState = {};
  for (const key of Object.keys(obj)) {
    if (key.length === 0) {
      return null;
    }
    if (!isInteger(obj[key])) {
      return null;
    }
    result[key] = obj[key] as number;
  }
  return result;
}

/** A customization state from the wire (defensive copy), or `null` when malformed. */
function parseCustomizationState(value: unknown): CustomizationState | null {
  const obj = asJsonObject(value);
  if (obj === null) {
    return null;
  }
  if (!isInteger(obj.lootboxes) || !isInteger(obj.keys)) {
    return null;
  }
  if ((obj.lootboxes as number) < 0 || (obj.keys as number) < 0) {
    return null;
  }
  const partsObj = asJsonObject(obj.parts);
  if (partsObj === null) {
    return null;
  }
  const appearanceObj = asJsonObject(obj.appearance);
  if (appearanceObj === null) {
    return null;
  }
  const parts: Record<string, number> = {};
  for (const key of Object.keys(partsObj)) {
    if (key.length === 0) {
      return null;
    }
    const count = partsObj[key];
    if (!isInteger(count) || (count as number) <= 0) {
      return null;
    }
    parts[key] = count as number;
  }
  const appearance: Record<string, string> = {};
  for (const key of Object.keys(appearanceObj)) {
    if (key.length === 0) {
      return null;
    }
    if (!isNonEmptyString(appearanceObj[key])) {
      return null;
    }
    appearance[key] = appearanceObj[key] as string;
  }
  return {
    lootboxes: obj.lootboxes as number,
    keys: obj.keys as number,
    parts,
    appearance,
  };
}

/**
 * Decodes a `lootboxOpened` payload (AC-24).
 *
 * Returns the pinned shape with defensive copies of `parts`/`appearance`, or `null` when a
 * field is missing, mistyped or out of range: `partId`/`slot` must be non-empty strings,
 * `rarity` is exactly `rare` or `epic`, `duplicate` is a boolean, `lootboxes`/`keys` are
 * non-negative integers, `parts` counts are positive integers and `appearance` keys/values
 * are non-empty strings. Unknown extra fields are dropped, like every other codec here.
 * The `type` discriminator belongs to the enclosing `ServerMessage` and is ignored.
 */
export function parseLootboxOpened(value: unknown): LootboxOpened | null {
  const frame = asJsonObject(value);
  if (frame === null) {
    return null;
  }
  if (!isNonEmptyString(frame.partId) || !isNonEmptyString(frame.slot)) {
    return null;
  }
  if (frame.rarity !== 'rare' && frame.rarity !== 'epic') {
    return null;
  }
  if (typeof frame.duplicate !== 'boolean') {
    return null;
  }
  if (!isInteger(frame.lootboxes) || (frame.lootboxes as number) < 0) {
    return null;
  }
  if (!isInteger(frame.keys) || (frame.keys as number) < 0) {
    return null;
  }
  const partsObj = asJsonObject(frame.parts);
  if (partsObj === null) {
    return null;
  }
  const appearanceObj = asJsonObject(frame.appearance);
  if (appearanceObj === null) {
    return null;
  }
  const parts: Record<string, number> = {};
  for (const key of Object.keys(partsObj)) {
    if (key.length === 0) {
      return null;
    }
    const count = partsObj[key];
    if (!isInteger(count) || (count as number) <= 0) {
      return null;
    }
    parts[key] = count as number;
  }
  const appearance: Record<string, string> = {};
  for (const key of Object.keys(appearanceObj)) {
    if (key.length === 0) {
      return null;
    }
    if (!isNonEmptyString(appearanceObj[key])) {
      return null;
    }
    appearance[key] = appearanceObj[key] as string;
  }
  return {
    partId: frame.partId,
    slot: frame.slot,
    rarity: frame.rarity,
    duplicate: frame.duplicate,
    lootboxes: frame.lootboxes as number,
    keys: frame.keys as number,
    parts,
    appearance,
  };
}

/** The `welcome`/`worldEntered` payload (identity + assignment + full world), or `null`. */
function parsePlacement(frame: JsonObject): Placement | null {
  if (
    !isNonEmptyString(frame.playerId) ||
    !isNonEmptyString(frame.name) ||
    !isNonEmptyString(frame.token) ||
    !isNumber(frame.serverId) ||
    !isNumber(frame.maxUsers)
  ) {
    return null;
  }
  const position = parsePosition(frame.position);
  const self = parseCubeState(frame.self);
  const identity = parseIdentity(frame.identity);
  if (position === null || self === null || identity === null || !Array.isArray(frame.roster)) {
    return null;
  }
  const roster: MemberState[] = [];
  for (const entry of frame.roster) {
    const member = parseMemberState(entry);
    if (member === null) {
      return null;
    }
    roster.push(member);
  }
  // The activity ring is optional in the wire type (legacy/mixed versions) and always
  // decoded to an array: absent → `[]`, non-array/over-long/invalid entry → bad_message.
  const activity: ActivityEvent[] = [];
  if (frame.activity !== undefined) {
    if (!Array.isArray(frame.activity) || frame.activity.length > ACTIVITY_FEED_LIMIT) {
      return null;
    }
    for (const entry of frame.activity) {
      const event = parseActivityEvent(entry);
      if (event === null) {
        return null;
      }
      activity.push(event);
    }
  }
  // The leaderboard snapshot is optional in the wire type (legacy/mixed versions). A
  // present value must satisfy the shared matrix and belong to the enclosing placement's
  // server: a mismatched `serverId` is the cross-server guard and decodes to bad_message.
  let leaderboard: LeaderboardSnapshot | undefined;
  if (frame.leaderboard !== undefined) {
    const parsedLeaderboard = parseLeaderboardSnapshot(frame.leaderboard);
    if (parsedLeaderboard === null || parsedLeaderboard.serverId !== frame.serverId) {
      return null;
    }
    leaderboard = parsedLeaderboard;
  }
  let economy: EconomyState | undefined;
  if (frame.economy !== undefined) {
    const parsedEconomy = parseEconomyState(frame.economy);
    if (parsedEconomy === null) {
      return null;
    }
    economy = parsedEconomy;
  }
  let upgrades: UpgradeState | undefined;
  if (frame.upgrades !== undefined) {
    const parsedUpgrades = parseUpgradeState(frame.upgrades);
    if (parsedUpgrades === null) {
      return null;
    }
    upgrades = parsedUpgrades;
  }
  let customization: CustomizationState | undefined;
  if (frame.customization !== undefined) {
    const parsedCustomization = parseCustomizationState(frame.customization);
    if (parsedCustomization === null) {
      return null;
    }
    customization = parsedCustomization;
  }
  // The ad-reward state is optional in the wire type (guests and dark deployments omit it).
  // A present value must be a valid state — `null` is not an accepted "absent" spelling
  // because the field's type is `AdRewardState | undefined`, not nullable.
  let adReward: AdRewardState | undefined;
  if (frame.adReward !== undefined) {
    const parsedAdReward = parseAdRewardState(frame.adReward);
    if (parsedAdReward === null) {
      return null;
    }
    adReward = parsedAdReward;
  }
  return {
    playerId: frame.playerId,
    name: frame.name,
    token: frame.token,
    serverId: frame.serverId,
    maxUsers: frame.maxUsers,
    position,
    self,
    roster,
    activity,
    ...(leaderboard !== undefined ? { leaderboard } : {}),
    identity,
    ...(economy !== undefined ? { economy } : {}),
    ...(upgrades !== undefined ? { upgrades } : {}),
    ...(customization !== undefined ? { customization } : {}),
    ...(adReward !== undefined ? { adReward } : {}),
  };
}

/**
 * Decodes one server frame — the transport's only way to turn a received frame into
 * trusted data.
 */
export function parseServerMessage(text: string): ServerMessageParseResult {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    return badServerMessage();
  }

  const frame = asJsonObject(decoded);
  if (frame === null) {
    return badServerMessage();
  }

  switch (frame.type) {
    case 'hello':
      if (!isNonEmptyString(frame.serverTime)) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'hello', serverTime: frame.serverTime } };

    case 'welcome':
    case 'worldEntered': {
      const placement = parsePlacement(frame);
      if (placement === null) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: frame.type === 'welcome' ? 'welcome' : 'worldEntered',
          ...placement,
        },
      };
    }

    case 'memberJoined': {
      const member = parseMemberState(frame.member);
      if (member === null) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'memberJoined', member } };
    }

    case 'memberLeft':
      if (
        !isNonEmptyString(frame.playerId) ||
        (frame.reason !== 'left' && frame.reason !== 'moved')
      ) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'memberLeft', playerId: frame.playerId, reason: frame.reason } };

    case 'activityEvent': {
      // Additive server-only feed frame: the event is validated through the shared matrix
      // and copied; any malformed payload is the pinned `bad_message` with no state change.
      const event = parseActivityEvent(frame.event);
      if (event === null) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'activityEvent', event } };
    }

    case 'leaderboardUpdate': {
      // Additive server-only ranking frame: the snapshot is validated through the shared
      // matrix and copied; any malformed payload is the pinned `bad_message`.
      const leaderboard = parseLeaderboardSnapshot(frame.leaderboard);
      if (leaderboard === null) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'leaderboardUpdate', leaderboard } };
    }

    case 'cubeRotated':
      if (
        !isNonEmptyString(frame.playerId) ||
        !isInteger(frame.yawSteps) ||
        !isInteger(frame.pitchSteps) ||
        frame.yawSteps < 0 ||
        frame.yawSteps > MAX_STEPS ||
        frame.pitchSteps < -1 ||
        frame.pitchSteps > 1
      ) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'cubeRotated',
          playerId: frame.playerId,
          yawSteps: frame.yawSteps,
          pitchSteps: frame.pitchSteps,
        },
      };

    case 'memberAppearance': {
      // Additive live re-skin frame (AC-8): the record is validated through the shared
      // appearance codec and copied; an invalid record is the pinned `bad_message`.
      if (!isNonEmptyString(frame.playerId)) {
        return badServerMessage();
      }
      const appearance = parseAppearance(frame.appearance);
      if (appearance === null) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: { type: 'memberAppearance', playerId: frame.playerId, appearance },
      };
    }

    case 'miniCubeRemoved':
      if (!isNonEmptyString(frame.playerId) || !isNonEmptyString(frame.id)) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'miniCubeRemoved',
          playerId: frame.playerId,
          id: frame.id as MiniCubeId,
        },
      };

    case 'miniCubesRemoved': {
      if (
        !isNonEmptyString(frame.playerId) ||
        !Array.isArray(frame.ids) ||
        frame.ids.length === 0
      ) {
        return badServerMessage();
      }
      const ids: MiniCubeId[] = [];
      for (const entry of frame.ids) {
        if (!isNonEmptyString(entry)) {
          return badServerMessage();
        }
        ids.push(entry as MiniCubeId);
      }
      return { ok: true, message: { type: 'miniCubesRemoved', playerId: frame.playerId, ids } };
    }

    case 'levelAdvanced': {
      const position = parsePosition(frame.position);
      if (
        !isNonEmptyString(frame.playerId) ||
        !isNumber(frame.levelIndex) ||
        !isNumber(frame.gridSize) ||
        !isNonEmptyString(frame.styleId) ||
        position === null ||
        !isStringArray(frame.removedIds) ||
        frame.removedIds.length > 0
      ) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'levelAdvanced',
          playerId: frame.playerId,
          levelIndex: frame.levelIndex,
          gridSize: frame.gridSize,
          styleId: frame.styleId,
          position,
          removedIds: [],
        },
      };
    }

    case 'stateSync': {
      const cube = parseCubeState(frame);
      if (cube === null || !isNonEmptyString(frame.playerId)) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'stateSync',
          playerId: frame.playerId,
          levelIndex: cube.levelIndex,
          gridSize: cube.gridSize,
          styleId: cube.styleId,
          removedIds: cube.removedIds,
          yawSteps: cube.yawSteps,
          pitchSteps: cube.pitchSteps,
        },
      };
    }

    case 'economyUpdate': {
      if (
        !isNumber(frame.coins) ||
        !isNumber(frame.clicks) ||
        !isNumber(frame.facesDestroyed) ||
        !isNumber(frame.cubesDestroyed)
      ) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'economyUpdate',
          coins: frame.coins,
          clicks: frame.clicks,
          facesDestroyed: frame.facesDestroyed,
          cubesDestroyed: frame.cubesDestroyed,
        },
      };
    }

    case 'upgradesUpdate': {
      const upgrades = parseUpgradeState(frame.upgrades);
      if (upgrades === null) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: { type: 'upgradesUpdate', upgrades },
      };
    }

    case 'customizationUpdate': {
      const customization = parseCustomizationState(frame);
      // frame itself is the message payload (lootboxes/keys/parts/appearance at top level)
      if (customization === null) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'customizationUpdate',
          lootboxes: customization.lootboxes,
          keys: customization.keys,
          parts: customization.parts,
          appearance: customization.appearance,
        },
      };
    }

    case 'lootboxOpened': {
      const parsed = parseLootboxOpened(frame);
      if (parsed === null) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'lootboxOpened', ...parsed } };
    }

    case 'adRewardClaimed': {
      // Rewarded-ads claim result (AC-14/AC-16): the claim id, reward bounds and state are
      // validated through the shared codecs and copied; any malformed payload is bad_message.
      const reward = parseAdReward(frame.reward);
      const adReward = parseAdRewardState(frame.adReward);
      if (!isValidClaimId(frame.claimId) || reward === null || adReward === null) {
        return badServerMessage();
      }
      return {
        ok: true,
        message: {
          type: 'adRewardClaimed',
          claimId: frame.claimId,
          reward,
          adReward,
        },
      };
    }

    case 'error': {
      if (!isErrorCode(frame.code)) {
        return badServerMessage();
      }
      const code = frame.code;
      if (frame.detail === undefined) {
        return { ok: true, message: { type: 'error', code } };
      }
      if (typeof frame.detail !== 'string') {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'error', code, detail: frame.detail } };
    }

    case 'pong':
      // The diagnostic echo: the server repeats the client's finite `t` unchanged (AC-23).
      if (!isFiniteNumber(frame.t)) {
        return badServerMessage();
      }
      return { ok: true, message: { type: 'pong', t: frame.t } };

    default:
      return badServerMessage();
  }
}

/** Builds a server `economyUpdate` message carrying the server's absolute totals. */
export function economyUpdateMessage(
  economyOrCoins:
    | EconomyState
    | { coins: number; clicks: number; facesDestroyed: number; cubesDestroyed: number }
    | number,
  clicks?: number,
  facesDestroyed?: number,
  cubesDestroyed?: number,
): ServerMessage {
  let coins: number;
  let c: number;
  let f: number;
  let cb: number;
  if (typeof economyOrCoins === 'number') {
    coins = economyOrCoins;
    c = clicks as number;
    f = facesDestroyed as number;
    cb = cubesDestroyed as number;
  } else {
    coins = economyOrCoins.coins;
    c = economyOrCoins.clicks;
    f = economyOrCoins.facesDestroyed;
    cb = economyOrCoins.cubesDestroyed;
  }
  return { type: 'economyUpdate', coins, clicks: c, facesDestroyed: f, cubesDestroyed: cb };
}

/** Builds a server `upgradesUpdate` message carrying the server's absolute upgrade levels. */
export function upgradesUpdateMessage(upgrades: UpgradeState): ServerMessage {
  const copy: UpgradeState = {};
  for (const key of Object.keys(upgrades)) {
    copy[key] = upgrades[key];
  }
  return { type: 'upgradesUpdate', upgrades: copy };
}

/** Builds a server `customizationUpdate` message carrying the server's absolute customization state. */
export function customizationUpdateMessage(state: CustomizationState): ServerMessage {
  return { type: 'customizationUpdate', ...copyCustomizationState(state) };
}

/** Defensive copy of a customization state (lootboxes, keys, parts, appearance). */
export function copyCustomizationState(state: CustomizationState): CustomizationState {
  const parts: Record<string, number> = {};
  for (const key of Object.keys(state.parts)) {
    parts[key] = state.parts[key];
  }
  const appearance: Record<string, string> = {};
  for (const key of Object.keys(state.appearance)) {
    appearance[key] = state.appearance[key];
  }
  return {
    lootboxes: state.lootboxes,
    keys: state.keys,
    parts,
    appearance,
  };
}

/**
 * Builds the opener-only `lootboxOpened` message (parity helper). The payload is
 * re-validated through the AC-24 codec so a malformed server state can never be encoded;
 * the maps are copied by the codec.
 */
export function lootboxOpenedMessage(payload: LootboxOpened): ServerMessage {
  const parsed = parseLootboxOpened(payload);
  if (parsed === null) {
    throw new TypeError('invalid lootboxOpened payload');
  }
  return { type: 'lootboxOpened', ...parsed };
}

/**
 * Builds the batched `miniCubesRemoved` frame (parity helper with the backend builder).
 *
 * The payload is validated at runtime before it is copied: `playerId` must be a non-empty
 * string, `ids` must be a non-empty array, and every id must be a non-empty string. Any
 * violation throws `TypeError`; the returned `ids` array is always a fresh copy.
 */
export function miniCubesRemovedMessage(
  playerId: string,
  ids: readonly MiniCubeId[],
): ServerMessage {
  if (
    typeof playerId !== 'string' ||
    playerId.length === 0 ||
    !Array.isArray(ids) ||
    ids.length === 0
  ) {
    throw new TypeError('invalid miniCubesRemoved payload');
  }
  for (const id of ids) {
    if (typeof id !== 'string' || id.length === 0) {
      throw new TypeError('invalid miniCubesRemoved payload');
    }
  }
  return { type: 'miniCubesRemoved', playerId, ids: [...ids] };
}

/** Builds a client `purchaseUpgrade` message. */
export function purchaseUpgradeMessage(upgradeId: string): ClientMessage {
  return { type: 'purchaseUpgrade', upgradeId };
}

/**
 * Builds the additive `memberAppearance` frame (AC-8), mirroring the backend builder.
 *
 * The record is re-validated through {@link parseAppearance} and copied, so an invalid payload
 * (despite the static type) throws `TypeError` instead of being encoded, and mutating the
 * argument afterwards cannot rewrite an already-built message.
 */
export function memberAppearanceMessage(
  playerId: string,
  appearance: Record<string, string>,
): ServerMessage {
  if (!isNonEmptyString(playerId)) {
    throw new TypeError('invalid memberAppearance payload');
  }
  const parsed = parseAppearance(appearance);
  if (parsed === null) {
    throw new TypeError('invalid memberAppearance payload');
  }
  return { type: 'memberAppearance', playerId, appearance: parsed };
}

/** Serialises one client message into the single JSON text frame sent over the wire. */
export function encodeClientMessage(message: ClientMessage): string {
  return JSON.stringify(message);
}

/** Serialises one server message into the single JSON text frame (parity helper). */
export function encodeServerMessage(message: ServerMessage): string {
  return JSON.stringify(message);
}

/**
 * Builds the diagnostic `pong` echo: the client's `t` repeated unchanged (AC-23).
 *
 * Mirrors `src/backend/src/game/protocol.ts` `pongMessage` exactly; the backend sends it
 * at most once per second per connection and it carries no identity, room or game state.
 */
export function pongMessage(t: number): ServerMessage {
  return { type: 'pong', t };
}

/** Builds a client `rotate` message (orientation report). */
export function rotateMessage(
  yawStepsOrPayload: number | { yawSteps: number; pitchSteps: number },
  pitchSteps?: number,
): ClientMessage {
  const yawSteps =
    typeof yawStepsOrPayload === 'number' ? yawStepsOrPayload : yawStepsOrPayload.yawSteps;
  const pitch =
    typeof yawStepsOrPayload === 'number' ? (pitchSteps as number) : yawStepsOrPayload.pitchSteps;
  return { type: 'rotate', yawSteps, pitchSteps: pitch };
}

/** Builds a server `cubeRotated` message. */
export function cubeRotatedMessage(
  playerIdOrPayload: string | { playerId: string; yawSteps: number; pitchSteps: number },
  yawSteps?: number,
  pitchSteps?: number,
): ServerMessage {
  const playerId =
    typeof playerIdOrPayload === 'string' ? playerIdOrPayload : playerIdOrPayload.playerId;
  const yaw =
    typeof playerIdOrPayload === 'string' ? (yawSteps as number) : playerIdOrPayload.yawSteps;
  const pitch =
    typeof playerIdOrPayload === 'string' ? (pitchSteps as number) : playerIdOrPayload.pitchSteps;
  return { type: 'cubeRotated', playerId, yawSteps: yaw, pitchSteps: pitch };
}

/** Builds a server `stateSync` message. */
export function stateSyncMessage(cube: CubeSync): ServerMessage {
  return {
    type: 'stateSync',
    playerId: cube.playerId,
    levelIndex: cube.levelIndex,
    gridSize: cube.gridSize,
    styleId: cube.styleId,
    removedIds: [...cube.removedIds],
    yawSteps: cube.yawSteps,
    pitchSteps: cube.pitchSteps,
  };
}
