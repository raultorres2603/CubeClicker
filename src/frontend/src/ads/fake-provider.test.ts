import { describe, expect, it } from 'vitest';

import {
  FAKE_AD_MODES,
  FakeAdProvider,
  createFakeAdProvider,
  type FakeAdMode,
} from './fake-provider';
import type { AdBreakStatus, AdRewardedHandlers } from './provider';

/**
 * Unit tier for the deterministic fake provider (T7; spec AC-9, AC-28): the mode-to-status
 * map, readiness, pre-ready failure pair and the optional interruption hook. The fake is
 * the only provider used by panel/claim-flow tests and it never touches the network.
 */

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

describe('FAKE_AD_MODES', () => {
  it('pins every configurable mode', () => {
    expect(FAKE_AD_MODES).toEqual([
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
    ]);
  });
});

describe('createFakeAdProvider', () => {
  it('returns a FakeAdProvider with the viewed default', async () => {
    const provider = createFakeAdProvider();

    expect(provider).toBeInstanceOf(FakeAdProvider);
    expect(provider.isReady()).toBe(false);
    await expect(provider.init()).resolves.toBe(true);
    expect(provider.isReady()).toBe(true);
  });

  it('maps every mode to its pinned init result and callback sequence', async () => {
    const modes: ReadonlyArray<FakeAdMode> = [...FAKE_AD_MODES];
    const results = await Promise.all(
      modes.map(async (mode) => {
        const provider = createFakeAdProvider({ mode });
        const initResult = await provider.init();
        const recorder = createRecorder();
        if (mode !== 'unavailable') {
          provider.showRewarded(recorder.handlers);
          recorder.getShowAd()?.();
        }
        return { initResult, ready: provider.isReady(), events: recorder.events };
      }),
    );

    expect(results).toEqual([
      { initResult: true, ready: true, events: ['onRewardAvailable', 'onViewed', 'onDone:viewed'] },
      {
        initResult: true,
        ready: true,
        events: ['onRewardAvailable', 'onDismissed', 'onDone:dismissed'],
      },
      { initResult: true, ready: true, events: ['onDone:noAdPreloaded'] },
      { initResult: true, ready: true, events: ['onDone:frequencyCapped'] },
      { initResult: true, ready: true, events: ['onDone:timeout'] },
      { initResult: true, ready: true, events: ['onError:api', 'onDone:error'] },
      { initResult: false, ready: false, events: [] },
      { initResult: true, ready: true, events: ['onError:script', 'onDone:notReady'] },
      { initResult: true, ready: true, events: ['onDone:invalid'] },
      { initResult: true, ready: true, events: ['onDone:ignored'] },
      { initResult: true, ready: true, events: ['onDone:other'] },
    ]);
  });

  it('resolves true again when init is called twice', async () => {
    const provider = createFakeAdProvider({ mode: 'viewed' });

    await expect(provider.init()).resolves.toBe(true);
    await expect(provider.init()).resolves.toBe(true);
  });

  it('fails a placement requested before init', () => {
    const provider = createFakeAdProvider({ mode: 'viewed' });
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);

    expect(recorder.events).toEqual(['onError:script', 'onDone:notReady']);
    expect(recorder.getShowAd()).toBeNull();
  });

  it('applies the pre-ready failure pair if a caller ignores an unavailable init', async () => {
    const provider = createFakeAdProvider({ mode: 'unavailable' });
    const recorder = createRecorder();

    await expect(provider.init()).resolves.toBe(false);
    provider.showRewarded(recorder.handlers);

    expect(recorder.events).toEqual(['onError:script', 'onDone:notReady']);
    expect(provider.isReady()).toBe(false);
  });

  it('ignores a second showAd invocation for the same placement', async () => {
    const provider = createFakeAdProvider({ mode: 'viewed' });
    const recorder = createRecorder();
    await provider.init();
    provider.showRewarded(recorder.handlers);

    recorder.getShowAd()?.();
    recorder.getShowAd()?.();

    expect(recorder.events).toEqual(['onRewardAvailable', 'onViewed', 'onDone:viewed']);
  });
});

describe('FakeAdProvider — interruption hook', () => {
  it('freezes only while a viewed ad plays', async () => {
    const interruptions: boolean[] = [];
    const provider = createFakeAdProvider({
      mode: 'viewed',
      onInterruption: (active) => interruptions.push(active),
    });
    const recorder = createRecorder();
    await provider.init();

    provider.showRewarded(recorder.handlers);
    expect(interruptions).toEqual([]);
    recorder.getShowAd()?.();

    expect(interruptions).toEqual([true, false]);
  });

  it('freezes only while a dismissed ad plays', async () => {
    const interruptions: boolean[] = [];
    const provider = createFakeAdProvider({
      mode: 'dismissed',
      onInterruption: (active) => interruptions.push(active),
    });
    const recorder = createRecorder();
    await provider.init();

    provider.showRewarded(recorder.handlers);
    recorder.getShowAd()?.();

    expect(interruptions).toEqual([true, false]);
  });

  it('never freezes for a no-fill, error or terminal-only mode', async () => {
    const interruptions: boolean[] = [];
    const modes: ReadonlyArray<FakeAdMode> = ['no_fill', 'error', 'timeout', 'not_ready'];
    for (const mode of modes) {
      const provider = createFakeAdProvider({
        mode,
        onInterruption: (active) => interruptions.push(active),
      });
      await provider.init();
      provider.showRewarded(createRecorder().handlers);
    }

    expect(interruptions).toEqual([]);
  });
});
