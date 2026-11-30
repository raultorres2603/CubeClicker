/**
 * Durable pending rewarded-ad claim store (T8; spec AC-32, AC-33; plan § 6).
 *
 * A watched ad must never lose its reward because a response, tab or connection
 * disappeared. The panel creates an opaque claim id on `onViewed`; the session (T10) calls
 * {@link AdPendingClaimStore.create} **before** sending `claimAdReward`, so the entry is
 * already durable if the socket dies mid-send. The entry lives under the account-scoped key
 * `cubeclicker.ad.pending.<accountId>` and contains only:
 *
 * ```ts
 * { claimId, watchedAtMs, nextRetryAtMs, attempts }
 * ```
 *
 * No token, email, username or other PII is stored, and the kept timestamps are used only
 * for retry timing and the 23 h expiry — never to compute eligibility or the cooldown
 * (the server owns both). Retries reuse the same claim id with bounded backoff
 * `1, 2, 4, 8, 16, 30 s` (capped); the entry expires after `AD_PENDING_CLAIM_TTL_MS`
 * (23 h, strictly below the 24 h server cooldown) and is removed on success, a definitive
 * rejection or expiry.
 *
 * Storage is `window.localStorage` by default. Reading, writing or removing can throw
 * (sandboxed iframe, blocked third-party storage, quota); the store then falls back to an
 * in-memory map for the rest of its lifetime and reports `storageWarning === true`, so the
 * panel can warn that a reload may lose the claim. A corrupt or tampered value is treated
 * as absent — it is removed and never crashes the caller.
 */

import type { ErrorCode } from '../multiplayer/protocol';

/** Account-scoped key prefix: `cubeclicker.ad.pending.<accountId>`. */
export const AD_PENDING_CLAIM_KEY_PREFIX = 'cubeclicker.ad.pending.';

/** Pending-entry lifetime: 23 h, strictly below the server's 24 h cooldown (AC-33). */
export const AD_PENDING_CLAIM_TTL_MS = 23 * 60 * 60 * 1000;

/** Maximum accepted claim-id length; mirrors the backend `AD_CLAIM_ID_MAX_LENGTH`. */
export const AD_CLAIM_ID_MAX_LENGTH = 64;

/** Bounded retry backoff in milliseconds: 1 s, 2 s, 4 s, 8 s, 16 s, then 30 s (cap). */
export const AD_PENDING_CLAIM_RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000] as const;

/** The session-visible claim statuses (plan § 6 claim lifecycle). */
export const AD_CLAIM_STATUSES = [
  'idle',
  'pending',
  'success',
  'cooldown',
  'retry',
  'expired',
] as const;

/** One claim lifecycle status: idle → pending → (success | cooldown | retry → … | expired). */
export type AdClaimStatus = (typeof AD_CLAIM_STATUSES)[number];

/** The exact value persisted under the account-scoped key (no PII beyond the opaque id). */
export interface AdPendingClaim {
  /** Opaque client-generated id reused by every retry of this ad attempt. */
  claimId: string;
  /** When the ad was watched; drives only the 23 h expiry. */
  watchedAtMs: number;
  /** When the next same-id retry is due; the session owns the timer. */
  nextRetryAtMs: number;
  /** Claim frames sent for this attempt so far (the initial send counts as 1). */
  attempts: number;
}

/** The session snapshot shape the panel reads (plan § 6). */
export interface AdClaimState {
  status: AdClaimStatus;
  /** The persisted pending claim while `pending`/`retry`; `null` otherwise. */
  pending: AdPendingClaim | null;
  /** `true` when the pending claim is memory-only because storage failed (AC-32). */
  storageWarning: boolean;
}

/** The initial snapshot: no claim has been attempted in this session. */
export function initialAdClaimState(): AdClaimState {
  return { status: 'idle', pending: null, storageWarning: false };
}

/** Every claim failure the session can classify; `network` is a transport-level failure. */
export type AdClaimFailureCode = ErrorCode | 'network';

/** What the session does with a failed claim: clear the entry, or keep and retry it. */
export type AdClaimFailureKind = 'definitive' | 'retryable';

/** AC-33 definitive rejections: the entry is cleared and the `Get help` notice is shown. */
const DEFINITIVE_AD_CLAIM_FAILURES: ReadonlySet<AdClaimFailureCode> = new Set([
  'ad_cooldown',
  'bad_message',
  'not_authenticated',
]);

/**
 * Classifies one claim failure (AC-33).
 *
 * Only `ad_cooldown`, `bad_message` and `not_authenticated` are definitive. Everything
 * else — `ad_unavailable`, `rate_limited`, a transient `not_joined` and network errors —
 * is retryable, and an unexpected code is also kept (fail-safe: a watched-ad obligation is
 * never silently dropped).
 */
