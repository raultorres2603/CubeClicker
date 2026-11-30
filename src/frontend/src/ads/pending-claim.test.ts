import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AD_CLAIM_ID_MAX_LENGTH,
  AD_CLAIM_STATUSES,
  AD_PENDING_CLAIM_KEY_PREFIX,
  AD_PENDING_CLAIM_RETRY_DELAYS_MS,
  AD_PENDING_CLAIM_TTL_MS,
  PendingClaimStore,
  adClaimRetryDelayMs,
  classifyAdClaimFailure,
  createAdClaimId,
  createPendingClaimStore,
  initialAdClaimState,
  isValidClaimId,
  pendingClaimStorageKey,
  type AdClaimFailureCode,
  type AdClaimFailureKind,
  type AdClaimStorage,
  type AdPendingClaim,
} from './pending-claim';

/**
 * Unit tier for the durable pending claim store (T8; spec AC-32, AC-33): account-scoped
 * persistence before send, reload reads, bounded retry backoff, the exact 23 h expiry
 * boundary, the definitive/retryable error split, corrupt-value handling and the
 * `localStorage`-failure memory fallback with its warning flag.
 */

const NOW = 1_790_000_000_000;
const KEY = 'cubeclicker.ad.pending.acct-1';

/** The exact persisted entry for a claim created at {@link NOW} (no other fields). */
const STORED_CLAIM: AdPendingClaim = {
  claimId: 'claim-1',
  watchedAtMs: NOW,
  nextRetryAtMs: NOW + 1_000,
  attempts: 1,
};

const STORED_JSON =
  `{"claimId":"claim-1","watchedAtMs":${NOW},"nextRetryAtMs":${NOW + 1_000},"attempts":1}`;

type StorageOperation = 'get' | 'set' | 'remove';

/** Map-backed `localStorage` double with an injectable per-operation failure. */
class FakeStorage implements AdClaimStorage {
  readonly items = new Map<string, string>();
  readonly writes: Array<[string, string]> = [];
  failure: StorageOperation | null = null;

  getItem(key: string): string | null {
    this.maybeFail('get');
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.maybeFail('set');
    this.items.set(key, value);
    this.writes.push([key, value]);
  }

  removeItem(key: string): void {
    this.maybeFail('remove');
    this.items.delete(key);
  }

  private maybeFail(operation: StorageOperation): void {
    if (this.failure === operation) {
      throw new Error(`storage ${operation} failed`);
    }
  }
}

interface Harness {
  storage: FakeStorage;
  store: PendingClaimStore;
  setNow(value: number): void;
  advance(ms: number): void;
}

