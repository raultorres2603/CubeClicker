/**
 * Economy repository (coin-economy T2, extended for spending-upgrades T2,
 * spaceship-customization T3, and granular spaceship parts T4).
 *
 * Persists per-user coins and in-game stats (`clicks`, `facesDestroyed`,
 * `cubesDestroyed`) plus upgrade levels (`upgrades` JSONB, migration 003) and
 * spaceship customization (`lootboxes`, `keys`, `parts` JSONB, `appearance`
 * JSONB, migration 005) in the `user_economy` table. Follows the
 * `user-repository.ts` pattern: a `UserDb`-style injected pool, parameterized
 * SQL only, and both an in-memory and a Postgres implementation.
 *
 * `credit` MUST use atomic SQL increments (INSERT ... ON CONFLICT DO UPDATE
 * SET ... = user_economy.<col> + $delta), never read-modify-write, so that
 * concurrent multi-tab credits accumulate without lost updates (F5).
 *
 * Every economy write also bumps the monotonic per-account `economy_revision`
 * (migration 007) inside that same atomic statement and returns it with the
 * absolute post-write totals (`creditWithRevision`, `purchaseUpgrade`). Promise
 * resolution order is not write order, so the revision is the only ordering
 * signal a consumer can trust; `credit` and `findUpgradesByUserId` remain
 * wrappers for existing callers.
 *
 * `purchaseUpgrade` MUST perform only the conditional UPDATE (no insert/upsert)
 * with a level guard, returning `null` on insufficient funds / stale level /
 * no row, so concurrent multi-tab purchases cannot overdraw or clobber a level
 * increment (F1, F2).
 *
 * T4 adds the granular v2 contract (`applyLootboxOpenV2`, `setSlotAppearance`)
 * while keeping the legacy `applyLootboxOpen`/`setAppearance` methods for the
 * pre-migration hub. Every customization read is normalized: legacy keys/ids
 * are mapped to the slot catalog and unknown/mismatched entries are dropped,
 * regardless of the persisted `customization_version` (F15).
 *
 * remote-spaceship-customization T5 widens that contract to the v3 catalog
 * (11 slots, 1,351 rows) and switches the read normalizer to
 * `normalizeCustomizationStateV3`. The storage shape and the persisted
 * `customization_version` (2) are unchanged: legacy v1/v2 rows normalize
 * exactly as before, v3 ids round-trip, and the SQL/schema stay identical
 * (AC-36).
 *
 * rewarded-ads-monetization T4 adds `findAdRewardState` and `claimAdReward`
 * (migration 008: `last_ad_reward_at`, `last_ad_claim_id`). The claim applies
 * the latest-claim-first rules shared by both implementations — only the
 * persisted latest `claimId` is replayable, then the rolling 24 h cooldown,
 * then one atomic conditional upsert — and one grant writes the coins,
 * lootboxes, keys, claim timestamp/id and `economy_revision` together
 * (AC-16, AC-18, AC-20, AC-33). The caller supplies the server clock value;
 * no client timing or client amount is trusted.
 */

import { roundCoins } from '../game/economy.js';
import type { UpgradeId, UpgradeState } from '../game/upgrades.js';
import type { PartId } from '../game/parts.js';
import {
  normalizeCustomizationStateV3,
  type PartIdV3,
  type SlotIdV3,
} from '../game/parts-v3.js';

export interface EconomyState {
  coins: number;
  clicks: number;
  facesDestroyed: number;
  cubesDestroyed: number;
}

export interface CustomizationState {
  lootboxes: number;
  keys: number;
  parts: Record<string, number>;
  appearance: Record<string, string>;
}

export type EconomyDelta = Partial<EconomyState>;

export interface EconomySnapshot {
  /** Absolute post-write totals for this write. */
  economy: EconomyState;
  /** Monotonic per-account write revision (1, 2, 3, ...; 0 before the first write). */
  revision: number;
}

/** The persisted rewarded-ads claim state for one account (AC-15/AC-18). */
export interface AdRewardRecord {
  /** Epoch ms of the latest successful ad claim; `null` when the account never claimed. */
  lastClaimedAtMs: number | null;
}

/**
 * The grant one successful ad claim applies (AC-16).
 *
 * Structurally identical to the protocol's `AdReward`; it stays local so the
 * repository does not depend on the wire contract.
 */
export interface AdRewardGrant {
  lootboxes: number;
  keys: number;
  coins: number;
}

/**
 * The side-effect-free classification of one claim attempt (AC-18/AC-20):
 * latest-claim replay first, then the rolling cooldown, then grant.
 */
type AdClaimVerdict<TRow> =
  | { kind: 'replay'; row: TRow; lastClaimedAtMs: number }
  | { kind: 'cooldown'; nextAvailableAtMs: number }
  | { kind: 'grant' };

/**
 * The outcome of {@link EconomyRepository.claimAdReward} (AC-16/AC-18/AC-20).
 *
 * `success` always carries the absolute post-write state; `replayed: true`
 * means the requested id was the persisted latest claim and nothing was
 * written. `cooldown` is side-effect free and carries the next availability
 * derived from the persisted server-clock timestamp.
 */
export type ClaimAdRewardResult =
  | {
      kind: 'success';
      replayed: boolean;
      economy: EconomyState;
      customization: CustomizationState;
      revision: number;
      lastClaimedAtMs: number;
    }
  | { kind: 'cooldown'; nextAvailableAtMs: number };

export interface EconomyDb {
  query(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number | null }>;
}

