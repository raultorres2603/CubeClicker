/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';

import {
  ADSENSE_AD_BREAK_NAME,
  ADSENSE_SCRIPT_BASE_URL,
  AdSenseAdProvider,
  adsenseScriptUrl,
  createAdSenseAdProvider,
  loadAdSenseScript,
  mapAdSenseBreakStatus,
  type AdSenseAdBreakOptions,
  type AdSenseAdConfigOptions,
  type AdSenseGlobal,
  type AdSenseScriptLoader,
  type AdSenseScriptOptions,
} from './adsense';
import type { AdBreakStatus, AdRewardedHandlers } from './provider';

/**
 * Unit/integration tier for the real AdSense adapter (T7; spec AC-10, AC-12): lazy script
 * insertion, the dev-only test attribute, one-time `adConfig`, the `adBreak` shape,
 * `showAdFn` confirmation ownership, callback translation and script-failure handling.
 * Every test injects the loader and/or the `window` surface, so no network request is
 * made and the real third-party script is never loaded.
 */

const CLIENT = 'ca-pub-1234567890123456';
const SCRIPT_SRC = `${ADSENSE_SCRIPT_BASE_URL}?client=${CLIENT}`;

afterEach(() => {
  document.head.innerHTML = '';
  delete (window as unknown as { adConfig?: unknown }).adConfig;
  delete (window as unknown as { adBreak?: unknown }).adBreak;
});

interface GlobalRecorder {
  global: AdSenseGlobal;
  adConfigCalls: AdSenseAdConfigOptions[];
  adBreakCalls: AdSenseAdBreakOptions[];
}

function createGlobal(): GlobalRecorder {
  const adConfigCalls: AdSenseAdConfigOptions[] = [];
  const adBreakCalls: AdSenseAdBreakOptions[] = [];
  return {
    adConfigCalls,
    adBreakCalls,
    global: {
      adConfig: (options) => {
        adConfigCalls.push(options);
      },
      adBreak: (options) => {
        adBreakCalls.push(options);
      },
    },
  };
}

interface LoaderRecorder {
  loadScript: AdSenseScriptLoader;
  calls: AdSenseScriptOptions[];
}

function createLoader(result: 'resolve' | 'reject' = 'resolve'): LoaderRecorder {
  const calls: AdSenseScriptOptions[] = [];
  return {
    calls,
    loadScript: (options) => {
      calls.push(options);
      return result === 'resolve'
        ? Promise.resolve()
        : Promise.reject(new Error('blocked by ad blocker'));
    },
  };
}

interface Recorder {
  handlers: AdRewardedHandlers;
  events: string[];
  getShowAd(): (() => void) | null;
}

function createRecorder(): Recorder {
  const events: string[] = [];
  let showAd: (() => void) | null = null;
  const handlers: AdRewardedHandlers = {
    onRewardAvailable(showAdFn: () => void): void {
      events.push('onRewardAvailable');
      showAd = showAdFn;
    },
    onViewed(): void {
      events.push('onViewed');
    },
    onDismissed(): void {
      events.push('onDismissed');
    },
    onDone(status: AdBreakStatus): void {
      events.push(`onDone:${status}`);
    },
    onError(reason): void {
      events.push(`onError:${reason}`);
    },
  };
  return { handlers, events, getShowAd: () => showAd };
}

async function createReadyProvider(
  globalRecorder: GlobalRecorder,
  interruptions: boolean[] = [],
): Promise<AdSenseAdProvider> {
  const loader = createLoader();
  const provider = createAdSenseAdProvider({
    client: CLIENT,
    dev: true,
    loadScript: loader.loadScript,
    global: globalRecorder.global,
    onInterruption: (active) => interruptions.push(active),
  });
  await expect(provider.init()).resolves.toBe(true);
  return provider;
}

describe('adsenseScriptUrl', () => {
  it('appends the publisher ID to the pinned AdSense URL', () => {
    expect(adsenseScriptUrl(CLIENT)).toBe(SCRIPT_SRC);
  });
});

