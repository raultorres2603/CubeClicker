/**
 * Pure frontend rewarded-ad counters (T8; spec AC-26, plan § 9).
 *
 * The panel/provider wiring (T9/T11) records every user-visible ad step here:
 * menu opens, ad requests, each terminal `AdBreakStatus`, viewed/dismissed callbacks and
 * the claim outcomes. The module is deliberately inert: no network I/O, no timers, no
 * storage and no PII — only numeric counters keyed by the closed status union. The
 * dev-only `PerfOverlay` (T11) renders the snapshot behind `VITE_PERF_OVERLAY`.
 *
 * `snapshot()` returns a plain copy, so a consumer (or a test) cannot mutate the recorder
 * through a previously read snapshot.
 */

import { AD_BREAK_STATUSES, type AdBreakStatus } from './provider';

/** One count per terminal break status, so the AC-26 matrix cannot drift from AC-9. */
export type AdBreakDoneCounts = { [Status in AdBreakStatus]: number };

/** The immutable-ish value `PerfOverlay`/tests read; every field is a plain number. */
export interface AdMetricsSnapshot {
  menuOpen: number;
  adRequest: number;
  breakDone: AdBreakDoneCounts;
  viewed: number;
  dismissed: number;
  claimAttempt: number;
  claimSuccess: number;
  claimCooldown: number;
  claimError: number;
}

/** The recording surface the panel/provider wiring calls (spec AC-26). */
export interface AdMetrics {
  recordMenuOpen(): void;
  recordAdRequest(): void;
  recordBreakDone(status: AdBreakStatus): void;
  recordViewed(): void;
  recordDismissed(): void;
  recordClaimAttempt(): void;
  recordClaimSuccess(): void;
  recordClaimCooldown(): void;
  recordClaimError(): void;
  snapshot(): AdMetricsSnapshot;
}

/** Builds the all-zero break map from the closed status union. */
function createBreakDoneCounts(): AdBreakDoneCounts {
  const counts = {} as AdBreakDoneCounts;
  for (const status of AD_BREAK_STATUSES) {
    counts[status] = 0;
  }
  return counts;
}

/**
 * In-memory counter recorder. Every method increments exactly one counter; there is no
 * sampling, batching or I/O, so behaviour is identical in tests and production.
 */
export class AdMetricsRecorder implements AdMetrics {
  private menuOpen = 0;
  private adRequest = 0;
  private viewed = 0;
  private dismissed = 0;
  private claimAttempt = 0;
  private claimSuccess = 0;
  private claimCooldown = 0;
  private claimError = 0;
  private readonly breakDone: AdBreakDoneCounts = createBreakDoneCounts();

  recordMenuOpen(): void {
    this.menuOpen += 1;
  }

  recordAdRequest(): void {
    this.adRequest += 1;
  }

  recordBreakDone(status: AdBreakStatus): void {
    // Runtime guard: an untyped adapter cannot create a non-status key in the snapshot.
    if (!AD_BREAK_STATUSES.includes(status)) return;
    this.breakDone[status] += 1;
  }

  recordViewed(): void {
    this.viewed += 1;
  }

  recordDismissed(): void {
    this.dismissed += 1;
  }

  recordClaimAttempt(): void {
    this.claimAttempt += 1;
  }

  recordClaimSuccess(): void {
    this.claimSuccess += 1;
  }

  recordClaimCooldown(): void {
    this.claimCooldown += 1;
  }

  recordClaimError(): void {
    this.claimError += 1;
  }

  /** Returns a fresh copy: mutating it never changes the recorder. */
  snapshot(): AdMetricsSnapshot {
    return {
      menuOpen: this.menuOpen,
      adRequest: this.adRequest,
      breakDone: { ...this.breakDone },
      viewed: this.viewed,
      dismissed: this.dismissed,
      claimAttempt: this.claimAttempt,
      claimSuccess: this.claimSuccess,
      claimCooldown: this.claimCooldown,
      claimError: this.claimError,
    };
  }
}

/** Creates the recorder the session/panel share for one page lifetime. */
export function createAdMetrics(): AdMetricsRecorder {
  return new AdMetricsRecorder();
}