export interface EconomyRepository {
  findByUserId(userId: string): Promise<EconomyState | null>;
  /** Absolute totals plus the current revision, for seeding a join baseline. */
  findEconomySnapshot(userId: string): Promise<EconomySnapshot | null>;
  /** The latest successful ad claim timestamp; `null` when never claimed (AC-15). */
  findAdRewardState(userId: string): Promise<AdRewardRecord>;
  /**
   * Latest-claim replay, then the rolling cooldown, then one atomic grant (AC-18/AC-20).
   *
   * `nowMs` is the caller's server-clock value; the repository never reads a
   * client-supplied time or amount.
   */
  claimAdReward(
    userId: string,
    claimId: string,
    reward: AdRewardGrant,
    cooldownMs: number,
    nowMs: number,
  ): Promise<ClaimAdRewardResult>;
  /** One atomic write that bumps `economy_revision` and returns the absolute result. */
  creditWithRevision(userId: string, delta: EconomyDelta): Promise<EconomySnapshot>;
  credit(userId: string, delta: EconomyDelta): Promise<EconomyState>;
  findUpgradesByUserId(userId: string): Promise<UpgradeState>;
  /** The upgrade levels and the revision of the same row in one atomic read. */
  findUpgradesSnapshot(userId: string): Promise<{ upgrades: UpgradeState; revision: number }>;
  purchaseUpgrade(
    userId: string,
    upgradeId: UpgradeId,
    cost: number,
    currentLevel: number,
  ): Promise<{ economy: EconomyState; upgrades: UpgradeState; revision: number } | null>;
  findLastSeenAt(userId: string): Promise<number | null>;
  touchLastSeen(userId: string, nowMs: number, expectedMs?: number | null): Promise<boolean>;
  findCustomizationByUserId(userId: string): Promise<CustomizationState>;
  grantCustomization(
    userId: string,
    delta: { lootboxes?: number; keys?: number },
  ): Promise<CustomizationState>;
  applyLootboxOpen(
    userId: string,
    partId: PartId,
  ): Promise<
    | { state: CustomizationState }
    | { reason: 'no_lootbox' }
    | { reason: 'no_key' }
  >;
  setAppearance(
    userId: string,
    appearance: Record<string, string>,
  ): Promise<CustomizationState>;
  applyLootboxOpenV2(
    userId: string,
    partId: PartIdV3,
  ): Promise<
    | { state: CustomizationState; duplicate: boolean }
    | { reason: 'no_lootbox' }
    | { reason: 'no_key' }
  >;
  setSlotAppearance(
    userId: string,
    slot: SlotIdV3,
    partId: PartIdV3 | null,
  ): Promise<CustomizationState>;
}

export interface InMemoryEconomyRepositoryOptions {
  now?: () => number;
}

const ZERO: EconomyState = {
  coins: 0,
  clicks: 0,
  facesDestroyed: 0,
  cubesDestroyed: 0,
};

const ZERO_CUSTOMIZATION: CustomizationState = {
  lootboxes: 0,
  keys: 0,
  parts: {},
  appearance: {},
};

interface StoredRow {
  economy: EconomyState;
  upgrades: UpgradeState;
  customization: CustomizationState;
  lastSeenAt: number | null;
  /** Monotonic per-account write revision; bumped only by credit/purchase. */
  revision: number;
  /** Server-clock epoch ms of the latest successful ad claim; `null` when never claimed. */
  adRewardAtMs: number | null;
  /** Opaque id of the latest successful ad claim; `null` when never claimed. */
  adClaimId: string | null;
}

/**
 * Carry the persisted ad claim fields through a write that does not touch them.
 *
 * Every in-memory write replaces the whole stored row, so each one must re-apply
 * the current ad state; a fresh row starts with no claim.
 */
function copyAdClaimState(row: StoredRow | undefined): {
  adRewardAtMs: number | null;
  adClaimId: string | null;
} {
  return {
    adRewardAtMs: row ? row.adRewardAtMs : null,
    adClaimId: row ? row.adClaimId : null,
  };
}

/**
 * The shared latest-claim-first rules of AC-18/AC-20, evaluated before any write:
 *
 * 1. the requested id is replayable only while it is the persisted latest claim id;
 * 2. any other id is refused while the server-clock cooldown is still running;
 * 3. otherwise the attempt is grant-eligible.
 *
 * `read` adapts each implementation's row to the two persisted fields.
 */
function classifyAdClaim<TRow>(
  row: TRow | null,
  read: (row: TRow) => { lastClaimedAtMs: number | null; lastClaimId: string | null },
  claimId: string,
  cooldownMs: number,
  nowMs: number,
): AdClaimVerdict<TRow> {
  if (row !== null) {
    const { lastClaimedAtMs, lastClaimId } = read(row);
    if (lastClaimId === claimId && lastClaimedAtMs !== null) {
      return { kind: 'replay', row, lastClaimedAtMs };
    }
    if (lastClaimedAtMs !== null && nowMs < lastClaimedAtMs + cooldownMs) {
      return { kind: 'cooldown', nextAvailableAtMs: lastClaimedAtMs + cooldownMs };
    }
  }
  return { kind: 'grant' };
}

function copyCustomization(state: CustomizationState): CustomizationState {
  const parts: Record<string, number> = {};
  for (const key of Object.keys(state.parts)) {
    parts[key] = state.parts[key] as number;
  }
  const appearance: Record<string, string> = {};
  for (const key of Object.keys(state.appearance)) {
    appearance[key] = state.appearance[key] as string;
  }
  return {
    lootboxes: state.lootboxes,
    keys: state.keys,
    parts,
    appearance,
  };
}

