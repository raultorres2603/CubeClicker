/**
 * Rewarded-ads consent gate (T7; spec AC-11, AC-31).
 *
 * The production gate is a client-side **IAB TCF v2** adapter over `window.__tcfapi`.
 * The owner configures a Google-certified CMP; this module adds no backend secret and no
 * environment value, and it must resolve `true` before `AdProvider.init()` inserts the
 * external AdSense script (the panel calls `ensureConsent()` first).
 *
 * Decision rules:
 *
 * - No `__tcfapi` → `false` (the default unconfigured gate never loads ads).
 * - `ping`/`getTCData` reports `gdprApplies === false` → `true` (no GDPR consent needed).
 * - Otherwise a non-empty `tcString` and consent for the ad-required TCF purposes are
 *   required: purposes 1 and 2 for any ad; purposes 3 and 4 too when the caller asks for
 *   personalized consent. The ad network/CMP still decides the personalized vs
 *   non-personalized path (v1 requests the base gate).
 * - Timeout or an API error → `false`.
 *
 * The gate subscribes once with `addEventListener`, so a consent change while a query is
 * in flight can settle it and a later `ensureConsent()` sees the CMP's updated TC data.
 * `createFakeConsentGate` is the deterministic test double used by panel tests.
 */

/** The consent seam the panel awaits before provider init (spec AC-11). */
export interface AdConsentGate {
  /** Resolves `true` only when ads may load. Never inserts a script itself. */
  ensureConsent(): Promise<boolean>;
}

/** The TCF v2 purpose-consent map (`purpose.consents` in TC data). */
export interface TcfPurposeConsents {
  consents?: Record<string, boolean | undefined>;
}

/** The subset of TCF v2 TC data this gate reads. */
export interface TcfData {
  gdprApplies?: boolean;
  tcString?: string;
  purpose?: TcfPurposeConsents;
  eventStatus?: string;
  cmpStatus?: string;
  [key: string]: unknown;
}

/** The subset of the TCF v2 `ping` return value this gate reads. */
export interface TcfPingData {
  gdprApplies?: boolean;
  cmpLoaded?: boolean;
  cmpStatus?: string;
  [key: string]: unknown;
}

/** Every TCF v2 API command the gate may call. */
export type TcfCommand = 'ping' | 'getTCData' | 'addEventListener' | 'removeEventListener';

/** The TCF v2 callback: data first, then the API's success flag. */
export type TcfCallback = (data: unknown, success?: boolean) => void;

/** The TCF v2 `__tcfapi` function shape. */
export interface TcfApi {
  (command: TcfCommand, version: 2, callback: TcfCallback, parameter?: unknown): void;
}

/** Default wait before a silent/blocked CMP is treated as a denial. */
export const DEFAULT_TCF_TIMEOUT_MS = 3_000;

/** Purposes required for any ad request (TCF purposes 1 and 2). */
export const TCF_REQUIRED_PURPOSES = [1, 2] as const;

/** Purposes additionally required for personalized ads (TCF purposes 3 and 4). */
export const TCF_PERSONALIZED_PURPOSES = [1, 2, 3, 4] as const;

/** Gate options; every field has a safe production default. */
export interface TcfConsentGateOptions {
  /** Test seam: the CMP API. `null` forces "no CMP"; omitted reads `window.__tcfapi`. */
  tcfapi?: TcfApi | null;
  /** Abort a silent CMP after this many milliseconds. Default 3 000. */
  timeoutMs?: number;
  /** Also require purposes 3 and 4 (personalized ads). Default false. */
  requirePersonalized?: boolean;
}

/** Evaluation options for {@link evaluateTcfConsent}. */
export interface TcfConsentEvaluationOptions {
  /** Also require purposes 3 and 4. Default false. */
  requirePersonalized?: boolean;
}

/**
 * Evaluates one TC-data snapshot against the gate rules.
 *
 * Exported for direct unit testing of the pure decision; `ensureConsent` uses the same
 * function for the live CMP data.
 */
