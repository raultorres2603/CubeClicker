/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createFakeConsentGate,
  createTcfConsentGate,
  evaluateTcfConsent,
  type TcfApi,
  type TcfCallback,
  type TcfCommand,
  type TcfData,
  type TcfPingData,
} from './consent';

/**
 * Unit/integration tier for the TCF v2 consent gate (T7; spec AC-11): absent CMP,
 * denied/accepted TC data, `gdprApplies === false`, purpose requirements, consent-change
 * events, timeout and API errors. Every test injects a fake `__tcfapi`; no CMP or ad
 * script is loaded.
 */

const TC_STRING = 'CPaBcDeFgHiJkLmNoPqRsTuVwXyZ0.1';

const ACCEPTED: TcfData = {
  gdprApplies: true,
  tcString: TC_STRING,
  purpose: { consents: { '1': true, '2': true, '3': false, '4': false } },
};

const ACCEPTED_PERSONALIZED: TcfData = {
  gdprApplies: true,
  tcString: TC_STRING,
  purpose: { consents: { '1': true, '2': true, '3': true, '4': true } },
};

const DENIED: TcfData = {
  gdprApplies: true,
  tcString: TC_STRING,
  purpose: { consents: { '1': true, '2': false } },
};

/** Controllable fake `window.__tcfapi`; records every call in order. */
class FakeTcfApi {
  readonly calls: Array<{ command: TcfCommand; version: 2; parameter?: unknown }> = [];
  pingData: TcfPingData | null = { gdprApplies: true };
  tcData: TcfData | null = ACCEPTED;
  pingBehavior: 'respond' | 'throw' | 'ignore' = 'respond';
  tcBehavior: 'respond' | 'throw' | 'ignore' = 'respond';
  pingSuccess = true;
  tcSuccess = true;
  addEventListenerBehavior: 'store' | 'throw' = 'store';
  listener: TcfCallback | null = null;

  readonly api: TcfApi = (command, version, callback, parameter) => {
    this.calls.push(parameter === undefined ? { command, version } : { command, version, parameter });
    if (command === 'ping') {
      if (this.pingBehavior === 'throw') throw new Error('ping failed');
      if (this.pingBehavior === 'respond') callback(this.pingData, this.pingSuccess);
      return;
    }
    if (command === 'getTCData') {
      if (this.tcBehavior === 'throw') throw new Error('getTCData failed');
      if (this.tcBehavior === 'respond') callback(this.tcData, this.tcSuccess);
      return;
    }
    if (command === 'addEventListener') {
      if (this.addEventListenerBehavior === 'throw') throw new Error('no change events');
      this.listener = callback;
    }
  };

  commandNames(): TcfCommand[] {
    return this.calls.map((call) => call.command);
  }

  count(command: TcfCommand): number {
    return this.commandNames().filter((name) => name === command).length;
  }

  emit(data: TcfData): void {
    this.listener?.(data, true);
  }
}

beforeEach(() => {
  delete (window as unknown as { __tcfapi?: unknown }).__tcfapi;
});

afterEach(() => {
  delete (window as unknown as { __tcfapi?: unknown }).__tcfapi;
  vi.useRealTimers();
});