/**
 * The single read shape of both implementations: a defensive copy normalized
 * to the v3 slot catalog. Normalization is unconditional (it is idempotent for
 * canonical v3 state), so a legacy row restored with `customization_version=2`
 * still yields v3 keys/ids, v3 ids survive, and unknown/mismatched entries are
 * dropped (F15, AC-5, AC-36).
 */
function normalizeRead(state: CustomizationState): CustomizationState {
  return normalizeCustomizationStateV3(state);
}

export class InMemoryEconomyRepository implements EconomyRepository {
  private readonly store = new Map<string, StoredRow>();
  private readonly now: () => number;

  constructor(options: InMemoryEconomyRepositoryOptions = {}) {
    this.now = options.now ?? (() => Date.now());
  }

  async findByUserId(userId: string): Promise<EconomyState | null> {
    const row = this.store.get(userId);
    return row ? { ...row.economy } : null;
  }

  async findEconomySnapshot(userId: string): Promise<EconomySnapshot | null> {
    const row = this.store.get(userId);
    return row ? { economy: { ...row.economy }, revision: row.revision } : null;
  }

  async findAdRewardState(userId: string): Promise<AdRewardRecord> {
    const row = this.store.get(userId);
    return { lastClaimedAtMs: row ? row.adRewardAtMs : null };
  }

  async claimAdReward(
    userId: string,
    claimId: string,
    reward: AdRewardGrant,
    cooldownMs: number,
    nowMs: number,
  ): Promise<ClaimAdRewardResult> {
    const existing = this.store.get(userId);
    const verdict = classifyAdClaim(
      existing ?? null,
      (row) => ({ lastClaimedAtMs: row.adRewardAtMs, lastClaimId: row.adClaimId }),
      claimId,
      cooldownMs,
      nowMs,
    );
    if (verdict.kind === 'cooldown') {
      return { kind: 'cooldown', nextAvailableAtMs: verdict.nextAvailableAtMs };
    }
    if (verdict.kind === 'replay') {
      return {
        kind: 'success',
        replayed: true,
        economy: { ...verdict.row.economy },
        customization: normalizeRead(verdict.row.customization),
        revision: verdict.row.revision,
        lastClaimedAtMs: verdict.lastClaimedAtMs,
      };
    }
    // One synchronous mutation: the read above and this write cannot interleave in
    // this process, so concurrent attempts cannot both grant (AC-18).
    const baseCustomization = existing
      ? normalizeRead(existing.customization)
      : copyCustomization(ZERO_CUSTOMIZATION);
    const economy: EconomyState = existing ? { ...existing.economy } : { ...ZERO };
    economy.coins = roundCoins(economy.coins + reward.coins);
    const customization: CustomizationState = {
      lootboxes: baseCustomization.lootboxes + reward.lootboxes,
      keys: baseCustomization.keys + reward.keys,
      parts: { ...baseCustomization.parts },
      appearance: { ...baseCustomization.appearance },
    };
    const revision = (existing?.revision ?? 0) + 1;
    this.store.set(userId, {
      economy,
      upgrades: existing ? { ...existing.upgrades } : {},
      customization: copyCustomization(customization),
      lastSeenAt: existing ? existing.lastSeenAt : null,
      revision,
      adRewardAtMs: nowMs,
      adClaimId: claimId,
    });
    return {
      kind: 'success',
      replayed: false,
      economy: { ...economy },
      customization: normalizeRead(customization),
      revision,
      lastClaimedAtMs: nowMs,
    };
  }

  async creditWithRevision(userId: string, delta: EconomyDelta): Promise<EconomySnapshot> {
    const existing = this.store.get(userId);
    const base = existing?.economy ?? { ...ZERO };
    const next: EconomyState = {
      coins: roundCoins(base.coins + (delta.coins ?? 0)),
      clicks: base.clicks + (delta.clicks ?? 0),
      facesDestroyed: base.facesDestroyed + (delta.facesDestroyed ?? 0),
      cubesDestroyed: base.cubesDestroyed + (delta.cubesDestroyed ?? 0),
    };
    const upgrades: UpgradeState = existing ? { ...existing.upgrades } : {};
    const customization: CustomizationState = existing
      ? copyCustomization(existing.customization)
      : { ...ZERO_CUSTOMIZATION, parts: {}, appearance: {} };
    const lastSeenAt = existing ? existing.lastSeenAt : null;
    const revision = (existing?.revision ?? 0) + 1;
    this.store.set(userId, {
      economy: next,
      upgrades,
      customization,
      lastSeenAt,
      revision,
      ...copyAdClaimState(existing),
    });
    return { economy: { ...next }, revision };
  }

  async credit(userId: string, delta: EconomyDelta): Promise<EconomyState> {
    const snapshot = await this.creditWithRevision(userId, delta);
    return snapshot.economy;
  }

  async findUpgradesByUserId(userId: string): Promise<UpgradeState> {
    const snapshot = await this.findUpgradesSnapshot(userId);
    return snapshot.upgrades;
  }

  async findUpgradesSnapshot(
    userId: string,
  ): Promise<{ upgrades: UpgradeState; revision: number }> {
    const row = this.store.get(userId);
    return {
      upgrades: row ? { ...row.upgrades } : {},
      revision: row?.revision ?? 0,
    };
  }

