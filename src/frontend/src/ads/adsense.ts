/**
 * Real AdSense H5 Games Ads adapter (T7; spec AC-10, AC-12).
 *
 * Owner-opt-in only: `App` constructs this adapter when `loadAdsConfig` resolves
 * `provider === 'adsense'`, which a production build can only do with
 * `VITE_AD_PROVIDER=adsense` and a valid `VITE_ADSENSE_CLIENT`.
 *
 * The adapter is deliberately thin and injectable:
 *
 * - **Lazy script:** the external AdSense script is inserted exactly once, only from
 *   `init()`, with `src` `…/adsbygoogle.js?client=<ca-pub-id>`. `data-adbreak-test="on"`
 *   is added only when `dev === true`; production never carries the test attribute. No
 *   npm dependency and no network I/O in tests (the loader and the `window` surface are
 *   injected).
 * - **One-time setup:** once the script loads, `adConfig({ sound: 'on',
 *   preloadAdBreaks: 'auto' })` runs a single time and `isReady()` becomes true.
 * - **Placement:** `showRewarded` calls `adBreak({ type: 'reward', name:
 *   'daily_free_lootbox', … })` and translates its callbacks to the shared
 *   `createAdPlacement` contract. `beforeReward` only hands the `showAdFn` to
 *   `onRewardAvailable`; the panel's confirmation action invokes it. `adViewed` fires the
 *   single claim trigger, `adDismissed` never claims, and `adBreakDone` is the terminal
 *   fallback/duplicate guard. `beforeAd`/`afterAd`/`adBreakDone` drive the optional
 *   `onInterruption` hook (the session's `setAdInterruption`).
 *
 * The adapter never reads the publisher ID from anywhere but its options and never
 * claims that Google verifies the reward.
 */

import {
  createAdPlacement,
  type AdBreakStatus,
  type AdProvider,
  type AdRewardedHandlers,
} from './provider';

/** The pinned external script URL (without the `client` query parameter). */
export const ADSENSE_SCRIPT_BASE_URL =
  'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

/** The pinned rewarded placement name (spec AC-10). */
export const ADSENSE_AD_BREAK_NAME = 'daily_free_lootbox';

/** `adConfig` options: sound on and automatic preloading, per spec AC-10. */
export interface AdSenseAdConfigOptions {
  sound: 'on' | 'off';
  preloadAdBreaks: 'on' | 'off' | 'auto';
}

/** The subset of AdSense's `placementInfo` this adapter reads. */
export interface AdSensePlacementInfo {
  breakStatus?: string;
  [key: string]: unknown;
}

/** The rewarded `adBreak` options this adapter builds (Ad Placement API shape). */
export interface AdSenseAdBreakOptions {
  type: 'reward';
  name: string;
  beforeAd: () => void;
  afterAd: () => void;
  beforeReward: (showAdFn: () => void) => void;
  adDismissed: () => void;
  adViewed: () => void;
  adBreakDone: (placementInfo: AdSensePlacementInfo) => void;
}

/** The global surface the external script installs on `window`. */
export interface AdSenseGlobal {
  adConfig?: (options: AdSenseAdConfigOptions) => void;
  adBreak?: (options: AdSenseAdBreakOptions) => void;
}

/** The description handed to the script loader. */
export interface AdSenseScriptOptions {
  /** The absolute script URL including the `client` query parameter. */
  src: string;
  /** `true` only in a dev build, which adds `data-adbreak-test="on"`. */
  testMode: boolean;
}

/** Injectable loader seam so tests never insert or load the real script. */
export type AdSenseScriptLoader = (options: AdSenseScriptOptions) => Promise<void>;

/** The adapter options: public publisher ID, build mode and injectable browser seams. */
export interface AdSenseAdProviderOptions {
  /** The validated public publisher ID (config.ts guarantees `ca-pub-<16 digits>`). */
  client: string;
  /** `true` for the Vite dev server/tests, which adds the AdSense test attribute. */
  dev: boolean;
  /** Test seam; defaults to {@link loadAdSenseScript}. */
  loadScript?: AdSenseScriptLoader;
  /** Test seam; defaults to `window`. */
  global?: AdSenseGlobal;
  /** The session's `setAdInterruption`, driven by `beforeAd`/`afterAd`/`adBreakDone`. */
  onInterruption?: (active: boolean) => void;
}

/** The exact script URL for a publisher ID. */
export function adsenseScriptUrl(client: string): string {
  return `${ADSENSE_SCRIPT_BASE_URL}?client=${client}`;
}