describe('AdSenseAdProvider — init and lazy script', () => {
  it('does nothing before init', () => {
    const loader = createLoader();
    const globalRecorder = createGlobal();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: globalRecorder.global,
    });

    expect(loader.calls).toEqual([]);
    expect(globalRecorder.adConfigCalls).toEqual([]);
    expect(provider.isReady()).toBe(false);
  });

  it('inserts exactly one script with the publisher ID and the dev test attribute', async () => {
    const loader = createLoader();
    const globalRecorder = createGlobal();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: globalRecorder.global,
    });

    await expect(provider.init()).resolves.toBe(true);

    expect(loader.calls).toEqual([{ src: SCRIPT_SRC, testMode: true }]);
    expect(provider.isReady()).toBe(true);
  });

  it('omits the test attribute in a production build', async () => {
    const loader = createLoader();
    const globalRecorder = createGlobal();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: false,
      loadScript: loader.loadScript,
      global: globalRecorder.global,
    });

    await expect(provider.init()).resolves.toBe(true);

    expect(loader.calls).toEqual([{ src: SCRIPT_SRC, testMode: false }]);
  });

  it('calls adConfig once with sound on and automatic preloading', async () => {
    const globalRecorder = createGlobal();
    await createReadyProvider(globalRecorder);

    expect(globalRecorder.adConfigCalls).toEqual([{ sound: 'on', preloadAdBreaks: 'auto' }]);
  });

  it('reuses one init promise, loading the script and configuring AdSense once', async () => {
    const loader = createLoader();
    const globalRecorder = createGlobal();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: globalRecorder.global,
    });

    await expect(provider.init()).resolves.toBe(true);
    await expect(provider.init()).resolves.toBe(true);

    expect(loader.calls).toHaveLength(1);
    expect(globalRecorder.adConfigCalls).toHaveLength(1);
  });

  it('resolves false when the script fails to load and stays not ready', async () => {
    const loader = createLoader('reject');
    const globalRecorder = createGlobal();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: globalRecorder.global,
    });

    await expect(provider.init()).resolves.toBe(false);

    expect(provider.isReady()).toBe(false);
    expect(globalRecorder.adConfigCalls).toEqual([]);
  });

  it('resolves false when the script loads but adConfig is missing', async () => {
    const loader = createLoader();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: { adBreak: () => {} },
    });

    await expect(provider.init()).resolves.toBe(false);
    expect(provider.isReady()).toBe(false);
  });

  it('resolves false when the script loads but adBreak is missing', async () => {
    const loader = createLoader();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: { adConfig: () => {} },
    });

    await expect(provider.init()).resolves.toBe(false);
    expect(provider.isReady()).toBe(false);
  });

  it('resolves false when adConfig throws and never becomes ready', async () => {
    const loader = createLoader();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: {
        adConfig: () => {
          throw new Error('adConfig failed');
        },
        adBreak: () => {},
      },
    });

    await expect(provider.init()).resolves.toBe(false);
    expect(provider.isReady()).toBe(false);
  });
});

describe('AdSenseAdProvider — placements', () => {
  it('fails a placement requested before init without calling adBreak', () => {
    const globalRecorder = createGlobal();
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: createLoader().loadScript,
      global: globalRecorder.global,
    });
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);

    expect(recorder.events).toEqual(['onError:script', 'onDone:notReady']);
    expect(globalRecorder.adBreakCalls).toEqual([]);
    expect(recorder.getShowAd()).toBeNull();
  });

  it('fails a placement after a failed init', async () => {
    const loader = createLoader('reject');
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: loader.loadScript,
      global: createGlobal().global,
    });
    await provider.init();
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);

    expect(recorder.events).toEqual(['onError:script', 'onDone:notReady']);
  });

  it('calls adBreak with the pinned reward placement shape', async () => {
    const globalRecorder = createGlobal();
    const provider = await createReadyProvider(globalRecorder);

    provider.showRewarded(createRecorder().handlers);

    expect(globalRecorder.adBreakCalls).toHaveLength(1);
    const options = globalRecorder.adBreakCalls[0];
    expect(options.type).toBe('reward');
    expect(options.name).toBe(ADSENSE_AD_BREAK_NAME);
    expect(options.name).toBe('daily_free_lootbox');
  });

  it('offers showAdFn only after beforeReward and never invokes it itself', async () => {
    const globalRecorder = createGlobal();
    const provider = await createReadyProvider(globalRecorder);
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);
    expect(recorder.events).toEqual([]);

    let showAdCalls = 0;
    const showAd = (): void => {
      showAdCalls += 1;
    };
    globalRecorder.adBreakCalls[0].beforeReward(showAd);

    expect(recorder.events).toEqual(['onRewardAvailable']);
    expect(recorder.getShowAd()).toBe(showAd);
    expect(showAdCalls).toBe(0);

    recorder.getShowAd()?.();

    expect(showAdCalls).toBe(1);
  });

  it('translates a completed view to onViewed then done(viewed) exactly once', async () => {
    const globalRecorder = createGlobal();
    const interruptions: boolean[] = [];
    const provider = await createReadyProvider(globalRecorder, interruptions);
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);
    const options = globalRecorder.adBreakCalls[0];
    options.beforeAd();
    options.beforeReward(() => {});
    options.adViewed();
    options.afterAd();
    options.adBreakDone({ breakStatus: 'viewed' });

    expect(recorder.events).toEqual(['onRewardAvailable', 'onViewed', 'onDone:viewed']);
    expect(interruptions).toEqual([true, false]);
  });

  it('translates a dismissal to onDismissed then done(dismissed) without a claim', async () => {
    const globalRecorder = createGlobal();
    const interruptions: boolean[] = [];
    const provider = await createReadyProvider(globalRecorder, interruptions);
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);
    const options = globalRecorder.adBreakCalls[0];
    options.beforeAd();
    options.beforeReward(() => {});
    options.adDismissed();
    options.adBreakDone({ breakStatus: 'dismissed' });

    expect(recorder.events).toEqual(['onRewardAvailable', 'onDismissed', 'onDone:dismissed']);
    expect(interruptions).toEqual([true, false]);
  });

  it('maps adBreakDone terminal statuses to done(status) only', async () => {
    const statuses = [
      'noAdPreloaded',
      'frequencyCapped',
      'timeout',
      'error',
      'notReady',
      'invalid',
      'ignored',
      'other',
    ] as const;
    const results = [];
    for (const status of statuses) {
      const globalRecorder = createGlobal();
      const provider = await createReadyProvider(globalRecorder);
      const recorder = createRecorder();
      provider.showRewarded(recorder.handlers);
      globalRecorder.adBreakCalls[0].adBreakDone({ breakStatus: status });
      results.push(recorder.events);
    }

    expect(results).toEqual([
      ['onDone:noAdPreloaded'],
      ['onDone:frequencyCapped'],
      ['onDone:timeout'],
      ['onDone:error'],
      ['onDone:notReady'],
      ['onDone:invalid'],
      ['onDone:ignored'],
      ['onDone:other'],
    ]);
  });

  it('fires onError(api) then done(error) when adBreak throws', async () => {
    const recorder = createRecorder();
    const interruptions: boolean[] = [];
    const provider = createAdSenseAdProvider({
      client: CLIENT,
      dev: true,
      loadScript: createLoader().loadScript,
      global: {
        adConfig: () => {},
        adBreak: () => {
          throw new Error('adBreak failed');
        },
      },
      onInterruption: (active) => interruptions.push(active),
    });
    await provider.init();

    provider.showRewarded(recorder.handlers);

    expect(recorder.events).toEqual(['onError:api', 'onDone:error']);
    expect(interruptions).toEqual([]);
  });

  it('releases the interruption once when adBreakDone follows afterAd', async () => {
    const globalRecorder = createGlobal();
    const interruptions: boolean[] = [];
    const provider = await createReadyProvider(globalRecorder, interruptions);
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);
    const options = globalRecorder.adBreakCalls[0];
    options.beforeAd();
    options.afterAd();
    options.adBreakDone({ breakStatus: 'other' });

    expect(interruptions).toEqual([true, false]);
    expect(recorder.events).toEqual(['onDone:other']);
  });
});

