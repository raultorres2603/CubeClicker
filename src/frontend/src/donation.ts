/**
 * Donation link configuration (T1; spec AC-3).
 *
 * Layer: `src/**` — the pure, build-time resolver for the optional external support link.
 * The module is dependency-free: no DOM, no session/transport import, no timers, no
 * storage. `App` resolves the URL once per mount and renders the anchor as a direct `<main>`
 * child when welcomed, so `null` means "render no link": an unset, empty, malformed or
 * unsafe value fails closed.
 *
 * `VITE_DONATION_URL` is public build-time configuration read through `import.meta.env`:
 * compose passes it to the dev server, the `prod` image accepts it as a build arg and the
 * deploy workflow forwards the GitHub Environment value to the Vercel build. Vite inlines
 * the value, so changing it needs a dev-server restart or a new build — never a runtime
 * toggle. Keeping the key out of `vite.config.ts`'s `define` also keeps `vi.stubEnv`
 * effective in tests.
 *
 * The accepted shape is deliberately strict: only an absolute `https:` URL with a host and
 * no embedded username/password yields a usable `href`. `http:` (mixed content),
 * `javascript:`, `data:`, protocol-relative and relative values all resolve to `null`, so
 * a misconfigured or tampered value can never become an anchor target.
 */

/** The public build-time variable holding the external donations page URL. */
export const DONATION_URL_ENV_VAR = 'VITE_DONATION_URL';

/**
 * Resolves the optional donations URL for one environment.
 *
 * `env` defaults to Vite's `import.meta.env`; callers inject an explicit record in tests.
 *
 * @returns the parsed `href` (normalized, so a bare host gains a trailing `/`) for an
 *   absolute `https:` URL with a host and no credentials; `null` for every other value —
 *   missing, non-string, empty/whitespace-only, unparseable, non-https, hostless or
 *   credential-bearing — which renders no link.
 */
export function resolveDonationUrl(
  env: Record<string, unknown> = import.meta.env as unknown as Record<string, unknown>,
): string | null {
  const raw = env[DONATION_URL_ENV_VAR];
  if (typeof raw !== 'string') return null;

  const value = raw.trim();
  if (value === '') return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.hostname === '') return null;
  if (parsed.username !== '' || parsed.password !== '') return null;

  return parsed.href;
}