function createHarness(accountId = 'acct-1', storage = new FakeStorage()): Harness {
  let clock = NOW;
  const store = createPendingClaimStore(accountId, { storage, now: () => clock });
  return {
    storage,
    store,
    setNow(value: number): void {
      clock = value;
    },
    advance(ms: number): void {
      clock += ms;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('pinned constants', () => {
  it('pins the account key prefix, 23 h TTL, 64-char id cap and retry schedule', () => {
    expect(AD_PENDING_CLAIM_KEY_PREFIX).toBe('cubeclicker.ad.pending.');
    expect(AD_PENDING_CLAIM_TTL_MS).toBe(82_800_000);
    expect(AD_CLAIM_ID_MAX_LENGTH).toBe(64);
    expect(AD_PENDING_CLAIM_RETRY_DELAYS_MS).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 30_000,
    ]);
  });

  it('pins the closed claim status union and the idle state', () => {
    expect(AD_CLAIM_STATUSES).toEqual([
      'idle',
      'pending',
      'success',
      'cooldown',
      'retry',
      'expired',
    ]);
    expect(initialAdClaimState()).toEqual({
      status: 'idle',
      pending: null,
      storageWarning: false,
    });
  });

  it('builds the account-scoped key', () => {
    expect(pendingClaimStorageKey('acct-42')).toBe('cubeclicker.ad.pending.acct-42');
  });
});

describe('isValidClaimId', () => {
  it('accepts exactly 1–64 characters and rejects everything else', () => {
    const values: ReadonlyArray<unknown> = [
      'a',
      'x'.repeat(64),
      '',
      'x'.repeat(65),
      undefined,
      null,
      42,
      {},
      ['a'],
    ];

    expect(values.map((value) => isValidClaimId(value))).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe('createAdClaimId', () => {
  it('returns the injected factory value unchanged', () => {
    expect(createAdClaimId(() => 'claim-abc')).toBe('claim-abc');
  });

  it('throws the pinned error when the factory returns an invalid id', () => {
    const invalidValues = ['', 'x'.repeat(65)];

    const messages = invalidValues.map((value) => {
      try {
        createAdClaimId(() => value);
      } catch (error) {
        return (error as Error).message;
      }
      return 'did not throw';
    });

    expect(messages).toEqual([
      'claimId must be a string of 1–64 characters',
      'claimId must be a string of 1–64 characters',
    ]);
  });

  it('generates a random UUID by default', () => {
    const claimId = createAdClaimId();

    expect(claimId).toHaveLength(36);
    expect([claimId[8], claimId[13], claimId[18], claimId[23]]).toEqual(['-', '-', '-', '-']);
    expect(isValidClaimId(claimId)).toBe(true);
  });
});

describe('adClaimRetryDelayMs', () => {
  it('follows 1, 2, 4, 8, 16, 30 s and caps at 30 s', () => {
    const attempts = [1, 2, 3, 4, 5, 6, 7, 100];

    expect(attempts.map(adClaimRetryDelayMs)).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000, 30_000,
    ]);
  });

  it('rounds fractional attempts up and falls back to 1 s for invalid input', () => {
    const attempts = [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 2.5];

    expect(attempts.map(adClaimRetryDelayMs)).toEqual([1_000, 1_000, 1_000, 1_000, 4_000]);
  });
});

describe('classifyAdClaimFailure', () => {
  it('clears only the pinned definitive rejections and keeps everything else', () => {
    const cases: ReadonlyArray<readonly [AdClaimFailureCode, AdClaimFailureKind]> = [
      ['ad_cooldown', 'definitive'],
      ['bad_message', 'definitive'],
      ['not_authenticated', 'definitive'],
      ['ad_unavailable', 'retryable'],
      ['rate_limited', 'retryable'],
      ['not_joined', 'retryable'],
      ['network', 'retryable'],
      ['invalid_click', 'retryable'],
    ];

    expect(cases.map(([code]) => classifyAdClaimFailure(code))).toEqual([
      'definitive',
      'definitive',
      'definitive',
      'retryable',
      'retryable',
      'retryable',
      'retryable',
      'retryable',
    ]);
  });
});

describe('PendingClaimStore — creation and persistence before send', () => {
  it('rejects an empty account id', () => {
    expect(() => new PendingClaimStore('')).toThrow('accountId must be a non-empty string');
  });

  it('persists the exact opaque entry synchronously under the account key', () => {
    const harness = createHarness();

    const claim = harness.store.create('claim-1');

    expect(claim).toEqual(STORED_CLAIM);
    expect(harness.storage.items.get(KEY)).toBe(STORED_JSON);
    expect(harness.storage.writes).toEqual([[KEY, STORED_JSON]]);
    expect(harness.store.accountId).toBe('acct-1');
    expect(harness.store.storageWarning).toBe(false);
  });

  it('stores no token, PII or extra field', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    const raw = harness.storage.items.get(KEY) ?? '';
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    expect(Object.keys(parsed)).toEqual(['claimId', 'watchedAtMs', 'nextRetryAtMs', 'attempts']);
    expect(raw).not.toMatch(/@|email|username|token|account/i);
  });

  it('rejects an invalid claim id without writing', () => {
    const harness = createHarness();

    expect(() => harness.store.create('')).toThrow(
      'claimId must be a string of 1–64 characters',
    );
    expect(harness.storage.items.size).toBe(0);
  });

  it('defaults the clock to Date.now', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T12:00:00.000Z'));
    const storage = new FakeStorage();

    const store = new PendingClaimStore('acct-1', { storage });

    expect(store.create('claim-1')).toEqual({
      claimId: 'claim-1',
      watchedAtMs: 1_796_040_000_000,
      nextRetryAtMs: 1_796_040_001_000,
      attempts: 1,
    });
  });

  it('returns the store from the factory', () => {
    const storage = new FakeStorage();

    const store = createPendingClaimStore('acct-1', { storage, now: () => NOW });

    expect(store).toBeInstanceOf(PendingClaimStore);
    expect(store.accountId).toBe('acct-1');
  });
});

describe('PendingClaimStore — read, reload and account scoping', () => {
  it('returns none for an empty account', () => {
    const harness = createHarness();

    expect(harness.store.read()).toEqual({ kind: 'none' });
  });

  it('reads back the same pending claim from a new store instance (reload)', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    const reloaded = new PendingClaimStore('acct-1', {
      storage: harness.storage,
      now: () => NOW + 5_000,
    });

    expect(reloaded.read()).toEqual({ kind: 'pending', claim: STORED_CLAIM });
  });

  it('never exposes one account’s pending claim to another account', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    const other = new PendingClaimStore('acct-2', {
      storage: harness.storage,
      now: () => NOW,
    });

    expect(other.read()).toEqual({ kind: 'none' });
    expect(harness.storage.items.has('cubeclicker.ad.pending.acct-2')).toBe(false);
  });

  it('treats every corrupt or tampered value as absent and removes it', () => {
    const corruptValues = [
      'not json',
      'null',
      '[]',
      '{}',
      JSON.stringify({ ...STORED_CLAIM, claimId: '' }),
      JSON.stringify({ ...STORED_CLAIM, claimId: 'x'.repeat(65) }),
      JSON.stringify({ ...STORED_CLAIM, watchedAtMs: -1 }),
      JSON.stringify({ ...STORED_CLAIM, watchedAtMs: '1000' }),
      JSON.stringify({ ...STORED_CLAIM, nextRetryAtMs: null }),
      JSON.stringify({ ...STORED_CLAIM, attempts: 0 }),
      JSON.stringify({ ...STORED_CLAIM, attempts: 1.5 }),
      JSON.stringify({ ...STORED_CLAIM, attempts: '2' }),
    ];

    const results = corruptValues.map((raw) => {
      const harness = createHarness();
      harness.storage.items.set(KEY, raw);
      const result = harness.store.read();
      return { result, remaining: harness.storage.items.has(KEY) };
    });

    expect(results).toEqual([
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
      { result: { kind: 'none' }, remaining: false },
    ]);
  });

  it('clears the entry on demand and tolerates a second clear', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    harness.store.clear();

    expect(harness.storage.items.has(KEY)).toBe(false);
    expect(harness.store.read()).toEqual({ kind: 'none' });
    harness.store.clear();
    expect(harness.store.read()).toEqual({ kind: 'none' });
  });
});