/**
 * Inserts the external AdSense script into `doc.head`.
 *
 * Resolves on `load`, rejects on `error`. Tests pass a jsdom document and dispatch the
 * event themselves; no request is made by the test environment.
 */
export function loadAdSenseScript(
  options: AdSenseScriptOptions,
  doc: Document = document,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const script = doc.createElement('script');
    script.src = options.src;
    script.async = true;
    if (options.testMode) {
      script.setAttribute('data-adbreak-test', 'on');
    }
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => reject(new Error('AdSense script failed to load')));
    doc.head.appendChild(script);
  });
}

/**
 * Maps an AdSense `breakStatus` to the closed frontend union.
 *
 * The status strings are the Ad Placement API's documented values; anything unknown or
 * missing maps to `other` rather than widening the union (spec AC-9).
 */
export function mapAdSenseBreakStatus(status: unknown): AdBreakStatus {
  switch (status) {
    case 'viewed':
    case 'dismissed':
    case 'noAdPreloaded':
    case 'frequencyCapped':
    case 'timeout':
    case 'error':
    case 'notReady':
    case 'invalid':
    case 'ignored':
    case 'other':
      return status;
    default:
      return 'other';
  }
}

/** The AdSense global when running in a browser; an empty surface in SSR/tests. */
function defaultAdSenseGlobal(): AdSenseGlobal {
  if (typeof window === 'undefined') return {};
  return window as unknown as AdSenseGlobal;
}

/**
 * AdSense rewarded-ad provider. One instance per app; `init()` is memoized so exactly one
 * script insertion and one `adConfig` call can happen.
 */
export class AdSenseAdProvider implements AdProvider {
  private readonly client: string;
  private readonly dev: boolean;
  private readonly loadScript: AdSenseScriptLoader;
  private readonly global: AdSenseGlobal;
  private readonly onInterruption: ((active: boolean) => void) | undefined;
  private initPromise: Promise<boolean> | null = null;
  private ready = false;
  private interrupted = false;
  private adBreakFn: ((options: AdSenseAdBreakOptions) => void) | null = null;

  constructor(options: AdSenseAdProviderOptions) {
    this.client = options.client;
    this.dev = options.dev;
    this.loadScript = options.loadScript ?? loadAdSenseScript;
    this.global = options.global ?? defaultAdSenseGlobal();
    this.onInterruption = options.onInterruption;
  }

  init(): Promise<boolean> {
    this.initPromise ??= this.initialize();
    return this.initPromise;
  }

  isReady(): boolean {
    return this.ready;
  }

  showRewarded(handlers: AdRewardedHandlers): void {
    const placement = createAdPlacement(handlers);
    const adBreak = this.adBreakFn;
    if (!this.ready || adBreak === null) {
      placement.fail('script', 'notReady');
      return;
    }

    const options: AdSenseAdBreakOptions = {
      type: 'reward',
      name: ADSENSE_AD_BREAK_NAME,
      beforeAd: () => {
        this.setInterruption(true);
      },
      afterAd: () => {
        this.setInterruption(false);
      },
      beforeReward: (showAdFn: () => void) => {
        placement.reward(showAdFn);
      },
      adDismissed: () => {
        placement.dismissed();
      },
      adViewed: () => {
        placement.viewed();
      },
      adBreakDone: (placementInfo: AdSensePlacementInfo) => {
        this.setInterruption(false);
        placement.done(mapAdSenseBreakStatus(placementInfo?.breakStatus));
      },
    };

    try {
      adBreak(options);
    } catch {
      this.setInterruption(false);
      placement.fail('api', 'error');
    }
  }

  /** Loads the script and configures AdSense once; any failure resolves `false`. */
  private async initialize(): Promise<boolean> {
    try {
      await this.loadScript({ src: adsenseScriptUrl(this.client), testMode: this.dev });
    } catch {
      return false;
    }

    const adConfig = this.global.adConfig;
    const adBreak = this.global.adBreak;
    if (typeof adConfig !== 'function' || typeof adBreak !== 'function') {
      return false;
    }

    try {
      adConfig({ sound: 'on', preloadAdBreaks: 'auto' });
    } catch {
      return false;
    }

    this.adBreakFn = adBreak;
    this.ready = true;
    return true;
  }

  private setInterruption(active: boolean): void {
    if (this.interrupted === active) return;
    this.interrupted = active;
    this.onInterruption?.(active);
  }
}

/** Creates the real adapter; used by `App` when the config explicitly opts in. */
export function createAdSenseAdProvider(
  options: AdSenseAdProviderOptions,
): AdSenseAdProvider {
  return new AdSenseAdProvider(options);
}