  async purchaseUpgrade(
    userId: string,
    upgradeId: UpgradeId,
    cost: number,
    currentLevel: number,
  ): Promise<{ economy: EconomyState; upgrades: UpgradeState; revision: number } | null> {
    const row = this.store.get(userId);
    if (!row) return null;
    const economy = row.economy;
    if (economy.coins < cost) return null;
    const storedLevel =
      typeof row.upgrades[upgradeId] === 'number' && Number.isFinite(row.upgrades[upgradeId])
        ? (row.upgrades[upgradeId] as number)
        : 0;
    if (storedLevel !== currentLevel) return null;
    const nextEconomy: EconomyState = {
      ...economy,
      coins: roundCoins(economy.coins - cost),
    };
    const nextUpgrades: UpgradeState = { ...row.upgrades, [upgradeId]: currentLevel + 1 };
    const revision = row.revision + 1;
    this.store.set(userId, {
      economy: nextEconomy,
      upgrades: nextUpgrades,
      customization: copyCustomization(row.customization),
      lastSeenAt: row.lastSeenAt,
      revision,
      ...copyAdClaimState(row),
    });
    return { economy: { ...nextEconomy }, upgrades: { ...nextUpgrades }, revision };
  }

  async findLastSeenAt(userId: string): Promise<number | null> {
    const row = this.store.get(userId);
    return row ? row.lastSeenAt : null;
  }

  async touchLastSeen(userId: string, nowMs: number, expectedMs?: number | null): Promise<boolean> {
    const row = this.store.get(userId);
    if (expectedMs === undefined) {
      const base = row ?? {
        economy: { ...ZERO },
        upgrades: {},
        customization: { ...ZERO_CUSTOMIZATION, parts: {}, appearance: {} },
        lastSeenAt: null,
        revision: 0,
        adRewardAtMs: null,
        adClaimId: null,
      };
      this.store.set(userId, {
        economy: { ...base.economy },
        upgrades: { ...base.upgrades },
        customization: copyCustomization(base.customization),
        lastSeenAt: nowMs,
        revision: base.revision,
        adRewardAtMs: base.adRewardAtMs,
        adClaimId: base.adClaimId,
      });
      return true;
    }
    if (!row) {
      if (expectedMs === null) {
        this.store.set(userId, {
          economy: { ...ZERO },
          upgrades: {},
          customization: { ...ZERO_CUSTOMIZATION, parts: {}, appearance: {} },
          lastSeenAt: nowMs,
          revision: 0,
          adRewardAtMs: null,
          adClaimId: null,
        });
        return true;
      }
      return false;
    }
    if ((row.lastSeenAt ?? null) === expectedMs) {
      this.store.set(userId, {
        economy: { ...row.economy },
        upgrades: { ...row.upgrades },
        customization: copyCustomization(row.customization),
        lastSeenAt: nowMs,
        revision: row.revision,
        ...copyAdClaimState(row),
      });
      return true;
    }
    return false;
  }

  async findCustomizationByUserId(userId: string): Promise<CustomizationState> {
    const row = this.store.get(userId);
    return normalizeRead(row ? row.customization : ZERO_CUSTOMIZATION);
  }

  async grantCustomization(
    userId: string,
    delta: { lootboxes?: number; keys?: number },
  ): Promise<CustomizationState> {
    const existing = this.store.get(userId);
    const baseCustom = existing
      ? copyCustomization(existing.customization)
      : copyCustomization(ZERO_CUSTOMIZATION);
    const nextCustom: CustomizationState = {
      lootboxes: baseCustom.lootboxes + (delta.lootboxes ?? 0),
      keys: baseCustom.keys + (delta.keys ?? 0),
      parts: { ...baseCustom.parts },
      appearance: { ...baseCustom.appearance },
    };
    if (existing) {
      this.store.set(userId, {
        economy: { ...existing.economy },
        upgrades: { ...existing.upgrades },
        customization: copyCustomization(nextCustom),
        lastSeenAt: existing.lastSeenAt,
        revision: existing.revision,
        ...copyAdClaimState(existing),
      });
    } else {
      this.store.set(userId, {
        economy: { ...ZERO },
        upgrades: {},
        customization: copyCustomization(nextCustom),
        lastSeenAt: null,
        revision: 0,
        adRewardAtMs: null,
        adClaimId: null,
      });
    }
    return normalizeRead(nextCustom);
  }

  async applyLootboxOpen(
    userId: string,
    partId: PartId,
  ): Promise<
    | { state: CustomizationState }
    | { reason: 'no_lootbox' }
    | { reason: 'no_key' }
  > {
    const existing = this.store.get(userId);
    const baseCustom = existing
      ? copyCustomization(existing.customization)
      : copyCustomization(ZERO_CUSTOMIZATION);
    if (baseCustom.lootboxes <= 0) return { reason: 'no_lootbox' };
    if (baseCustom.keys <= 0) return { reason: 'no_key' };
    const nextParts: Record<string, number> = { ...baseCustom.parts };
    nextParts[partId] = (nextParts[partId] ?? 0) + 1;
    const nextCustom: CustomizationState = {
      lootboxes: baseCustom.lootboxes - 1,
      keys: baseCustom.keys - 1,
      parts: nextParts,
      appearance: { ...baseCustom.appearance },
    };
    if (existing) {
      this.store.set(userId, {
        economy: { ...existing.economy },
        upgrades: { ...existing.upgrades },
        customization: copyCustomization(nextCustom),
        lastSeenAt: existing.lastSeenAt,
        revision: existing.revision,
        ...copyAdClaimState(existing),
      });
    } else {
      this.store.set(userId, {
        economy: { ...ZERO },
        upgrades: {},
        customization: copyCustomization(nextCustom),
        lastSeenAt: null,
        revision: 0,
        adRewardAtMs: null,
        adClaimId: null,
      });
    }
    return { state: normalizeRead(nextCustom) };
  }

