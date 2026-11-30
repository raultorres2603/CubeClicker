/**
 * Ad provider seam (T7; spec AC-9, AC-10, AC-12).
 *
 * The frontend talks to rewarded ads only through {@link AdProvider}: `init()` loads
 * whatever the provider needs (the real adapter lazily inserts the AdSense script),
 * `isReady()` reports whether a placement can be requested, and `showRewarded(handlers)`
 * starts one placement. The seam is provider-neutral: `FakeAdProvider` is the dev/test
 * default and `AdSenseAdProvider` is the owner-opt-in real adapter.
 *
 * {@link createAdPlacement} owns the callback contract so both adapters cannot drift:
 *
 * - `onRewardAvailable(showAd)` fires at most once per placement. `showAd` is invoked by
 *   the player's confirmation action, never by the adapter.
 * - A completed view fires `onViewed()` then `onDone('viewed')`; a dismissal fires
 *   `onDismissed()` then `onDone('dismissed')`; every other terminal status fires only
 *   `onDone(status)`.
 * - `onViewed()` is the **only** claim trigger. `onDone('viewed')` is cleanup/metrics and
 *   never claims again, and no handler runs after the first terminal callback.
 * - A provider/API failure fires `onError(reason)` before the terminal `onDone(status)`.
 *
 * The status union is closed on purpose: a misspelled provider break status maps to
 * `other` instead of widening the union (see `adsense.ts`).
 */

/**
 * Closed set of rewarded-ad terminal statuses (spec AC-9). `viewed` and `dismissed` are
 * the only statuses that also fire a matching `onViewed`/`onDismissed` callback.
 */
export const AD_BREAK_STATUSES = [
  'viewed',
  'dismissed',
  'noAdPreloaded',
  'frequencyCapped',
  'timeout',
  'error',
  'notReady',
  'invalid',
  'ignored',
  'other',
] as const;

/** One terminal rewarded-ad status. */
export type AdBreakStatus = (typeof AD_BREAK_STATUSES)[number];

/** Why a placement failed: the script/API is unavailable, or the placement call threw. */
export type AdErrorReason = 'script' | 'api';

/** The callbacks a provider drives for exactly one placement (spec AC-9, AC-12). */
export interface AdRewardedHandlers {
  /** The ad is available; the caller renders its confirmation and invokes `showAd`. */
  onRewardAvailable(showAd: () => void): void;
  /** The ad was watched to completion — the single claim trigger. */
  onViewed(): void;
  /** The player dismissed the ad; no claim and no cooldown are consumed. */
  onDismissed(): void;
  /** Terminal status for cleanup/metrics; runs after `onViewed`/`onDismissed` when set. */
  onDone(status: AdBreakStatus): void;
  /** A script/API failure; always followed by a terminal `onDone`. */
  onError(reason: AdErrorReason): void;
}

/** The provider-neutral rewarded-ad seam the panel and `App` depend on. */
export interface AdProvider {
  /** Resolves `true` when a placement can be requested; idempotent per provider. */
  init(): Promise<boolean>;
  /** The last resolved readiness; never triggers loading. */
  isReady(): boolean;
  /** Starts one placement and drives exactly one handler sequence (spec AC-9). */
  showRewarded(handlers: AdRewardedHandlers): void;
}

/**
 * One placement's guarded callback surface, shared by every provider adapter.
 *
 * Adapters translate their SDK callbacks to these methods; the guards guarantee the
 * callback matrix even when an SDK fires a duplicate or late callback (for example
 * AdSense's `adBreakDone` after `adViewed`).
 */
export interface AdPlacement {
  /** Reports availability at most once; later calls are ignored. */
  reward(showAd: () => void): void;
  /** Completion: `onViewed()` then `onDone('viewed')`, at most once. */
  viewed(): void;
  /** Dismissal: `onDismissed()` then `onDone('dismissed')`, at most once. */
  dismissed(): void;
  /** Terminal status: viewed/dismissed route their callback first; all else only `onDone`. */
  done(status: AdBreakStatus): void;
  /** Failure: `onError(reason)` then `onDone(status)`; `status` is `error` or `notReady`. */
  fail(reason: AdErrorReason, status: 'error' | 'notReady'): void;
  /** `true` after the first terminal callback; later calls are ignored. */
  readonly settled: boolean;
}

/**
 * Creates the guarded callback surface for one placement.
 *
 * `onDone('viewed')`/`onDone('dismissed')` route through the matching callback so an
 * adapter that only observes the SDK's terminal status still produces the pinned order.
 */
export function createAdPlacement(handlers: AdRewardedHandlers): AdPlacement {
  let settled = false;
  let offered = false;

  const finish = (status: AdBreakStatus): void => {
    if (settled) return;
    settled = true;
    if (status === 'viewed') {
      handlers.onViewed();
    } else if (status === 'dismissed') {
      handlers.onDismissed();
    }
    handlers.onDone(status);
  };

  return {
    get settled(): boolean {
      return settled;
    },
    reward(showAd: () => void): void {
      if (settled || offered) return;
      offered = true;
      handlers.onRewardAvailable(showAd);
    },
    viewed(): void {
      finish('viewed');
    },
    dismissed(): void {
      finish('dismissed');
    },
    done(status: AdBreakStatus): void {
      finish(status);
    },
    fail(reason: AdErrorReason, status: 'error' | 'notReady'): void {
      if (settled) return;
      settled = true;
      handlers.onError(reason);
      handlers.onDone(status);
    },
  };
}