describe('mapAdSenseBreakStatus', () => {
  it('maps every documented break status', () => {
    const statuses: ReadonlyArray<[unknown, AdBreakStatus]> = [
      ['viewed', 'viewed'],
      ['dismissed', 'dismissed'],
      ['noAdPreloaded', 'noAdPreloaded'],
      ['frequencyCapped', 'frequencyCapped'],
      ['timeout', 'timeout'],
      ['error', 'error'],
      ['notReady', 'notReady'],
      ['invalid', 'invalid'],
      ['ignored', 'ignored'],
      ['other', 'other'],
    ];

    expect(statuses.map(([input]) => mapAdSenseBreakStatus(input))).toEqual(
      statuses.map(([, expected]) => expected),
    );
  });

  it('maps unknown, missing and non-string statuses to other', () => {
    const results = [
      mapAdSenseBreakStatus('somethingNew'),
      mapAdSenseBreakStatus(undefined),
      mapAdSenseBreakStatus(null),
      mapAdSenseBreakStatus(7),
    ];

    expect(results).toEqual(['other', 'other', 'other', 'other']);
  });
});

describe('loadAdSenseScript', () => {
  it('inserts one async script with the exact URL and dev test attribute', async () => {
    const promise = loadAdSenseScript({ src: SCRIPT_SRC, testMode: true }, document);
    const scripts = document.head.querySelectorAll('script');

    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe(SCRIPT_SRC);
    expect(scripts[0].async).toBe(true);
    expect(scripts[0].getAttribute('data-adbreak-test')).toBe('on');

    scripts[0].dispatchEvent(new Event('load'));
    await expect(promise).resolves.toBeUndefined();
  });

  it('omits the test attribute in production', () => {
    loadAdSenseScript({ src: SCRIPT_SRC, testMode: false }, document);
    const scripts = document.head.querySelectorAll('script');

    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute('data-adbreak-test')).toBeNull();
  });

  it('rejects with the pinned message on a script error', async () => {
    const promise = loadAdSenseScript({ src: SCRIPT_SRC, testMode: true }, document);
    const rejection = expect(promise).rejects.toThrow('AdSense script failed to load');
    const scripts = document.head.querySelectorAll('script');

    scripts[0].dispatchEvent(new Event('error'));
    await rejection;
  });

  it('drives the real loader through the provider against the jsdom head', async () => {
    const adConfigCalls: AdSenseAdConfigOptions[] = [];
    (window as unknown as AdSenseGlobal).adConfig = (options) => {
      adConfigCalls.push(options);
    };
    (window as unknown as AdSenseGlobal).adBreak = () => {};
    const provider = createAdSenseAdProvider({ client: CLIENT, dev: true });

    const initPromise = provider.init();
    const scripts = document.head.querySelectorAll('script');
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe(SCRIPT_SRC);
    scripts[0].dispatchEvent(new Event('load'));

    await expect(initPromise).resolves.toBe(true);
    expect(adConfigCalls).toEqual([{ sound: 'on', preloadAdBreaks: 'auto' }]);
    expect(provider.isReady()).toBe(true);
  });
});