  async setAppearance(
    userId: string,
    appearance: Record<string, string>,
  ): Promise<CustomizationState> {
    const existing = this.store.get(userId);
    const baseCustom = existing
      ? copyCustomization(existing.customization)
      : copyCustomization(ZERO_CUSTOMIZATION);
    const nextCustom: CustomizationState = {
      lootboxes: baseCustom.lootboxes,
      keys: baseCustom.keys,
      parts: { ...baseCustom.parts },
      appearance: { ...appearance },
    };
    if (existing) {
      this.store.set(userId, {
        economy: { ...existing.economy },
        upgrades: { ...existing.upgrades },
        customization: copyCustomization(nextCustom),
        lastSeenAt: existing.lastSeenAt,
        revision: existing.revision,
        ...copyAdClaimState(existing),
      });
    } else {
      this.store.set(userId, {
        economy: { ...ZERO },
        upgrades: {},
        customization: copyCustomization(nextCustom),
        lastSeenAt: null,
        revision: 0,
        adRewardAtMs: null,
        adClaimId: null,
      });
    }
    return normalizeRead(nextCustom);
  }

  async applyLootboxOpenV2(
    userId: string,
    partId: PartIdV3,
  ): Promise<
    | { state: CustomizationState; duplicate: boolean }
    | { reason: 'no_lootbox' }
    | { reason: 'no_key' }
  > {
    const existing = this.store.get(userId);
    const baseCustom = normalizeRead(
      existing ? existing.customization : ZERO_CUSTOMIZATION,
    );
    if (baseCustom.lootboxes <= 0) return { reason: 'no_lootbox' };
    if (baseCustom.keys <= 0) return { reason: 'no_key' };
    const duplicate = Object.prototype.hasOwnProperty.call(baseCustom.parts, partId);
    const nextParts: Record<string, number> = { ...baseCustom.parts };
    nextParts[partId] = (nextParts[partId] ?? 0) + 1;
    const nextCustom: CustomizationState = {
      lootboxes: baseCustom.lootboxes - 1,
      keys: baseCustom.keys - 1,
      parts: nextParts,
      appearance: { ...baseCustom.appearance },
    };
    this.store.set(userId, {
      economy: existing ? { ...existing.economy } : { ...ZERO },
      upgrades: existing ? { ...existing.upgrades } : {},
      customization: copyCustomization(nextCustom),
      lastSeenAt: existing ? existing.lastSeenAt : null,
      revision: existing ? existing.revision : 0,
      ...copyAdClaimState(existing),
    });
    return { state: normalizeRead(nextCustom), duplicate };
  }

  async setSlotAppearance(
    userId: string,
    slot: SlotIdV3,
    partId: PartIdV3 | null,
  ): Promise<CustomizationState> {
    const existing = this.store.get(userId);
    const baseCustom = normalizeRead(
      existing ? existing.customization : ZERO_CUSTOMIZATION,
    );
    const appearance: Record<string, string> = { ...baseCustom.appearance };
    if (partId === null) {
      delete appearance[slot];
    } else {
      appearance[slot] = partId;
    }
    const nextCustom: CustomizationState = {
      lootboxes: baseCustom.lootboxes,
      keys: baseCustom.keys,
      parts: { ...baseCustom.parts },
      appearance,
    };
    this.store.set(userId, {
      economy: existing ? { ...existing.economy } : { ...ZERO },
      upgrades: existing ? { ...existing.upgrades } : {},
      customization: copyCustomization(nextCustom),
      lastSeenAt: existing ? existing.lastSeenAt : null,
      revision: existing ? existing.revision : 0,
      ...copyAdClaimState(existing),
    });
    return normalizeRead(nextCustom);
  }
}

export interface PgEconomyRepositoryOptions {
  now?: () => number;
}

/**
 * The claim precheck/carry read: the absolute economy, inventory, revision and the
 * two persisted ad claim fields, so a replay can return the state without a second read.
 */
const AD_CLAIM_READ_SQL = `SELECT coins, clicks, faces_destroyed, cubes_destroyed,
        lootboxes, keys, parts, appearance, economy_revision,
        last_ad_reward_at, last_ad_claim_id
 FROM user_economy WHERE user_id = $1`;

/**
 * The AC-16 grant: one conditional upsert. The conflict branch refuses the write
 * when the requested id is already the latest claim (same-id race) or while the
 * server-clock cooldown is still running, so exactly one of two concurrent claims
 * can grant. `$5` is the caller's server time in epoch ms, `$6` the claim id and
 * `$7` the cooldown in ms; all values stay parameterized.
 */
const AD_CLAIM_GRANT_SQL = `INSERT INTO user_economy
   (user_id, coins, lootboxes, keys, last_ad_reward_at, last_ad_claim_id, economy_revision)
 VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0), $6, 1)
 ON CONFLICT (user_id) DO UPDATE SET
   coins = user_economy.coins + EXCLUDED.coins,
   lootboxes = user_economy.lootboxes + EXCLUDED.lootboxes,
   keys = user_economy.keys + EXCLUDED.keys,
   last_ad_reward_at = EXCLUDED.last_ad_reward_at,
   last_ad_claim_id = EXCLUDED.last_ad_claim_id,
   economy_revision = user_economy.economy_revision + 1,
   updated_at = now()
 WHERE user_economy.last_ad_claim_id IS DISTINCT FROM $6
   AND (
     user_economy.last_ad_reward_at IS NULL
     OR user_economy.last_ad_reward_at <=
        to_timestamp($5 / 1000.0) - ($7::bigint * interval '1 millisecond')
   )
 RETURNING coins, clicks, faces_destroyed, cubes_destroyed,
           lootboxes, keys, parts, appearance, economy_revision, last_ad_reward_at`;

