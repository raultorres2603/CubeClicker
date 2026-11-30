import { describe, expect, it } from 'vitest';

import { loadAdsConfig } from './config';

/**
 * Unit tier for the pure ads-config resolver (T7; spec AC-1, AC-22): dark default,
 * strict enable flag, publisher-ID validation, provider selection/fallback, production
 * fake rejection and HTTPS-only donation URL validation.
 */

const CLIENT = 'ca-pub-1234567890123456';

/** Runs `fn` and returns the exact thrown error message (fails the test on no throw). */
function errorMessage(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof Error) return error.message;
    throw error;
  }
  throw new Error('expected loadAdsConfig to throw');
}

describe('loadAdsConfig — dark default', () => {
  it('returns the pinned dark object for an empty environment in development', () => {
    expect(loadAdsConfig({}, { dev: true })).toEqual({
      enabled: false,
      client: null,
      provider: 'fake',
      supportUrl: null,
    });
  });

  it('returns the same dark object in a production build', () => {
    expect(loadAdsConfig({}, { dev: false })).toEqual({
      enabled: false,
      client: null,
      provider: 'fake',
      supportUrl: null,
    });
  });

  it('assumes production when options are omitted, so a fake cannot be enabled by accident', () => {
    expect(() => loadAdsConfig({ VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT })).toThrow(
      'VITE_AD_PROVIDER must be "adsense" when VITE_ADS_ENABLED=true in a production build',
    );
  });
});

describe('loadAdsConfig — VITE_ADS_ENABLED', () => {
  it('enables only for the exact string true', () => {
    const enabled = loadAdsConfig(
      {
        VITE_ADS_ENABLED: 'true',
        VITE_ADSENSE_CLIENT: CLIENT,
        VITE_AD_PROVIDER: 'adsense',
      },
      { dev: true },
    );

    expect(enabled).toEqual({
      enabled: true,
      client: CLIENT,
      provider: 'adsense',
      supportUrl: null,
    });
  });

  it('keeps every non-exact value disabled', () => {
    const values: ReadonlyArray<unknown> = ['1', 'TRUE', 'True', 'yes', ' true ', true, 1, null];
    const results = values.map(
      (value) => loadAdsConfig({ VITE_ADS_ENABLED: value }, { dev: true }).enabled,
    );

    expect(results).toEqual([false, false, false, false, false, false, false, false]);
  });
});

describe('loadAdsConfig — VITE_ADSENSE_CLIENT', () => {
  it('requires the client when ads are enabled', () => {
    expect(errorMessage(() => loadAdsConfig({ VITE_ADS_ENABLED: 'true' }, { dev: true }))).toBe(
      'VITE_ADSENSE_CLIENT is required when VITE_ADS_ENABLED=true',
    );
  });

  it('treats an empty client as missing when ads are enabled', () => {
    expect(
      errorMessage(() =>
        loadAdsConfig({ VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: '' }, { dev: true }),
      ),
    ).toBe('VITE_ADSENSE_CLIENT is required when VITE_ADS_ENABLED=true');
  });

  it('rejects every malformed publisher ID naming VITE_ADSENSE_CLIENT', () => {
    const invalidClients = [
      'ca-pub-123',
      'ca-pub-12345678901234567',
      'ca-pub-123456789012345a',
      'CA-PUB-1234567890123456',
      'pub-1234567890123456',
      ` ${CLIENT}`,
      `${CLIENT} `,
      'ca-pub-1234567890123456x',
    ];
    const messages = invalidClients.map((client) =>
      errorMessage(() => loadAdsConfig({ VITE_ADSENSE_CLIENT: client }, { dev: true })),
    );

    expect(messages).toEqual([
      'VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "ca-pub-123"',
      'VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "ca-pub-12345678901234567"',
      'VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "ca-pub-123456789012345a"',
      'VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "CA-PUB-1234567890123456"',
      'VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "pub-1234567890123456"',
      `VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received " ${CLIENT}"`,
      `VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "${CLIENT} "`,
      'VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "ca-pub-1234567890123456x"',
    ]);
  });

  it('validates a non-empty client even while ads are disabled', () => {
    expect(
      errorMessage(() => loadAdsConfig({ VITE_ADSENSE_CLIENT: 'ca-pub-1' }, { dev: true })),
    ).toBe('VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "ca-pub-1"');
  });

  it('exposes a valid client while ads are disabled', () => {
    expect(loadAdsConfig({ VITE_ADSENSE_CLIENT: CLIENT }, { dev: true })).toEqual({
      enabled: false,
      client: CLIENT,
      provider: 'fake',
      supportUrl: null,
    });
  });

  it('ignores non-string client values', () => {
    expect(loadAdsConfig({ VITE_ADSENSE_CLIENT: 42 }, { dev: true }).client).toBeNull();
  });
});