export function classifyAdClaimFailure(code: AdClaimFailureCode): AdClaimFailureKind {
  return DEFINITIVE_AD_CLAIM_FAILURES.has(code) ? 'definitive' : 'retryable';
}

/** Whether `value` is a valid claim id: a string of 1–64 characters (AC-14/AC-32). */
export function isValidClaimId(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= AD_CLAIM_ID_MAX_LENGTH;
}

/** Builds the account-scoped storage key; a different account never shares a key. */
export function pendingClaimStorageKey(accountId: string): string {
  return `${AD_PENDING_CLAIM_KEY_PREFIX}${accountId}`;
}

/** Generates one fresh opaque claim id; tests inject a deterministic factory. */
export type AdClaimIdFactory = () => string;

/** Default factory: a random UUID, available in Node 24 and secure browser contexts. */
function defaultAdClaimIdFactory(): string {
  return crypto.randomUUID();
}

/** The pinned invalid-id error, shared by generation and storage. */
function invalidClaimIdError(): TypeError {
  return new TypeError(`claimId must be a string of 1–${AD_CLAIM_ID_MAX_LENGTH} characters`);
}

/**
 * Generates and validates one fresh claim id.
 *
 * A new ad attempt always creates a new id through this function; retries reuse the id
 * already persisted by {@link AdPendingClaimStore}.
 *
 * @throws `TypeError` when the injected/default factory returns a value outside 1–64 chars.
 */
export function createAdClaimId(factory: AdClaimIdFactory = defaultAdClaimIdFactory): string {
  const claimId = factory();
  if (!isValidClaimId(claimId)) {
    throw invalidClaimIdError();
  }
  return claimId;
}

/**
 * Delay before the next retry after `attempts` claim frames have been sent.
 *
 * `attempts === 1` (the initial send) → 1 s, then 2, 4, 8, 16 and 30 s; every later
 * attempt stays at the 30 s cap. Non-positive/non-finite input falls back to 1 s.
 */
export function adClaimRetryDelayMs(attempts: number): number {
  if (!Number.isFinite(attempts) || attempts < 1) {
    return AD_PENDING_CLAIM_RETRY_DELAYS_MS[0];
  }
  const index = Math.min(Math.ceil(attempts), AD_PENDING_CLAIM_RETRY_DELAYS_MS.length) - 1;
  return AD_PENDING_CLAIM_RETRY_DELAYS_MS[index];
}

/** The `localStorage`-shaped persistence seam; the session may inject a test double. */
export interface AdClaimStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The result of reading the account's pending entry. */
export type AdPendingClaimReadResult =
  | { kind: 'none' }
  | { kind: 'pending'; claim: AdPendingClaim }
  | { kind: 'expired'; claim: AdPendingClaim };

/** Store options; both seams are optional in production. */
export interface AdPendingClaimStoreOptions {
  /**
   * Persistence seam. Omit to read `window.localStorage`; pass `null` to force the
   * in-memory fallback (with the warning flag set), as in tests.
   */
  storage?: AdClaimStorage | null;
  /** Clock seam; defaults to `Date.now`. All timestamps come from here. */
  now?: () => number;
}

/** The claim persistence surface the session owns (T10). */
export interface AdPendingClaimStore {
  /** The account this store is scoped to. */
  readonly accountId: string;
  /** `true` when the pending entry is memory-only because storage failed (AC-32). */
  readonly storageWarning: boolean;
  /** Persists a fresh claim before the claiming connection sends it. */
  create(claimId: string): AdPendingClaim;
  /** Reads the account's entry; an expired entry is removed and reported as `expired`. */
  read(): AdPendingClaimReadResult;
  /** Records one failed send and persists the next bounded-retry deadline. */
  scheduleRetry(claim: AdPendingClaim): AdPendingClaim;
  /** Removes the entry after a success ack or a definitive rejection. */
  clear(): void;
}

/** In-memory `AdClaimStorage` used when `localStorage` is missing or throws. */
class MemoryClaimStorage implements AdClaimStorage {
  private readonly items = new Map<string, string>();

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}

/** Reads `window.localStorage`, tolerating a missing window and a throwing getter. */
function readWindowStorage(): AdClaimStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** A finite, non-negative timestamp (milliseconds since the epoch). */
function isTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Parses one persisted value defensively; anything malformed returns `null` and is
 * treated as absent by the caller. Extra properties are ignored, never adopted.
 */