describe('evaluateTcfConsent', () => {
  it('denies missing TC data', () => {
    expect([evaluateTcfConsent(null), evaluateTcfConsent(undefined)]).toEqual([false, false]);
  });

  it('allows when the CMP reports gdprApplies false, even without a TC string', () => {
    expect(evaluateTcfConsent({ gdprApplies: false })).toBe(true);
  });

  it('requires a non-empty TC string', () => {
    const results = [
      evaluateTcfConsent({ gdprApplies: true, purpose: { consents: { '1': true, '2': true } } }),
      evaluateTcfConsent({ gdprApplies: true, tcString: '', purpose: { consents: { '1': true, '2': true } } }),
      evaluateTcfConsent({ gdprApplies: true, tcString: '   ', purpose: { consents: { '1': true, '2': true } } }),
    ];

    expect(results).toEqual([false, false, false]);
  });

  it('allows when purposes 1 and 2 are both consented', () => {
    expect(evaluateTcfConsent(ACCEPTED)).toBe(true);
  });

  it('denies when either required purpose is missing', () => {
    const results = [
      evaluateTcfConsent({ gdprApplies: true, tcString: TC_STRING, purpose: { consents: { '1': true } } }),
      evaluateTcfConsent({ gdprApplies: true, tcString: TC_STRING, purpose: { consents: { '2': true } } }),
      evaluateTcfConsent({ gdprApplies: true, tcString: TC_STRING }),
      evaluateTcfConsent(DENIED),
    ];

    expect(results).toEqual([false, false, false, false]);
  });

  it('requires purposes 3 and 4 only when personalized consent is requested', () => {
    const base = evaluateTcfConsent(ACCEPTED, { requirePersonalized: false });
    const personalizedDenied = evaluateTcfConsent(ACCEPTED, { requirePersonalized: true });
    const personalizedAllowed = evaluateTcfConsent(ACCEPTED_PERSONALIZED, {
      requirePersonalized: true,
    });

    expect([base, personalizedDenied, personalizedAllowed]).toEqual([true, false, true]);
  });
});

