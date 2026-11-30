import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * Pins the Vercel static-delivery contract (spec AC-23/AC-24).
 *
 * The SPA rewrite must not swallow `/ads.txt` or the six legal/info `.html`
 * pages: those are `public/` assets that Vercel has to serve as files. The
 * existing cache headers stay exactly as they are so this feature does not
 * loosen asset caching or the app-shell revalidation.
 */
interface VercelRewrite {
  source: string;
  destination: string;
}

interface VercelHeader {
  source: string;
  headers: Array<{ key: string; value: string }>;
}

interface VercelConfig {
  $schema: string;
  framework: string;
  buildCommand: string;
  outputDirectory: string;
  rewrites: VercelRewrite[];
  headers: VercelHeader[];
}

const vercelJson = readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8');
const config = JSON.parse(vercelJson) as VercelConfig;

const rewriteSource = config.rewrites[0]?.source ?? '';
const rewrite = new RegExp(`^${rewriteSource}$`);

const REWRITE_SOURCE = '/((?!assets/|ads\\.txt$|.*\\.html$).*)';

const STATIC_ASSET_PATHS = [
  '/ads.txt',
  '/privacy.html',
  '/cookies.html',
  '/terms.html',
  '/about.html',
  '/how-to-play.html',
  '/help.html',
  '/assets/index-abc123.js',
];

const SPA_PATHS = ['/', '/lobby', '/room/42', '/join?room=abc'];

describe('vercel.json static-delivery contract', () => {
  it('pins the SPA rewrite with ads.txt, HTML and assets excluded', () => {
    expect(config.rewrites).toEqual([
      { source: REWRITE_SOURCE, destination: '/index.html' },
    ]);
  });

  it('rewrites only client-side application routes to the app shell', () => {
    const rewritten = SPA_PATHS.filter((pathname) => rewrite.test(pathname));

    expect(rewritten).toEqual(SPA_PATHS);
  });

  it('leaves ads.txt, every legal/info page and hashed assets to static delivery', () => {
    const rewritten = STATIC_ASSET_PATHS.filter((pathname) => rewrite.test(pathname));

    expect(rewritten).toEqual([]);
  });

  it('keeps the existing immutable-asset and no-cache cache headers', () => {
    expect(config.headers).toEqual([
      {
        source: '/assets/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/index.html',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ]);
  });

  it('keeps the Vite framework, build command and output directory', () => {
    expect(config.$schema).toBe('https://openapi.vercel.sh/vercel.json');
    expect(config.framework).toBe('vite');
    expect(config.buildCommand).toBe('npm run build');
    expect(config.outputDirectory).toBe('dist');
  });
});
