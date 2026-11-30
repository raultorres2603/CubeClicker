import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

/**
 * Executes `scripts/check-ads-txt.mjs` as a real subprocess (spec AC-23).
 *
 * The checker is the frontend build gate, so these tests never import it: each
 * case spawns `node scripts/check-ads-txt.mjs` with a temporary ads.txt through
 * the `ADS_TXT_PATH` seam and pins the exact exit code and stdout/stderr text
 * that `npm run build` would surface.
 */
const SCRIPT_PATH = fileURLToPath(new URL('../../scripts/check-ads-txt.mjs', import.meta.url));
const PACKAGE_JSON_PATH = new URL('../../package.json', import.meta.url);
const COMMITTED_ADS_TXT_PATH = new URL('../../public/ads.txt', import.meta.url);

interface PackageJson {
  scripts: { build: string };
}

const CLIENT = 'ca-pub-1234567890123456';
const SELLER_LINE = 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n';
const PLACEHOLDER = [
  '# CubeClicker ads.txt placeholder',
  '# The real seller line is added by the owner when ads are enabled.',
  '# google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0',
  '',
].join('\n');

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Writes a temporary ads.txt and returns its absolute path. */
function writeAdsTxt(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'cubeclicker-ads-txt-'));
  tempDirs.push(dir);
  const file = join(dir, 'ads.txt');
  writeFileSync(file, content, 'utf8');
  return file;
}

/** A path that does not exist (the parent temp dir is removed on teardown). */
function missingAdsTxtPath(): string {
  const dir = mkdtempSync(join(tmpdir(), 'cubeclicker-ads-txt-missing-'));
  tempDirs.push(dir);
  return join(dir, 'absent.txt');
}

interface CheckerResult {
  status: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
}

/** Runs the checker with exactly the provided environment (no ambient VITE_*). */
function runChecker(env: Record<string, string>): CheckerResult {
  const result = spawnSync(process.execPath, [SCRIPT_PATH], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...env },
  });
  return { status: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr };
}

describe('ads.txt build gate subprocess', () => {
  it('accepts a comment-only placeholder while ads are disabled', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(PLACEHOLDER),
      VITE_ADS_ENABLED: 'false',
    });

    expect(result.signal).toBeNull();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ads.txt: ads disabled; placeholder accepted.\n');
    expect(result.stderr).toBe('');
  });

  it('accepts a valid client with the placeholder while ads are disabled', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(PLACEHOLDER),
      VITE_ADS_ENABLED: 'false',
      VITE_ADSENSE_CLIENT: CLIENT,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ads.txt: ads disabled; placeholder accepted.\n');
    expect(result.stderr).toBe('');
  });

  it('fails a dark build that carries a malformed client, naming VITE_ADSENSE_CLIENT', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(PLACEHOLDER),
      VITE_ADS_ENABLED: 'false',
      VITE_ADSENSE_CLIENT: 'bad',
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(
      'ads.txt: VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "bad"\n',
    );
  });

  it('fails an enabled build when the placeholder has no seller line', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(PLACEHOLDER),
      VITE_ADS_ENABLED: 'true',
      VITE_ADSENSE_CLIENT: CLIENT,
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(`ads.txt: missing matching seller line for ${CLIENT}\n`);
  });

  it('fails an enabled build when only a different publisher id is authorized', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(
        'google.com, pub-9999999999999999, DIRECT, f08c47fec0942fa0\n',
      ),
      VITE_ADS_ENABLED: 'true',
      VITE_ADSENSE_CLIENT: CLIENT,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(`ads.txt: missing matching seller line for ${CLIENT}\n`);
  });

  it('passes an enabled build with the exact seller line', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(`# CubeClicker ads.txt\n${SELLER_LINE}`),
      VITE_ADS_ENABLED: 'true',
      VITE_ADSENSE_CLIENT: CLIENT,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ads.txt: seller line verified.\n');
    expect(result.stderr).toBe('');
  });

  it('requires a client when ads are enabled', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(PLACEHOLDER),
      VITE_ADS_ENABLED: 'true',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      'ads.txt: VITE_ADSENSE_CLIENT is required when VITE_ADS_ENABLED=true\n',
    );
  });

  it('treats a non-exact enable value as disabled, matching loadAdsConfig', () => {
    const result = runChecker({
      ADS_TXT_PATH: writeAdsTxt(PLACEHOLDER),
      VITE_ADS_ENABLED: 'TRUE',
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ads.txt: ads disabled; placeholder accepted.\n');
    expect(result.stderr).toBe('');
  });

  it('wires the checker into the frontend build after the bundle-budget gate', () => {
    const packageJson = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8')) as PackageJson;

    expect(packageJson.scripts.build).toBe(
      'vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs',
    );
  });

  it('keeps the committed public ads.txt comment-only', () => {
    const content = readFileSync(COMMITTED_ADS_TXT_PATH, 'utf8');
    const activeLines = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#'));

    expect(activeLines).toEqual([]);
  });

  it('fails with the resolved path when ads.txt cannot be read', () => {
    const missing = missingAdsTxtPath();
    const result = runChecker({
      ADS_TXT_PATH: missing,
      VITE_ADS_ENABLED: 'false',
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(`ads.txt: cannot read ${missing}\n`);
  });
});
