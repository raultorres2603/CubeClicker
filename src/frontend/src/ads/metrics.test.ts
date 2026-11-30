import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  AdMetricsRecorder,
  createAdMetrics,
  type AdBreakDoneCounts,
  type AdMetricsSnapshot,
} from './metrics';
import { AD_BREAK_STATUSES, type AdBreakStatus } from './provider';

/**
 * Unit tier for the pure frontend ad counters (T8; spec AC-26): the pinned zero snapshot,
 * every counter, the per-status `breakDone` map, the defensive copy and the runtime status
 * guard. The source assertion proves the module performs no network/storage/timer I/O and
 * holds no labels that could carry PII.
 */

const ZERO_BREAK_DONE: AdBreakDoneCounts = {
  viewed: 0,
  dismissed: 0,
  noAdPreloaded: 0,
  frequencyCapped: 0,
  timeout: 0,
  error: 0,
  notReady: 0,
  invalid: 0,
  ignored: 0,
  other: 0,
};

const ZERO_SNAPSHOT: AdMetricsSnapshot = {
  menuOpen: 0,
  adRequest: 0,
  breakDone: ZERO_BREAK_DONE,
  viewed: 0,
  dismissed: 0,
  claimAttempt: 0,
  claimSuccess: 0,
  claimCooldown: 0,
  claimError: 0,
};

describe('createAdMetrics — initial snapshot', () => {
  it('starts every AC-26 counter at zero with all ten break statuses present', () => {
    const metrics = createAdMetrics();

    expect(metrics).toBeInstanceOf(AdMetricsRecorder);
    expect(metrics.snapshot()).toEqual(ZERO_SNAPSHOT);
    expect(Object.keys(metrics.snapshot().breakDone)).toEqual([...AD_BREAK_STATUSES]);
  });
});

describe('AdMetricsRecorder — direct counters', () => {
  it('increments each non-break counter by exactly one per record call', () => {
    const metrics = createAdMetrics();

    metrics.recordMenuOpen();
    metrics.recordAdRequest();
    metrics.recordViewed();
    metrics.recordDismissed();
    metrics.recordClaimAttempt();
    metrics.recordClaimSuccess();
    metrics.recordClaimCooldown();
    metrics.recordClaimError();

    expect(metrics.snapshot()).toEqual({
      menuOpen: 1,
      adRequest: 1,
      breakDone: ZERO_BREAK_DONE,
      viewed: 1,
      dismissed: 1,
      claimAttempt: 1,
      claimSuccess: 1,
      claimCooldown: 1,
      claimError: 1,
    });
  });

  it('accumulates repeated records', () => {
    const metrics = createAdMetrics();

    metrics.recordMenuOpen();
    metrics.recordMenuOpen();
    metrics.recordAdRequest();
    metrics.recordAdRequest();
    metrics.recordAdRequest();
    metrics.recordViewed();
    metrics.recordViewed();
    metrics.recordDismissed();
    metrics.recordDismissed();
    metrics.recordDismissed();
    metrics.recordClaimAttempt();
    metrics.recordClaimAttempt();
    metrics.recordClaimSuccess();
    metrics.recordClaimCooldown();
    metrics.recordClaimCooldown();
    metrics.recordClaimError();
    metrics.recordClaimError();

    expect(metrics.snapshot()).toEqual({
      menuOpen: 2,
      adRequest: 3,
      breakDone: ZERO_BREAK_DONE,
      viewed: 2,
      dismissed: 3,
      claimAttempt: 2,
      claimSuccess: 1,
      claimCooldown: 2,
      claimError: 2,
    });
  });
});

