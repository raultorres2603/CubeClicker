import { describe, expect, it } from 'vitest';

import { loadAdsConfig } from './config';

/**
 * Integration tier for provider selection (T7; spec AC-1, AC-10): the same resolver the
 * `App` composition root uses must default to the deterministic fake in development, opt
 * in to AdSense explicitly, and reject the fake in a production build with ads enabled.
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

describe('provider selection — development', () => {
  it('defaults to the fake provider when ads are enabled', () => {
    const config = loadAdsConfig(
      { VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT },
      { dev: true },
    );

    expect(config.provider).toBe('fake');
    expect(config.enabled).toBe(true);
    expect(config.client).toBe(CLIENT);
  });

  it('selects AdSense only on an explicit opt-in', () => {
    const defaulted = loadAdsConfig(
      { VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT },
      { dev: true },
    );
    const optedIn = loadAdsConfig(
      {
        VITE_ADS_ENABLED: 'true',
        VITE_ADSENSE_CLIENT: CLIENT,
        VITE_AD_PROVIDER: 'adsense',
      },
      { dev: true },
    );

    expect([defaulted.provider, optedIn.provider]).toEqual(['fake', 'adsense']);
  });

  it('keeps the fake when ads are disabled', () => {
    expect(loadAdsConfig({}, { dev: true }).provider).toBe('fake');
  });
});

describe('provider selection — production', () => {
  it('rejects an explicit fake when ads are enabled', () => {
    expect(
      errorMessage(() =>
        loadAdsConfig(
          {
            VITE_ADS_ENABLED: 'true',
            VITE_ADSENSE_CLIENT: CLIENT,
            VITE_AD_PROVIDER: 'fake',
          },
          { dev: false },
        ),
      ),
    ).toBe('VITE_AD_PROVIDER must be "adsense" when VITE_ADS_ENABLED=true in a production build');
  });

  it('rejects the defaulted fake when ads are enabled', () => {
    expect(
      errorMessage(() =>
        loadAdsConfig(
          { VITE_ADS_ENABLED: 'true', VITE_ADSENSE_CLIENT: CLIENT },
          { dev: false },
        ),
      ),
    ).toBe('VITE_AD_PROVIDER must be "adsense" when VITE_ADS_ENABLED=true in a production build');
  });

  it('accepts AdSense when ads are enabled', () => {
    const config = loadAdsConfig(
      {
        VITE_ADS_ENABLED: 'true',
        VITE_ADSENSE_CLIENT: CLIENT,
        VITE_AD_PROVIDER: 'adsense',
      },
      { dev: false },
    );

    expect(config).toEqual({
      enabled: true,
      client: CLIENT,
      provider: 'adsense',
      supportUrl: null,
    });
  });

  it('keeps the shipped dark build on the fake without enabling it', () => {
    const config = loadAdsConfig({ VITE_AD_PROVIDER: 'fake' }, { dev: false });

    expect(config.enabled).toBe(false);
    expect(config.provider).toBe('fake');
  });
});