function parseStoredClaim(raw: string): AdPendingClaim | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (!isValidClaimId(record.claimId)) return null;
  if (!isTimestamp(record.watchedAtMs)) return null;
  if (!isTimestamp(record.nextRetryAtMs)) return null;
  if (
    typeof record.attempts !== 'number' ||
    !Number.isInteger(record.attempts) ||
    record.attempts < 1
  ) {
    return null;
  }
  return {
    claimId: record.claimId,
    watchedAtMs: record.watchedAtMs,
    nextRetryAtMs: record.nextRetryAtMs,
    attempts: record.attempts,
  };
}

/**
 * Account-scoped durable pending-claim store.
 *
 * One instance represents one tab's view of one account's pending claim. Reading on
 * startup (reload) or after a reconnect uses {@link read}; `create` and `scheduleRetry`
 * write synchronously before returning, so the session can send only after persistence.
 */
export class PendingClaimStore implements AdPendingClaimStore {
  readonly accountId: string;
  private readonly key: string;
  private readonly now: () => number;
  private readonly memory = new MemoryClaimStorage();
  private storage: AdClaimStorage;
  private memoryOnly: boolean;
  private warned: boolean;

  constructor(accountId: string, options: AdPendingClaimStoreOptions = {}) {
    if (accountId.length === 0) {
      throw new TypeError('accountId must be a non-empty string');
    }
    this.accountId = accountId;
    this.key = pendingClaimStorageKey(accountId);
    this.now = options.now ?? (() => Date.now());

    const injected = options.storage;
    const storage = injected === undefined ? readWindowStorage() : injected;
    if (storage === null) {
      this.storage = this.memory;
      this.memoryOnly = true;
      this.warned = true;
    } else {
      this.storage = storage;
      this.memoryOnly = false;
      this.warned = false;
    }
  }

  get storageWarning(): boolean {
    return this.warned;
  }

  create(claimId: string): AdPendingClaim {
    if (!isValidClaimId(claimId)) {
      throw invalidClaimIdError();
    }
    const watchedAtMs = this.now();
    const claim: AdPendingClaim = {
      claimId,
      watchedAtMs,
      nextRetryAtMs: watchedAtMs + adClaimRetryDelayMs(1),
      attempts: 1,
    };
    this.write(claim);
    return claim;
  }

  read(): AdPendingClaimReadResult {
    const raw = this.readRaw();
    if (raw === null) return { kind: 'none' };
    const claim = parseStoredClaim(raw);
    if (claim === null) {
      this.removeRaw();
      return { kind: 'none' };
    }
    if (this.now() - claim.watchedAtMs >= AD_PENDING_CLAIM_TTL_MS) {
      this.removeRaw();
      return { kind: 'expired', claim };
    }
    return { kind: 'pending', claim };
  }

  scheduleRetry(claim: AdPendingClaim): AdPendingClaim {
    const failedAtMs = this.now();
    const next: AdPendingClaim = {
      claimId: claim.claimId,
      watchedAtMs: claim.watchedAtMs,
      nextRetryAtMs: failedAtMs + adClaimRetryDelayMs(claim.attempts),
      attempts: claim.attempts + 1,
    };
    this.write(next);
    return next;
  }

  clear(): void {
    this.removeRaw();
  }

  /** Reads the raw value, switching permanently to the memory fallback on a throw. */
  private readRaw(): string | null {
    if (this.memoryOnly) return this.memory.getItem(this.key);
    try {
      return this.storage.getItem(this.key);
    } catch {
      this.useMemoryFallback();
      return this.memory.getItem(this.key);
    }
  }

  /** Persists synchronously; the memory mirror makes a later storage failure recoverable. */
  private write(claim: AdPendingClaim): void {
    const raw = JSON.stringify({
      claimId: claim.claimId,
      watchedAtMs: claim.watchedAtMs,
      nextRetryAtMs: claim.nextRetryAtMs,
      attempts: claim.attempts,
    });
    this.memory.setItem(this.key, raw);
    if (this.memoryOnly) return;
    try {
      this.storage.setItem(this.key, raw);
    } catch {
      this.useMemoryFallback();
    }
  }

  private removeRaw(): void {
    this.memory.removeItem(this.key);
    if (this.memoryOnly) return;
    try {
      this.storage.removeItem(this.key);
    } catch {
      this.useMemoryFallback();
    }
  }

  private useMemoryFallback(): void {
    this.storage = this.memory;
    this.memoryOnly = true;
    this.warned = true;
  }
}

/** Creates the store for one account; the session owns exactly one at a time. */
export function createPendingClaimStore(
  accountId: string,
  options: AdPendingClaimStoreOptions = {},
): PendingClaimStore {
  return new PendingClaimStore(accountId, options);
}
