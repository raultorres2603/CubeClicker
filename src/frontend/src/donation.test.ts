import { afterEach, describe, expect, it, vi } from 'vitest';

import { DONATION_URL_ENV_VAR, resolveDonationUrl } from './donation';

/**
 * Unit tier for the strict build-time resolver (AC-3): only an absolute `https:` URL with a
 * host and no embedded credentials resolves to an `href`; every other value returns `null`
 * so the shell renders no link. No DOM, no timers.
 *
 * The pinned `example.test` host is reserved. The only credential-shaped fixture is
 * `https://:placeholder@donate.example.test/give` — an empty username with the non-secret
 * literal password `placeholder` — asserted rejected and never used or logged; it isolates
 * the password branch from the separate username-only case.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

const INVALID_ENVS: Array<[string, Record<string, unknown>]> = [
  ['a missing key', {}],
  ['a non-string value', { VITE_DONATION_URL: 42 }],
  ['an empty string', { VITE_DONATION_URL: '' }],
  ['a whitespace-only string', { VITE_DONATION_URL: '   ' }],
  ['an http:// URL (mixed content)', { VITE_DONATION_URL: 'http://donate.example.test/give' }],
  ['a javascript: URL', { VITE_DONATION_URL: 'javascript:alert(1)' }],
  ['a data: URL', { VITE_DONATION_URL: 'data:text/html,hi' }],
  ['a protocol-relative URL', { VITE_DONATION_URL: '//donate.example.test/give' }],
  ['a relative URL', { VITE_DONATION_URL: 'donate.example.test/give' }],
  ['a scheme-only URL', { VITE_DONATION_URL: 'https://' }],
  ['a URL carrying a username', { VITE_DONATION_URL: 'https://support@donate.example.test/give' }],
  [
    'a URL carrying a password with an empty username',
    { VITE_DONATION_URL: 'https://:placeholder@donate.example.test/give' },
  ],
];

describe('DONATION_URL_ENV_VAR', () => {
  it('pins the public build-time variable name', () => {
    expect(DONATION_URL_ENV_VAR).toBe('VITE_DONATION_URL');
  });
});

describe('resolveDonationUrl — accepted values', () => {
  it('keeps the path and query unchanged', () => {
    expect(
      resolveDonationUrl({ VITE_DONATION_URL: 'https://donate.example.test/give?monthly=1' }),
    ).toBe('https://donate.example.test/give?monthly=1');
  });

  it('trims surrounding whitespace before parsing', () => {
    expect(resolveDonationUrl({ VITE_DONATION_URL: '  https://donate.example.test/give  ' })).toBe(
      'https://donate.example.test/give',
    );
  });

  it('normalizes a bare host to a trailing slash', () => {
    expect(resolveDonationUrl({ VITE_DONATION_URL: 'https://donate.example.test' })).toBe(
      'https://donate.example.test/',
    );
  });
});

describe('resolveDonationUrl — rejected values render no link', () => {
  it.each(INVALID_ENVS)('returns null for %s', (_label, env) => {
    expect(resolveDonationUrl(env)).toBeNull();
  });
});

describe('resolveDonationUrl — default environment', () => {
  it('reads the Vite environment when no record is passed', () => {
    vi.stubEnv('VITE_DONATION_URL', 'https://donate.example.test/give?monthly=1');
    expect(resolveDonationUrl()).toBe('https://donate.example.test/give?monthly=1');

    vi.stubEnv('VITE_DONATION_URL', '');
    expect(resolveDonationUrl()).toBeNull();
  });
});