describe('PendingClaimStore — bounded retry schedule', () => {
  it('persists each failed attempt with the 1, 2, 4, 8, 16, 30 s (capped) delay', () => {
    const harness = createHarness();
    let claim = harness.store.create('claim-1');

    const failures = [1_500, 4_000, 9_000, 18_000, 35_000, 66_000, 100_000];
    const scheduled = failures.map((offset) => {
      harness.setNow(NOW + offset);
      claim = harness.store.scheduleRetry(claim);
      return {
        watchedAtMs: claim.watchedAtMs,
        attempts: claim.attempts,
        nextRetryAtMs: claim.nextRetryAtMs - NOW,
      };
    });

    expect(scheduled).toEqual([
      { watchedAtMs: NOW, attempts: 2, nextRetryAtMs: 2_500 },
      { watchedAtMs: NOW, attempts: 3, nextRetryAtMs: 6_000 },
      { watchedAtMs: NOW, attempts: 4, nextRetryAtMs: 13_000 },
      { watchedAtMs: NOW, attempts: 5, nextRetryAtMs: 26_000 },
      { watchedAtMs: NOW, attempts: 6, nextRetryAtMs: 51_000 },
      { watchedAtMs: NOW, attempts: 7, nextRetryAtMs: 96_000 },
      { watchedAtMs: NOW, attempts: 8, nextRetryAtMs: 130_000 },
    ]);
    expect(harness.storage.items.get(KEY)).toBe(
      JSON.stringify({
        claimId: 'claim-1',
        watchedAtMs: NOW,
        nextRetryAtMs: NOW + 130_000,
        attempts: 8,
      }),
    );
  });

  it('keeps the same claim id across every retry', () => {
    const harness = createHarness();
    const claim = harness.store.create('claim-1');
    harness.setNow(NOW + 10_000);

    const retry = harness.store.scheduleRetry(claim);

    expect(retry.claimId).toBe('claim-1');
    expect(harness.store.read()).toEqual({ kind: 'pending', claim: retry });
  });
});

