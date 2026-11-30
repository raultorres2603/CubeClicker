import { describe, expect, it } from 'vitest';

import { createFakeAdProvider, type FakeAdMode } from './fake-provider';
import type { AdBreakStatus, AdRewardedHandlers } from './provider';

/**
 * Integration-style contract matrix (T7; spec AC-9) driven through the real
 * `FakeAdProvider`. It pins the exact ordered callback sequence for every documented
 * provider outcome, the single `onViewed` claim trigger and the once-per-placement
 * terminal guarantee; the panel/claim-flow tests rely on this same fake.
 */

interface Recorder {
  handlers: AdRewardedHandlers;
  events: string[];
  viewedCount: number;
  getShowAd(): (() => void) | null;
}

function createRecorder(): Recorder {
  const events: string[] = [];
  let viewedCount = 0;
  let showAd: (() => void) | null = null;
  const handlers: AdRewardedHandlers = {
    onRewardAvailable(showAdFn: () => void): void {
      events.push('onRewardAvailable');
      showAd = showAdFn;
    },
    onViewed(): void {
      viewedCount += 1;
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
  return {
    handlers,
    events,
    get viewedCount(): number {
      return viewedCount;
    },
    getShowAd: () => showAd,
  };
}

describe('rewarded callback matrix — init', () => {
  it('resolves init false with no placement callbacks in unavailable mode', async () => {
    const provider = createFakeAdProvider({ mode: 'unavailable' });
    const recorder = createRecorder();

    const initResult = await provider.init();

    expect(initResult).toBe(false);
    expect(provider.isReady()).toBe(false);
    expect(recorder.events).toEqual([]);
  });

  it('emits onError(script) then onDone(notReady) when showRewarded arrives before ready', () => {
    const provider = createFakeAdProvider({ mode: 'viewed' });
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);

    expect(recorder.events).toEqual(['onError:script', 'onDone:notReady']);
    expect(recorder.viewedCount).toBe(0);
    expect(recorder.getShowAd()).toBeNull();
  });
});

describe('rewarded callback matrix — terminal sequences', () => {
  it('pins every mode to its exact ordered sequence', async () => {
    const cases: ReadonlyArray<{ mode: FakeAdMode; expected: string[]; views: number }> = [
      {
        mode: 'viewed',
        expected: ['onRewardAvailable', 'onViewed', 'onDone:viewed'],
        views: 1,
      },
      {
        mode: 'dismissed',
        expected: ['onRewardAvailable', 'onDismissed', 'onDone:dismissed'],
        views: 0,
      },
      { mode: 'no_fill', expected: ['onDone:noAdPreloaded'], views: 0 },
      { mode: 'frequency_capped', expected: ['onDone:frequencyCapped'], views: 0 },
      { mode: 'timeout', expected: ['onDone:timeout'], views: 0 },
      { mode: 'error', expected: ['onError:api', 'onDone:error'], views: 0 },
      { mode: 'not_ready', expected: ['onError:script', 'onDone:notReady'], views: 0 },
      { mode: 'invalid', expected: ['onDone:invalid'], views: 0 },
      { mode: 'ignored', expected: ['onDone:ignored'], views: 0 },
      { mode: 'other', expected: ['onDone:other'], views: 0 },
    ];

    const results = [];
    for (const testCase of cases) {
      const provider = createFakeAdProvider({ mode: testCase.mode });
      await provider.init();
      const recorder = createRecorder();
      provider.showRewarded(recorder.handlers);
      recorder.getShowAd()?.();
      results.push({ events: recorder.events, views: recorder.viewedCount });
    }

    expect(results).toEqual(
      cases.map((testCase) => ({ events: testCase.expected, views: testCase.views })),
    );
  });

  it('triggers the claim (onViewed) only for a completed view', async () => {
    const modes: ReadonlyArray<FakeAdMode> = [
      'viewed',
      'dismissed',
      'no_fill',
      'frequency_capped',
      'timeout',
      'error',
      'not_ready',
      'invalid',
      'ignored',
      'other',
    ];
    const viewedCounts = [];
    for (const mode of modes) {
      const provider = createFakeAdProvider({ mode });
      await provider.init();
      const recorder = createRecorder();
      provider.showRewarded(recorder.handlers);
      recorder.getShowAd()?.();
      viewedCounts.push(recorder.viewedCount);
    }

    expect(viewedCounts).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('runs each terminal callback once when showAd is invoked twice', async () => {
    const provider = createFakeAdProvider({ mode: 'viewed' });
    await provider.init();
    const recorder = createRecorder();

    provider.showRewarded(recorder.handlers);
    recorder.getShowAd()?.();
    recorder.getShowAd()?.();

    expect(recorder.events).toEqual(['onRewardAvailable', 'onViewed', 'onDone:viewed']);
    expect(recorder.viewedCount).toBe(1);
  });

  it('gives each placement its own callback sequence', async () => {
    const provider = createFakeAdProvider({ mode: 'viewed' });
    await provider.init();
    const first = createRecorder();
    const second = createRecorder();

    provider.showRewarded(first.handlers);
    first.getShowAd()?.();
    provider.showRewarded(second.handlers);
    second.getShowAd()?.();

    expect(first.events).toEqual(['onRewardAvailable', 'onViewed', 'onDone:viewed']);
    expect(second.events).toEqual(['onRewardAvailable', 'onViewed', 'onDone:viewed']);
  });
});
