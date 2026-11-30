import { describe, expect, it } from 'vitest';

import {
  AD_BREAK_STATUSES,
  createAdPlacement,
  type AdBreakStatus,
  type AdRewardedHandlers,
} from './provider';

/**
 * Unit tier for the provider seam contract (T7; spec AC-9, AC-12): the closed status
 * union, reward-offer single delivery, `onViewed` as the only completion callback,
 * callback order and the exactly-once terminal guarantee shared by every adapter.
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

describe('AD_BREAK_STATUSES', () => {
  it('pins the closed union in the documented order', () => {
    expect(AD_BREAK_STATUSES).toEqual([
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
    ]);
  });
});

describe('createAdPlacement — reward availability', () => {
  it('offers the reward once per placement', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);
    const showAd = (): void => {};

    placement.reward(showAd);
    placement.reward(showAd);

    expect(recorder.events).toEqual(['onRewardAvailable']);
    expect(recorder.getShowAd()).toBe(showAd);
    expect(placement.settled).toBe(false);
  });

  it('ignores a reward offer after the placement settled', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.done('noAdPreloaded');
    placement.reward(() => {});

    expect(recorder.events).toEqual(['onDone:noAdPreloaded']);
  });
});

describe('createAdPlacement — completion and dismissal', () => {
  it('fires onViewed before onDone(viewed)', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.reward(() => {});
    placement.viewed();

    expect(recorder.events).toEqual(['onRewardAvailable', 'onViewed', 'onDone:viewed']);
    expect(placement.settled).toBe(true);
  });

  it('routes done(viewed) through onViewed before onDone', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.done('viewed');

    expect(recorder.events).toEqual(['onViewed', 'onDone:viewed']);
  });

  it('fires onDismissed before onDone(dismissed)', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.reward(() => {});
    placement.dismissed();

    expect(recorder.events).toEqual(['onRewardAvailable', 'onDismissed', 'onDone:dismissed']);
    expect(placement.settled).toBe(true);
  });

  it('routes done(dismissed) through onDismissed before onDone', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.done('dismissed');

    expect(recorder.events).toEqual(['onDismissed', 'onDone:dismissed']);
  });

  it('fires only onDone for every non-viewed/non-dismissed terminal status', () => {
    const statuses: ReadonlyArray<AdBreakStatus> = [
      'noAdPreloaded',
      'frequencyCapped',
      'timeout',
      'error',
      'notReady',
      'invalid',
      'ignored',
      'other',
    ];
    const results = statuses.map((status) => {
      const recorder = createRecorder();
      createAdPlacement(recorder.handlers).done(status);
      return recorder.events;
    });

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
});

describe('createAdPlacement — terminal callbacks run once', () => {
  it('ignores every callback after a viewed completion', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.viewed();
    placement.viewed();
    placement.dismissed();
    placement.done('timeout');
    placement.fail('api', 'error');
    placement.reward(() => {});

    expect(recorder.events).toEqual(['onViewed', 'onDone:viewed']);
  });

  it('ignores every callback after a dismissal', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.dismissed();
    placement.viewed();
    placement.done('viewed');

    expect(recorder.events).toEqual(['onDismissed', 'onDone:dismissed']);
  });

  it('ignores every callback after a terminal done status', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.done('frequencyCapped');
    placement.done('viewed');
    placement.fail('script', 'notReady');

    expect(recorder.events).toEqual(['onDone:frequencyCapped']);
  });

  it('fires onError before onDone and only once', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.fail('script', 'notReady');
    placement.fail('api', 'error');
    placement.done('other');

    expect(recorder.events).toEqual(['onError:script', 'onDone:notReady']);
    expect(placement.settled).toBe(true);
  });

  it('fires the API failure pair for a thrown placement call', () => {
    const recorder = createRecorder();
    const placement = createAdPlacement(recorder.handlers);

    placement.fail('api', 'error');

    expect(recorder.events).toEqual(['onError:api', 'onDone:error']);
  });
});