describe('loadAdsConfig — VITE_AD_PROVIDER', () => {
  it('defaults to the fake provider in development when ads are enabled', () => {
    expect(
      loadAdsConfig({ VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT }, { dev: true }),
    ).toEqual({
      enabled: true,
      client: CLIENT,
      provider: 'fake',
      supportUrl: null,
    });
  });

  it('opt in to the real adapter explicitly in development', () => {
    expect(
      loadAdsConfig(
        { VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT, VITE_AD_PROVIDER: 'adsense' },
        { dev: true },
      ).provider,
    ).toBe('adsense');
  });

  it('treats an empty provider as unset and defaults to fake', () => {
    expect(loadAdsConfig({ VITE_AD_PROVIDER: '' }, { dev: true }).provider).toBe('fake');
  });

  it('rejects fake in a production build when ads are enabled', () => {
    expect(
      errorMessage(() =>
        loadAdsConfig(
          { VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT, VITE_AD_PROVIDER: 'fake' },
          { dev: false },
        ),
      ),
    ).toBe('VITE_AD_PROVIDER must be "adsense" when VITE_ADS_ENABLED=true in a production build');
  });

  it('rejects a defaulted fake in a production build when ads are enabled', () => {
    expect(
      errorMessage(() =>
        loadAdsConfig(
          { VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT },
          { dev: false },
        ),
      ),
    ).toBe('VITE_AD_PROVIDER must be "adsense" when VITE_ADS_ENABLED=true in a production build');
  });

  it('accepts adsense in a production build when ads are enabled', () => {
    expect(
      loadAdsConfig(
        {
          VITE_ADS_ENABLED: 'true',
          VITE_ADSENSE_CLIENT: CLIENT,
          VITE_AD_PROVIDER: 'adsense',
        },
        { dev: false },
      ),
    ).toEqual({
      enabled: true,
      client: CLIENT,
      provider: 'adsense',
      supportUrl: null,
    });
  });

  it('allows the defaulted fake in a production dark build', () => {
    expect(loadAdsConfig({}, { dev: false }).provider).toBe('fake');
  });

  it('rejects unknown providers naming VITE_AD_PROVIDER in every mode', () => {
    const messages = [
      errorMessage(() => loadAdsConfig({ VITE_AD_PROVIDER: 'google' }, { dev: true })),
      errorMessage(() => loadAdsConfig({ VITE_AD_PROVIDER: 'AdSense' }, { dev: false })),
      errorMessage(() => loadAdsConfig({ VITE_AD_PROVIDER: ' adsense' }, { dev: true })),
    ];

    expect(messages).toEqual([
      'VITE_AD_PROVIDER must be "fake" or "adsense"; received "google"',
      'VITE_AD_PROVIDER must be "fake" or "adsense"; received "AdSense"',
      'VITE_AD_PROVIDER must be "fake" or "adsense"; received " adsense"',
    ]);
  });

  it('ignores non-string provider values and defaults to fake', () => {
    expect(loadAdsConfig({ VITE_AD_PROVIDER: 7 }, { dev: true }).provider).toBe('fake');
  });
});

describe('loadAdsConfig — VITE_SUPPORT_URL', () => {
  it('accepts an absolute HTTPS URL with a host while ads stay disabled', () => {
    expect(
      loadAdsConfig({ VITE_SUPPORT_URL: 'https://support.example.test/donate' }, { dev: true }),
    ).toEqual({
      enabled: false,
      client: null,
      provider: 'fake',
      supportUrl: 'https://support.example.test/donate',
    });
  });

  it('trims surrounding whitespace from a valid URL', () => {
    expect(
      loadAdsConfig({ VITE_SUPPORT_URL: '  https://support.example.test/  ' }, { dev: true })
        .supportUrl,
    ).toBe('https://support.example.test/');
  });

  it('resolves missing and empty URLs to null', () => {
    const results = [
      loadAdsConfig({}, { dev: true }).supportUrl,
      loadAdsConfig({ VITE_SUPPORT_URL: '' }, { dev: true }).supportUrl,
      loadAdsConfig({ VITE_SUPPORT_URL: '   ' }, { dev: true }).supportUrl,
    ];

    expect(results).toEqual([null, null, null]);
  });

  it('rejects non-HTTPS, scheme-only, relative and unparseable URLs', () => {
    const invalidUrls = [
      'javascript:alert(1)',
      'http://support.example.test/donate',
      '/support',
      'support.example.test/donate',
      'https://',
      'not a url',
    ];
    const results = invalidUrls.map(
      (url) => loadAdsConfig({ VITE_SUPPORT_URL: url }, { dev: true }).supportUrl,
    );

    expect(results).toEqual([null, null, null, null, null, null]);
  });

  it('ignores non-string URL values', () => {
    expect(loadAdsConfig({ VITE_SUPPORT_URL: 9 }, { dev: true }).supportUrl).toBeNull();
  });
});

describe('loadAdsConfig — combined configuration', () => {
  it('resolves all four public values independently in a development build', () => {
    expect(
      loadAdsConfig(
        {
          VITE_ADS_ENABLED: 'true',
          VITE_ADSENSE_CLIENT: CLIENT,
          VITE_AD_PROVIDER: 'adsense',
          VITE_SUPPORT_URL: 'https://support.example.test/',
        },
        { dev: true },
      ),
    ).toEqual({
      enabled: true,
      client: CLIENT,
      provider: 'adsense',
      supportUrl: 'https://support.example.test/',
    });
  });

  it('keeps the donation URL available when ads are off (AC-22)', () => {
    expect(
      loadAdsConfig(
        { VITE_ADS_ENABLED: 'false', VITE_SUPPORT_URL: 'https://support.example.test/' },
        { dev: false },
      ),
    ).toEqual({
      enabled: false,
      client: null,
      provider: 'fake',
      supportUrl: 'https://support.example.test/',
    });
  });
});
