/**
 * Deterministic fake rewarded-ad provider (T7; spec AC-9, AC-28).
 *
 * `FakeAdProvider` is the development/test default: it performs no network I/O, never
 * inserts a script and resolves immediately. Tests inject a mode to exercise every branch
 * of the callback matrix, and the panel/claim-flow tests use it exclusively.
 *
 * Mode mapping (spec AC-9):
 *
 * | mode             | behaviour                                            |
 * | ---------------- | ---------------------------------------------------- |
 * | `viewed`         | reward available; `showAd` → viewed/done(viewed)     |
 * | `dismissed`      | reward available; `showAd` → dismissed/done(dismissed)|
 * | `no_fill`        | done(noAdPreloaded)                                  |
 * | `frequency_capped`| done(frequencyCapped)                               |
 * | `timeout`        | done(timeout)                                        |
 * | `error`          | error(api)/done(error)                               |
 * | `unavailable`    | `init` resolves false, never ready                   |
 * | `not_ready`      | error(script)/done(notReady)                         |
 * | `invalid`        | done(invalid)                                        |
 * | `ignored`        | done(ignored)                                        |
 * | `other`          | done(other)                                          |
 *
 * The optional `onInterruption` hook mirrors the real adapter's `beforeAd`/`afterAd`
 * session freeze, but only while the fake ad actually plays, so no-fill/error modes never
 * pause the game.
 */

import {
  createAdPlacement,
  type AdPlacement,
  type AdProvider,
  type AdRewardedHandlers,
} from './provider';

/** Every configurable fake behaviour. */
export const FAKE_AD_MODES = [
  'viewed',
  'dismissed',
  'no_fill',
  'frequency_capped',
  'timeout',
  'error',
  'unavailable',
  'not_ready',
  'invalid',
  'ignored',
  'other',
] as const;

/** One configurable fake behaviour. */
export type FakeAdMode = (typeof FAKE_AD_MODES)[number];

/** The script-less provider's options; `viewed` is the manual-UI dev default. */
export interface FakeAdProviderOptions {
  /** Defaults to `viewed` (spec plan § 6: the development default). */
  mode?: FakeAdMode;
  /** Mirrors `session.setAdInterruption`: called only while the fake ad plays. */
  onInterruption?: (active: boolean) => void;
}

/**
 * Fake rewarded-ad provider. Deterministic, synchronous, network-free; implements the
 * same `AdProvider` contract as the real adapter.
 */
export class FakeAdProvider implements AdProvider {
  private readonly mode: FakeAdMode;
  private readonly onInterruption: ((active: boolean) => void) | undefined;
  private ready = false;
  private interrupted = false;

  constructor(options: FakeAdProviderOptions = {}) {
    this.mode = options.mode ?? 'viewed';
    this.onInterruption = options.onInterruption;
  }

  init(): Promise<boolean> {
    if (this.mode === 'unavailable') {
      this.ready = false;
      return Promise.resolve(false);
    }
    this.ready = true;
    return Promise.resolve(true);
  }

  isReady(): boolean {
    return this.ready;
  }

  showRewarded(handlers: AdRewardedHandlers): void {
    const placement = createAdPlacement(handlers);
    const mode = this.mode;
    if (!this.ready || mode === 'unavailable') {
      placement.fail('script', 'notReady');
      return;
    }
    switch (mode) {
      case 'viewed':
        placement.reward(() => this.play(placement, 'viewed'));
        return;
      case 'dismissed':
        placement.reward(() => this.play(placement, 'dismissed'));
        return;
      case 'error':
        placement.fail('api', 'error');
        return;
      case 'not_ready':
        placement.fail('script', 'notReady');
        return;
      case 'no_fill':
        placement.done('noAdPreloaded');
        return;
      case 'frequency_capped':
        placement.done('frequencyCapped');
        return;
      case 'timeout':
        placement.done('timeout');
        return;
      case 'invalid':
        placement.done('invalid');
        return;
      case 'ignored':
        placement.done('ignored');
        return;
      case 'other':
        placement.done('other');
        return;
    }
  }

  /** Plays the fake ad: the session freeze is active only for the duration of the ad. */
  private play(placement: AdPlacement, status: 'viewed' | 'dismissed'): void {
    // A consumer that invokes `showAd` twice gets one placement, not a second callback run.
    if (placement.settled) return;
    this.setInterruption(true);
    try {
      if (status === 'viewed') {
        placement.viewed();
      } else {
        placement.dismissed();
      }
    } finally {
      this.setInterruption(false);
    }
  }

  private setInterruption(active: boolean): void {
    if (this.interrupted === active) return;
    this.interrupted = active;
    this.onInterruption?.(active);
  }
}

/** Creates a {@link FakeAdProvider}; the development/test factory used by `App`/tests. */
export function createFakeAdProvider(options: FakeAdProviderOptions = {}): FakeAdProvider {
  return new FakeAdProvider(options);
}