export function evaluateTcfConsent(
  data: TcfData | null | undefined,
  options: TcfConsentEvaluationOptions = {},
): boolean {
  if (data === null || data === undefined) return false;
  if (data.gdprApplies === false) return true;

  const tcString = typeof data.tcString === 'string' ? data.tcString.trim() : '';
  if (tcString.length === 0) return false;

  const consents = data.purpose?.consents ?? {};
  const required =
    options.requirePersonalized === true ? TCF_PERSONALIZED_PURPOSES : TCF_REQUIRED_PURPOSES;
  return required.every((purpose) => consents[String(purpose)] === true);
}

/** TC data that definitively decides consent (used to settle from a change event). */
function isDefinitiveTcfData(data: unknown): data is TcfData {
  if (typeof data !== 'object' || data === null) return false;
  const candidate = data as TcfData;
  if (candidate.gdprApplies === false) return true;
  return typeof candidate.tcString === 'string' && candidate.tcString.trim().length > 0;
}

/** Reads `window.__tcfapi` at call time (the CMP may load after app start). */
function readWindowTcfApi(): TcfApi | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as { __tcfapi?: unknown }).__tcfapi;
  return typeof api === 'function' ? (api as TcfApi) : null;
}

/**
 * Creates the production TCF v2 consent gate.
 *
 * The gate is safe to call repeatedly: concurrent calls share one query, the change
 * listener is registered once, and each call re-evaluates the CMP's current TC data.
 */
export function createTcfConsentGate(options: TcfConsentGateOptions = {}): AdConsentGate {
  const explicitApi = 'tcfapi' in options ? (options.tcfapi ?? null) : undefined;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TCF_TIMEOUT_MS;
  const requirePersonalized = options.requirePersonalized === true;

  let subscribed = false;
  let pending: Promise<boolean> | null = null;
  let settleFromChange: ((data: TcfData) => void) | null = null;

  const resolveApi = (): TcfApi | null =>
    explicitApi === undefined ? readWindowTcfApi() : explicitApi;

  const subscribe = (api: TcfApi): void => {
    if (subscribed) return;
    subscribed = true;
    try {
      api('addEventListener', 2, (data) => {
        if (settleFromChange !== null && isDefinitiveTcfData(data)) {
          settleFromChange(data);
        }
      });
    } catch {
      // A CMP without change notifications still supports the one-shot gate.
    }
  };

  const evaluate = (api: TcfApi): Promise<boolean> => {
    subscribe(api);
    return new Promise<boolean>((resolve) => {
      let done = false;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const finish = (allowed: boolean): void => {
        if (done) return;
        done = true;
        if (timer !== null) clearTimeout(timer);
        settleFromChange = null;
        resolve(allowed);
      };

      timer = setTimeout(() => finish(false), timeoutMs);
      settleFromChange = (data) => finish(evaluateTcfConsent(data, { requirePersonalized }));

      try {
        api('ping', 2, (pingData, pingSuccess) => {
          if (done) return;
          if (pingSuccess === false) {
            finish(false);
            return;
          }
          const ping = pingData as TcfPingData | null;
          if (ping !== null && ping.gdprApplies === false) {
            finish(true);
            return;
          }
          try {
            api('getTCData', 2, (tcData, tcSuccess) => {
              if (done) return;
              if (tcSuccess === false) {
                finish(false);
                return;
              }
              finish(evaluateTcfConsent(tcData as TcfData | null, { requirePersonalized }));
            });
          } catch {
            finish(false);
          }
        });
      } catch {
        finish(false);
      }
    });
  };

  return {
    ensureConsent(): Promise<boolean> {
      if (pending !== null) return pending;
      const api = resolveApi();
      if (api === null) return Promise.resolve(false);
      const query = evaluate(api);
      pending = query.finally(() => {
        pending = null;
      });
      return pending;
    },
  };
}

/**
 * Deterministic consent gate for tests and local UI work.
 *
 * Panel tests inject it so no CMP or ad script is involved; the default unconfigured
 * production gate (`createTcfConsentGate()` with no `__tcfapi`) resolves `false`.
 */
export function createFakeConsentGate(allowed: boolean): AdConsentGate {
  return {
    ensureConsent: () => Promise.resolve(allowed),
  };
}