describe('createTcfConsentGate — absent and window API', () => {
  it('resolves false when no CMP API exists', async () => {
    const gate = createTcfConsentGate({ tcfapi: null });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('resolves false by default when the page has no __tcfapi', async () => {
    const gate = createTcfConsentGate();

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('resolves false when __tcfapi is not a function', async () => {
    (window as unknown as { __tcfapi?: unknown }).__tcfapi = 'not-a-function';

    await expect(createTcfConsentGate().ensureConsent()).resolves.toBe(false);
  });

  it('reads window.__tcfapi by default and allows consent', async () => {
    const api = new FakeTcfApi();
    (window as unknown as { __tcfapi?: unknown }).__tcfapi = api.api;

    await expect(createTcfConsentGate().ensureConsent()).resolves.toBe(true);

    expect(api.commandNames()).toEqual(['addEventListener', 'ping', 'getTCData']);
  });
});

describe('createTcfConsentGate — decision paths', () => {
  it('allows from ping alone when the CMP reports gdprApplies false', async () => {
    const api = new FakeTcfApi();
    api.pingData = { gdprApplies: false, cmpLoaded: true };
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(true);

    expect(api.commandNames()).toEqual(['addEventListener', 'ping']);
  });

  it('allows when TC data has a TC string and purposes 1/2', async () => {
    const api = new FakeTcfApi();
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(true);

    expect(api.commandNames()).toEqual(['addEventListener', 'ping', 'getTCData']);
  });

  it('denies when TC data is missing a required purpose', async () => {
    const api = new FakeTcfApi();
    api.tcData = DENIED;
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('denies when TC data has no TC string', async () => {
    const api = new FakeTcfApi();
    api.tcData = { gdprApplies: true, purpose: { consents: { '1': true, '2': true } } };
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('allows gdprApplies false from TC data even if ping had no determination', async () => {
    const api = new FakeTcfApi();
    api.pingData = null;
    api.tcData = { gdprApplies: false };
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(true);
  });

  it('enforces purposes 3/4 when personalized consent is required', async () => {
    const baseApi = new FakeTcfApi();
    const personalizedDeniedApi = new FakeTcfApi();
    const personalizedAllowedApi = new FakeTcfApi();
    personalizedAllowedApi.tcData = ACCEPTED_PERSONALIZED;

    const base = await createTcfConsentGate({ tcfapi: baseApi.api }).ensureConsent();
    const denied = await createTcfConsentGate({
      tcfapi: personalizedDeniedApi.api,
      requirePersonalized: true,
    }).ensureConsent();
    const allowed = await createTcfConsentGate({
      tcfapi: personalizedAllowedApi.api,
      requirePersonalized: true,
    }).ensureConsent();

    expect([base, denied, allowed]).toEqual([true, false, true]);
  });
});

describe('createTcfConsentGate — errors and timeout', () => {
  it('denies when ping reports failure', async () => {
    const api = new FakeTcfApi();
    api.pingSuccess = false;
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('denies when ping throws', async () => {
    const api = new FakeTcfApi();
    api.pingBehavior = 'throw';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('denies when getTCData throws', async () => {
    const api = new FakeTcfApi();
    api.tcBehavior = 'throw';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('denies when getTCData reports failure', async () => {
    const api = new FakeTcfApi();
    api.tcSuccess = false;
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(false);
  });

  it('still decides when the CMP rejects the change subscription', async () => {
    const api = new FakeTcfApi();
    api.addEventListenerBehavior = 'throw';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    await expect(gate.ensureConsent()).resolves.toBe(true);
  });

  it('denies after the timeout when ping never answers', async () => {
    vi.useFakeTimers();
    const api = new FakeTcfApi();
    api.pingBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api, timeoutMs: 40 });

    const result = gate.ensureConsent();
    await vi.advanceTimersByTimeAsync(40);

    await expect(result).resolves.toBe(false);
  });

  it('denies after the timeout when getTCData never answers', async () => {
    vi.useFakeTimers();
    const api = new FakeTcfApi();
    api.tcBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api, timeoutMs: 40 });

    const result = gate.ensureConsent();
    await vi.advanceTimersByTimeAsync(40);

    await expect(result).resolves.toBe(false);
  });
});

describe('createTcfConsentGate — consent changes', () => {
  it('settles a pending query when a change event reports denial', async () => {
    const api = new FakeTcfApi();
    api.tcBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    const result = gate.ensureConsent();
    expect(api.count('addEventListener')).toBe(1);
    api.emit(DENIED);

    await expect(result).resolves.toBe(false);
  });

  it('settles a pending query when a change event reports consent', async () => {
    const api = new FakeTcfApi();
    api.tcBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    const result = gate.ensureConsent();
    api.emit(ACCEPTED);

    await expect(result).resolves.toBe(true);
  });

  it('settles a pending query when a change event reports gdprApplies false', async () => {
    const api = new FakeTcfApi();
    api.tcBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    const result = gate.ensureConsent();
    api.emit({ gdprApplies: false });

    await expect(result).resolves.toBe(true);
  });

  it('ignores an incomplete change event and keeps waiting for TC data', async () => {
    const api = new FakeTcfApi();
    api.tcBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    const result = gate.ensureConsent();
    api.emit({ gdprApplies: true, tcString: '' });
    api.emit({ gdprApplies: true, tcString: TC_STRING, purpose: { consents: { '1': true, '2': true } } });

    await expect(result).resolves.toBe(true);
  });

  it('re-evaluates the updated TC data on the next call', async () => {
    const api = new FakeTcfApi();
    api.tcData = DENIED;
    const gate = createTcfConsentGate({ tcfapi: api.api });

    const first = await gate.ensureConsent();
    api.tcData = ACCEPTED;
    api.emit(ACCEPTED);
    const second = await gate.ensureConsent();

    expect([first, second]).toEqual([false, true]);
    expect(api.count('addEventListener')).toBe(1);
    expect(api.count('getTCData')).toBe(2);
  });

  it('shares one in-flight query between concurrent callers', async () => {
    const api = new FakeTcfApi();
    api.tcBehavior = 'ignore';
    const gate = createTcfConsentGate({ tcfapi: api.api });

    const first = gate.ensureConsent();
    const second = gate.ensureConsent();
    api.emit(ACCEPTED);

    expect(first).toBe(second);
    await expect(first).resolves.toBe(true);
    expect(api.count('ping')).toBe(1);
    expect(api.count('getTCData')).toBe(1);
  });
});

describe('createFakeConsentGate', () => {
  it('resolves the configured decision without a CMP', async () => {
    await expect(createFakeConsentGate(true).ensureConsent()).resolves.toBe(true);
    await expect(createFakeConsentGate(false).ensureConsent()).resolves.toBe(false);
  });
});
