/**
 * Frontend ads configuration (T7; spec AC-1, AC-22).
 *
 * Pure resolver for the four public build-time `VITE_*` values plus the build mode
 * (`dev`). The single caller is `App` (T11), which passes Vite's `import.meta.env` and
 * `import.meta.env.DEV`; tests pass explicit records, so this module never reads a host
 * global and stays fully unit-testable.
 *
 * The resolver is fail-closed:
 *
 * - The feature is dark unless `VITE_ADS_ENABLED` is the exact string `'true'`. `'1'`,
 *   `'TRUE'`, `'yes'` and `' true '` stay off (the same strictness as the perf overlay).
 * - A non-empty `VITE_ADSENSE_CLIENT` must be `ca-pub-` followed by exactly 16 digits,
 *   whether ads are enabled or not; enabling ads without a client fails.
 * - `VITE_AD_PROVIDER` defaults to `'fake'` and accepts exactly `'fake'` or `'adsense'`.
 *   A production build (`dev: false`) with ads enabled requires `'adsense'`, so the
 *   deterministic fake can never ship as the real provider.
 * - `VITE_SUPPORT_URL` resolves to `null` unless it is an absolute `https://` URL with a
 *   host; invalid schemes (`javascript:`, `http:`) and relative URLs never render a link.
 *
 * Only the four public values are read; there is no secret and no backend config.
 */

/** The closed provider set selected by `VITE_AD_PROVIDER`. */
export type AdProviderKind = 'fake' | 'adsense';

/** The resolved ads configuration handed to `App`, the panel and the provider factory. */
export interface AdsConfig {
  /** `true` only for `VITE_ADS_ENABLED === 'true'`. */
  enabled: boolean;
  /** The public AdSense publisher ID, or `null` when unavailable. */
  client: string | null;
  /** The configured provider; `'fake'` is the dark/dev default. */
  provider: AdProviderKind;
  /** The validated absolute-HTTPS donation URL, or `null` (no link renders). */
  supportUrl: string | null;
}

/**
 * The bridged environment object. Every value is optional and untyped because Vite's
 * `import.meta.env` is an index-signature record; only string values are honoured.
 */
export interface AdsConfigEnv {
  VITE_ADS_ENABLED?: unknown;
  VITE_ADSENSE_CLIENT?: unknown;
  VITE_AD_PROVIDER?: unknown;
  VITE_SUPPORT_URL?: unknown;
  [key: string]: unknown;
}

/** Build mode. `dev: false` is the production-safe default when options are omitted. */
export interface AdsConfigOptions {
  /** `true` for the Vite dev server and tests, `false` for a production build. */
  dev: boolean;
}

/** The pinned publisher-ID shape: `ca-pub-` plus exactly 16 digits. */
const CLIENT_PATTERN = /^ca-pub-\d{16}$/;

/** The pinned donation URL format accepted by `VITE_SUPPORT_URL`. */
const SUPPORT_URL_PROTOCOL = 'https:';

/** Reads a string value; every other JavaScript type is treated as absent. */
function readString(env: AdsConfigEnv, name: string): string | undefined {
  const value = env[name];
  return typeof value === 'string' ? value : undefined;
}

/**
 * Resolves the validated publisher ID.
 *
 * An empty or missing value resolves to `null`; when ads are enabled that absence fails
 * below. A non-empty value is validated in every mode, so a typo cannot survive a dark
 * build and surface only when the feature is switched on.
 */
function readClient(env: AdsConfigEnv): string | null {
  const raw = readString(env, 'VITE_ADSENSE_CLIENT');
  if (raw === undefined || raw === '') return null;
  if (!CLIENT_PATTERN.test(raw)) {
    throw new Error(`VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "${raw}"`);
  }
  return raw;
}

/**
 * Resolves the provider selector.
 *
 * Missing/empty defaults to `'fake'`. A production build with ads enabled must select
 * `'adsense'`: the fake provider is a development/test aid and must never be the
 * production rewarded-ad path (spec AC-1, AC-10).
 */
function readProvider(env: AdsConfigEnv, enabled: boolean, dev: boolean): AdProviderKind {
  const raw = readString(env, 'VITE_AD_PROVIDER');
  let provider: AdProviderKind = 'fake';
  if (raw !== undefined && raw !== '') {
    if (raw !== 'fake' && raw !== 'adsense') invalidProvider(raw);
    provider = raw;
  }
  if (enabled && !dev && provider !== 'adsense') {
    throw new Error(
      'VITE_AD_PROVIDER must be "adsense" when VITE_ADS_ENABLED=true in a production build',
    );
  }
  return provider;
}

/** Narrowing throw used by {@link readProvider}; keeps the accepted set exact. */
function invalidProvider(raw: string): never {
  throw new Error(`VITE_AD_PROVIDER must be "fake" or "adsense"; received "${raw}"`);
}

/**
 * Resolves `VITE_SUPPORT_URL` to a safe outbound donation URL.
 *
 * Only an absolute `https://` URL with a host survives; everything else (including
 * `javascript:`, `http:` and relative paths) becomes `null`, so no unsafe link can render.
 */
function readSupportUrl(env: AdsConfigEnv): string | null {
  const raw = readString(env, 'VITE_SUPPORT_URL');
  if (raw === undefined) return null;
  const value = raw.trim();
  if (value === '') return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== SUPPORT_URL_PROTOCOL || parsed.hostname.length === 0) return null;
    return value;
  } catch {
    return null;
  }
}

/**
 * Resolves the ads configuration for one build.
 *
 * @param env the bridged `VITE_*` values (`import.meta.env` in the browser).
 * @param options `{ dev }` — `true` for the dev server/tests, `false` for production.
 *   Defaults to production (`dev: false`), the fail-closed assumption.
 * @throws `Error` naming `VITE_ADSENSE_CLIENT` for a malformed or missing required client.
 * @throws `Error` naming `VITE_AD_PROVIDER` for an unknown value or a production fake.
 */
export function loadAdsConfig(
  env: AdsConfigEnv,
  options: AdsConfigOptions = { dev: false },
): AdsConfig {
  const enabled = readString(env, 'VITE_ADS_ENABLED') === 'true';
  const client = readClient(env);
  if (enabled && client === null) {
    throw new Error('VITE_ADSENSE_CLIENT is required when VITE_ADS_ENABLED=true');
  }
  const provider = readProvider(env, enabled, options.dev);
  return { enabled, client, provider, supportUrl: readSupportUrl(env) };
}