/** One success-shaped claim result built from an absolute `user_economy` row. */
function pgAdClaimSuccess(
  row: Record<string, unknown>,
  replayed: boolean,
  lastClaimedAtMs: number,
): ClaimAdRewardResult {
  return {
    kind: 'success',
    replayed,
    economy: rowToEconomy(row),
    customization: rowToCustomization(row),
    revision: rowToRevision(row),
    lastClaimedAtMs,
  };
}

function rowToEconomy(row: Record<string, unknown>): EconomyState {
  return {
    coins: Number(row.coins ?? 0),
    clicks: Number(row.clicks ?? 0),
    facesDestroyed: Number(row.faces_destroyed ?? 0),
    cubesDestroyed: Number(row.cubes_destroyed ?? 0),
  };
}

/** BIGINT columns arrive as strings from `pg`; 0 when the projection omits the column. */
function rowToRevision(row: Record<string, unknown>): number {
  return Number(row.economy_revision ?? 0);
}

function parseUpgrades(raw: unknown): UpgradeState {
  if (raw === null || raw === undefined) return {};
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return {};
  const out: UpgradeState = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const n = Number(value);
    if (Number.isFinite(n)) out[key] = n;
  }
  return out;
}

function parseParts(raw: unknown): Record<string, number> {
  if (raw === null || raw === undefined) return {};
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    // Only JSON numbers pass; strings/booleans/null are malformed counts.
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

function parseAppearance(raw: unknown): Record<string, string> {
  if (raw === null || raw === undefined) return {};
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

function rowToCustomization(row: Record<string, unknown>): CustomizationState {
  return normalizeRead({
    lootboxes: Number(row.lootboxes ?? 0),
    keys: Number(row.keys ?? 0),
    parts: parseParts(row.parts),
    appearance: parseAppearance(row.appearance),
  });
}

function toEpochMsOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/** The two persisted ad claim fields of one `user_economy` row. */
function pgAdClaimState(row: Record<string, unknown>): {
  lastClaimedAtMs: number | null;
  lastClaimId: string | null;
} {
  return {
    lastClaimedAtMs: toEpochMsOrNull(row.last_ad_reward_at),
    lastClaimId: typeof row.last_ad_claim_id === 'string' ? row.last_ad_claim_id : null,
  };
}

export class PgEconomyRepository implements EconomyRepository {
  private readonly db: EconomyDb;
  private readonly now: () => number;

  constructor(db: EconomyDb, options: PgEconomyRepositoryOptions = {}) {
    this.db = db;
    this.now = options.now ?? (() => Date.now());
  }

  async findByUserId(userId: string): Promise<EconomyState | null> {
    const result = await this.db.query(
      'SELECT coins, clicks, faces_destroyed, cubes_destroyed FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const row = result.rows[0];
    return row ? rowToEconomy(row) : null;
  }

  async findEconomySnapshot(userId: string): Promise<EconomySnapshot | null> {
    const result = await this.db.query(
      `SELECT coins, clicks, faces_destroyed, cubes_destroyed, economy_revision
       FROM user_economy WHERE user_id = $1`,
      [userId],
    );
    const row = result.rows[0];
    return row ? { economy: rowToEconomy(row), revision: rowToRevision(row) } : null;
  }

  async findAdRewardState(userId: string): Promise<AdRewardRecord> {
    const result = await this.db.query(
      'SELECT last_ad_reward_at FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const row = result.rows[0];
    return { lastClaimedAtMs: row ? toEpochMsOrNull(row.last_ad_reward_at) : null };
  }

  async claimAdReward(
    userId: string,
    claimId: string,
    reward: AdRewardGrant,
    cooldownMs: number,
    nowMs: number,
  ): Promise<ClaimAdRewardResult> {
    const initial = await this.db.query(AD_CLAIM_READ_SQL, [userId]);
    const existing = initial.rows[0];
    const verdict = classifyAdClaim(
      existing ?? null,
      pgAdClaimState,
      claimId,
      cooldownMs,
      nowMs,
    );
    if (verdict.kind === 'cooldown') {
      return { kind: 'cooldown', nextAvailableAtMs: verdict.nextAvailableAtMs };
    }
    if (verdict.kind === 'replay') {
      return pgAdClaimSuccess(verdict.row, true, verdict.lastClaimedAtMs);
    }
    const granted = await this.db.query(AD_CLAIM_GRANT_SQL, [
      userId,
      reward.coins,
      reward.lootboxes,
      reward.keys,
      nowMs,
      claimId,
      cooldownMs,
    ]);
    const grantedRow = granted.rows[0];
    if (grantedRow) {
      return pgAdClaimSuccess(grantedRow, false, nowMs);
    }
    // The conditional upsert wrote nothing: either a concurrent claim for this
    // account committed first, or the same claim id was committed by twin retry.
    // Re-read the committed state and classify it; only an unresolved state throws.
    const reread = await this.db.query(AD_CLAIM_READ_SQL, [userId]);
    const rereadVerdict = classifyAdClaim(
      reread.rows[0] ?? null,
      pgAdClaimState,
      claimId,
      cooldownMs,
      nowMs,
    );
    if (rereadVerdict.kind === 'cooldown') {
      return { kind: 'cooldown', nextAvailableAtMs: rereadVerdict.nextAvailableAtMs };
    }
    if (rereadVerdict.kind === 'replay') {
      return pgAdClaimSuccess(rereadVerdict.row, true, rereadVerdict.lastClaimedAtMs);
    }
    throw new Error(
      'ad claim upsert returned no row and the state is neither a replay nor a cooldown',
    );
  }

  async creditWithRevision(userId: string, delta: EconomyDelta): Promise<EconomySnapshot> {
    const coinsDelta = delta.coins ?? 0;
    const clicksDelta = delta.clicks ?? 0;
    const facesDelta = delta.facesDestroyed ?? 0;
    const cubesDelta = delta.cubesDestroyed ?? 0;
    const result = await this.db.query(
      `INSERT INTO user_economy (user_id, coins, clicks, faces_destroyed, cubes_destroyed, economy_revision)
       VALUES ($1, $2, $3, $4, $5, 1)
       ON CONFLICT (user_id) DO UPDATE SET
         coins = user_economy.coins + EXCLUDED.coins,
         clicks = user_economy.clicks + EXCLUDED.clicks,
         faces_destroyed = user_economy.faces_destroyed + EXCLUDED.faces_destroyed,
         cubes_destroyed = user_economy.cubes_destroyed + EXCLUDED.cubes_destroyed,
         economy_revision = user_economy.economy_revision + 1,
         updated_at = now()
       RETURNING coins, clicks, faces_destroyed, cubes_destroyed, economy_revision`,
      [userId, coinsDelta, clicksDelta, facesDelta, cubesDelta],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error('INSERT/UPDATE returned no row');
    }
    return { economy: rowToEconomy(row), revision: rowToRevision(row) };
  }

  async credit(userId: string, delta: EconomyDelta): Promise<EconomyState> {
    const snapshot = await this.creditWithRevision(userId, delta);
    return snapshot.economy;
  }

  async findUpgradesByUserId(userId: string): Promise<UpgradeState> {
    const snapshot = await this.findUpgradesSnapshot(userId);
    return snapshot.upgrades;
  }

  async findUpgradesSnapshot(
    userId: string,
  ): Promise<{ upgrades: UpgradeState; revision: number }> {
    const result = await this.db.query(
      'SELECT upgrades, economy_revision FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const row = result.rows[0];
    if (!row) return { upgrades: {}, revision: 0 };
    return { upgrades: parseUpgrades(row.upgrades), revision: rowToRevision(row) };
  }

  async purchaseUpgrade(
    userId: string,
    upgradeId: UpgradeId,
    cost: number,
    currentLevel: number,
  ): Promise<{ economy: EconomyState; upgrades: UpgradeState; revision: number } | null> {
    const path = [upgradeId];
    const result = await this.db.query(
      `UPDATE user_economy
       SET coins = coins - $2,
           upgrades = jsonb_set(upgrades, $3::text[], to_jsonb(($4 + 1)::int)),
           economy_revision = economy_revision + 1,
           updated_at = now()
       WHERE user_id = $1
         AND coins >= $2
         AND COALESCE((upgrades->>'${upgradeId}')::int, 0) = $4
       RETURNING coins, clicks, faces_destroyed, cubes_destroyed, upgrades, economy_revision`,
      [userId, cost, path, currentLevel],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      economy: rowToEconomy(row),
      upgrades: parseUpgrades(row.upgrades),
      revision: rowToRevision(row),
    };
  }

  async findLastSeenAt(userId: string): Promise<number | null> {
    const result = await this.db.query(
      'SELECT last_seen_at FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const row = result.rows[0];
    if (!row) return null;
    return toEpochMsOrNull(row.last_seen_at);
  }

  async touchLastSeen(userId: string, nowMs: number, expectedMs?: number | null): Promise<boolean> {
    if (expectedMs === undefined) {
      await this.db.query(
        `INSERT INTO user_economy (user_id, last_seen_at)
         VALUES ($1, to_timestamp($2 / 1000.0))
         ON CONFLICT (user_id) DO UPDATE SET
           last_seen_at = to_timestamp($2 / 1000.0),
           updated_at = now()`,
        [userId, nowMs],
      );
      return true;
    }
    if (expectedMs === null) {
      const result = await this.db.query(
        `INSERT INTO user_economy (user_id, last_seen_at)
         VALUES ($1, to_timestamp($2 / 1000.0))
         ON CONFLICT (user_id) DO NOTHING
         RETURNING user_id`,
        [userId, nowMs],
      );
      return (result.rows?.length ?? 0) > 0;
    }
    const result = await this.db.query(
      `UPDATE user_economy
       SET last_seen_at = to_timestamp($2 / 1000.0),
           updated_at = now()
       WHERE user_id = $1
         AND last_seen_at = to_timestamp($3 / 1000.0)
       RETURNING user_id`,
      [userId, nowMs, expectedMs],
    );
    return (result.rows?.length ?? 0) > 0;
  }

  async findCustomizationByUserId(userId: string): Promise<CustomizationState> {
    const result = await this.db.query(
      'SELECT lootboxes, keys, parts, appearance FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const row = result.rows[0];
    return row ? rowToCustomization(row) : copyCustomization(ZERO_CUSTOMIZATION);
  }

  async grantCustomization(
    userId: string,
    delta: { lootboxes?: number; keys?: number },
  ): Promise<CustomizationState> {
    const lootboxesDelta = delta.lootboxes ?? 0;
    const keysDelta = delta.keys ?? 0;
    const result = await this.db.query(
      `INSERT INTO user_economy (user_id, lootboxes, keys)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET
         lootboxes = user_economy.lootboxes + EXCLUDED.lootboxes,
         keys = user_economy.keys + EXCLUDED.keys,
         updated_at = now()
       RETURNING lootboxes, keys, parts, appearance`,
      [userId, lootboxesDelta, keysDelta],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error('INSERT/UPDATE returned no row');
    }
    return rowToCustomization(row);
  }

  async applyLootboxOpen(
    userId: string,
    partId: PartId,
  ): Promise<
    | { state: CustomizationState }
    | { reason: 'no_lootbox' }
    | { reason: 'no_key' }
  > {
    const result = await this.db.query(
      `UPDATE user_economy
       SET lootboxes = lootboxes - 1,
           keys = keys - 1,
           parts = jsonb_set(parts, $2::text[], to_jsonb(COALESCE((parts->>$3)::int, 0) + 1)),
           updated_at = now()
       WHERE user_id = $1
         AND lootboxes >= 1
         AND keys >= 1
       RETURNING lootboxes, keys, parts, appearance`,
      [userId, [partId], partId],
    );
    const row = result.rows[0];
    if (row) {
      return { state: rowToCustomization(row) };
    }
    // Determine which condition failed.
    const check = await this.db.query(
      'SELECT lootboxes, keys FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const existing = check.rows[0];
    const lootboxes = existing ? Number(existing.lootboxes ?? 0) : 0;
    if (lootboxes <= 0) return { reason: 'no_lootbox' };
    return { reason: 'no_key' };
  }

  async setAppearance(
    userId: string,
    appearance: Record<string, string>,
  ): Promise<CustomizationState> {
    const result = await this.db.query(
      `UPDATE user_economy
       SET appearance = $2::jsonb,
           updated_at = now()
       WHERE user_id = $1
       RETURNING lootboxes, keys, parts, appearance`,
      [userId, appearance],
    );
    const row = result.rows[0];
    if (row) {
      return rowToCustomization(row);
    }
    // No existing row: upsert a zero row carrying the appearance.
    const inserted = await this.db.query(
      `INSERT INTO user_economy (user_id, appearance)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (user_id) DO UPDATE SET
         appearance = EXCLUDED.appearance,
         updated_at = now()
       RETURNING lootboxes, keys, parts, appearance`,
      [userId, appearance],
    );
    const insertedRow = inserted.rows[0];
    if (!insertedRow) {
      throw new Error('INSERT/UPDATE returned no row');
    }
    return rowToCustomization(insertedRow);
  }

  async applyLootboxOpenV2(
    userId: string,
    partId: PartIdV3,
  ): Promise<
    | { state: CustomizationState; duplicate: boolean }
    | { reason: 'no_lootbox' }
    | { reason: 'no_key' }
  > {
    // One conditional atomic statement: `target` locks the row and captures the
    // pre-increment parts map, so `duplicate` is exact even for concurrent
    // opens, and the UPDATE consumes one lootbox and one key in the same
    // statement (counts cannot go negative because the target gate is >= 1).
    const result = await this.db.query(
      `WITH target AS (
         SELECT user_id, parts AS previous_parts
         FROM user_economy
         WHERE user_id = $1
           AND lootboxes >= 1
           AND keys >= 1
         FOR UPDATE
       )
       UPDATE user_economy e
       SET lootboxes = e.lootboxes - 1,
           keys = e.keys - 1,
           parts = jsonb_set(e.parts, $2::text[], to_jsonb(COALESCE((e.parts->>$3)::int, 0) + 1)),
           updated_at = now()
       FROM target t
       WHERE e.user_id = t.user_id
       RETURNING e.lootboxes, e.keys, e.parts, e.appearance,
                 t.previous_parts ? $3 AS duplicate`,
      [userId, [partId], partId],
    );
    const row = result.rows[0];
    if (row) {
      return {
        state: rowToCustomization(row),
        duplicate: row.duplicate === true,
      };
    }
    // Determine which condition failed; no row counts as no_lootbox.
    const check = await this.db.query(
      'SELECT lootboxes, keys FROM user_economy WHERE user_id = $1',
      [userId],
    );
    const existing = check.rows[0];
    const lootboxes = existing ? Number(existing.lootboxes ?? 0) : 0;
    if (lootboxes <= 0) return { reason: 'no_lootbox' };
    return { reason: 'no_key' };
  }

  async setSlotAppearance(
    userId: string,
    slot: SlotIdV3,
    partId: PartIdV3 | null,
  ): Promise<CustomizationState> {
    // One key changes: set with jsonb_set or delete with the jsonb `-`
    // operator; every other slot is untouched.
    const result = await this.db.query(
      `UPDATE user_economy
       SET appearance = CASE
             WHEN $3::text IS NULL THEN appearance - $2::text
             ELSE jsonb_set(appearance, ARRAY[$2::text], to_jsonb($3::text))
           END,
           updated_at = now()
       WHERE user_id = $1
       RETURNING lootboxes, keys, parts, appearance`,
      [userId, slot, partId],
    );
    const row = result.rows[0];
    if (row) {
      return rowToCustomization(row);
    }
    // No existing row: upsert a zero row carrying the single slot change.
    const inserted = await this.db.query(
      `INSERT INTO user_economy (user_id, appearance)
       VALUES ($1, CASE
                 WHEN $3::text IS NULL THEN '{}'::jsonb
                 ELSE jsonb_build_object($2::text, $3::text)
               END)
       ON CONFLICT (user_id) DO UPDATE SET
         appearance = CASE
           WHEN $3::text IS NULL THEN user_economy.appearance - $2::text
           ELSE jsonb_set(user_economy.appearance, ARRAY[$2::text], to_jsonb($3::text))
         END,
         updated_at = now()
       RETURNING lootboxes, keys, parts, appearance`,
      [userId, slot, partId],
    );
    const insertedRow = inserted.rows[0];
    if (!insertedRow) {
      throw new Error('INSERT/UPDATE returned no row');
    }
    return rowToCustomization(insertedRow);
  }
}