describe('AdMetricsRecorder — breakDone per status', () => {
  it('counts every AdBreakStatus independently, including viewed and dismissed', () => {
    const metrics = createAdMetrics();

    for (const status of AD_BREAK_STATUSES) {
      metrics.recordBreakDone(status);
    }

    expect(metrics.snapshot().breakDone).toEqual({
      viewed: 1,
      dismissed: 1,
      noAdPreloaded: 1,
      frequencyCapped: 1,
      timeout: 1,
      error: 1,
      notReady: 1,
      invalid: 1,
      ignored: 1,
      other: 1,
    });
  });

  it('increments only the recorded status', () => {
    const metrics = createAdMetrics();

    metrics.recordBreakDone('frequencyCapped');
    metrics.recordBreakDone('frequencyCapped');
    metrics.recordBreakDone('noAdPreloaded');

    expect(metrics.snapshot().breakDone).toEqual({
      viewed: 0,
      dismissed: 0,
      noAdPreloaded: 1,
      frequencyCapped: 2,
      timeout: 0,
      error: 0,
      notReady: 0,
      invalid: 0,
      ignored: 0,
      other: 0,
    });
  });

  it('ignores a status outside the closed union instead of adding a snapshot key', () => {
    const metrics = createAdMetrics();

    metrics.recordBreakDone('unexpected' as AdBreakStatus);

    expect(metrics.snapshot()).toEqual(ZERO_SNAPSHOT);
  });
});

describe('AdMetricsRecorder — snapshot isolation', () => {
  it('returns a fresh copy so mutating one snapshot cannot change the recorder', () => {
    const metrics = createAdMetrics();
    metrics.recordMenuOpen();

    const first = metrics.snapshot();
    first.menuOpen = 99;
    first.breakDone.viewed = 99;

    expect(metrics.snapshot()).toEqual({
      menuOpen: 1,
      adRequest: 0,
      breakDone: ZERO_BREAK_DONE,
      viewed: 0,
      dismissed: 0,
      claimAttempt: 0,
      claimSuccess: 0,
      claimCooldown: 0,
      claimError: 0,
    });
  });

  it('keeps independent recorders independent', () => {
    const first = createAdMetrics();
    const second = createAdMetrics();

    first.recordAdRequest();
    second.recordClaimAttempt();

    expect(first.snapshot()).toEqual({
      menuOpen: 0,
      adRequest: 1,
      breakDone: ZERO_BREAK_DONE,
      viewed: 0,
      dismissed: 0,
      claimAttempt: 0,
      claimSuccess: 0,
      claimCooldown: 0,
      claimError: 0,
    });
    expect(second.snapshot()).toEqual({
      menuOpen: 0,
      adRequest: 0,
      breakDone: ZERO_BREAK_DONE,
      viewed: 0,
      dismissed: 0,
      claimAttempt: 1,
      claimSuccess: 0,
      claimCooldown: 0,
      claimError: 0,
    });
  });
});

describe('metrics module purity', () => {
  it('contains no network, storage, timer, clock or PII surface (AC-26)', () => {
    const source = readFileSync(new URL('./metrics.ts', import.meta.url), 'utf8');

    expect(source).not.toMatch(
      /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|document|window|setTimeout|setInterval|Date\.now|performance\.now|Math\.random)\b/u,
    );
    expect(source).not.toMatch(/\b(?:email|username|accountId|userId|playerId|claimId)\b/u);
  });

  it('exposes only numeric leaves and the pinned status keys (no free-text labels)', () => {
    const metrics = createAdMetrics();
    metrics.recordMenuOpen();
    metrics.recordBreakDone('viewed');
    metrics.recordClaimError();

    const snapshot = metrics.snapshot();
    expect(Object.entries(snapshot).map(([key, value]) => [key, typeof value])).toEqual([
      ['menuOpen', 'number'],
      ['adRequest', 'number'],
      ['breakDone', 'object'],
      ['viewed', 'number'],
      ['dismissed', 'number'],
      ['claimAttempt', 'number'],
      ['claimSuccess', 'number'],
      ['claimCooldown', 'number'],
      ['claimError', 'number'],
    ]);
    expect(Object.entries(snapshot.breakDone).map(([key, value]) => [key, typeof value])).toEqual(
      AD_BREAK_STATUSES.map((status) => [status, 'number']),
    );
  });
});