describe('PendingClaimStore — 23 h expiry', () => {
  it('keeps the entry one millisecond before the TTL boundary', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    const store = new PendingClaimStore('acct-1', {
      storage: harness.storage,
      now: () => NOW + AD_PENDING_CLAIM_TTL_MS - 1,
    });

    expect(store.read()).toEqual({ kind: 'pending', claim: STORED_CLAIM });
  });

  it('reports expired at exactly 23 h and removes the entry', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    const store = new PendingClaimStore('acct-1', {
      storage: harness.storage,
      now: () => NOW + AD_PENDING_CLAIM_TTL_MS,
    });

    expect(store.read()).toEqual({ kind: 'expired', claim: STORED_CLAIM });
    expect(harness.storage.items.has(KEY)).toBe(false);
    expect(store.read()).toEqual({ kind: 'none' });
  });

  it('does not expire when the local clock moves before the watched time', () => {
    const harness = createHarness();
    harness.store.create('claim-1');

    const store = new PendingClaimStore('acct-1', {
      storage: harness.storage,
      now: () => NOW - 60_000,
    });

    expect(store.read()).toEqual({ kind: 'pending', claim: STORED_CLAIM });
  });
});

describe('PendingClaimStore — localStorage failure fallback', () => {
  it('keeps the claim in memory and raises the warning when the write throws', () => {
    const harness = createHarness();
    harness.storage.failure = 'set';

    const claim = harness.store.create('claim-1');

    expect(claim).toEqual(STORED_CLAIM);
    expect(harness.storage.items.has(KEY)).toBe(false);
    expect(harness.store.storageWarning).toBe(true);
    expect(harness.store.read()).toEqual({ kind: 'pending', claim: STORED_CLAIM });
  });

  it('clears the in-session entry when already memory-only', () => {
    const harness = createHarness();
    harness.storage.failure = 'set';
    harness.store.create('claim-1');

    harness.store.clear();

    expect(harness.store.read()).toEqual({ kind: 'none' });
    expect(harness.store.storageWarning).toBe(true);
  });

  it('falls back to the memory mirror when a later read throws', () => {
    const harness = createHarness();
    harness.store.create('claim-1');
    harness.storage.failure = 'get';

    expect(harness.store.read()).toEqual({ kind: 'pending', claim: STORED_CLAIM });
    expect(harness.store.storageWarning).toBe(true);
  });

  it('falls back to memory when removal throws, clearing the in-session view', () => {
    const harness = createHarness();
    harness.store.create('claim-1');
    harness.storage.failure = 'remove';

    harness.store.clear();

    expect(harness.store.storageWarning).toBe(true);
    expect(harness.store.read()).toEqual({ kind: 'none' });
  });

  it('uses memory with a warning when no window/localStorage exists (node)', () => {
    const store = new PendingClaimStore('acct-1', { now: () => NOW });

    expect(store.storageWarning).toBe(true);
    const claim = store.create('claim-1');
    expect(store.read()).toEqual({ kind: 'pending', claim });
    expect(new PendingClaimStore('acct-1', { now: () => NOW }).read()).toEqual({ kind: 'none' });
  });

  it('forces the memory fallback when storage is explicitly null', () => {
    const store = new PendingClaimStore('acct-1', { storage: null, now: () => NOW });

    expect(store.storageWarning).toBe(true);
    const claim = store.create('claim-1');
    expect(store.read()).toEqual({ kind: 'pending', claim });
  });

  it('uses window.localStorage by default when it is available', () => {
    const storage = new FakeStorage();
    vi.stubGlobal('window', { localStorage: storage });

    const store = new PendingClaimStore('acct-1', { now: () => NOW });
    const claim = store.create('claim-1');

    expect(store.storageWarning).toBe(false);
    expect(storage.items.get(KEY)).toBe(STORED_JSON);
    expect(store.read()).toEqual({ kind: 'pending', claim });
  });

  it('falls back safely when reading window.localStorage itself throws', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('storage blocked');
      },
    });

    const store = new PendingClaimStore('acct-1', { now: () => NOW });
    const claim = store.create('claim-1');

    expect(store.storageWarning).toBe(true);
    expect(store.read()).toEqual({ kind: 'pending', claim });
  });
});

describe('pending-claim module purity', () => {
  it('makes no network or navigation call', () => {
    const source = readFileSync(new URL('./pending-claim.ts', import.meta.url), 'utf8');

    expect(source).not.toMatch(
      /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|navigator|document)\b/u,
    );
  });
});
