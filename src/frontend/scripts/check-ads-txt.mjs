// ads.txt build gate for the frontend production build.
//
// Rewarded ads are dark by default (`VITE_ADS_ENABLED` is only "on" for the exact
// string `true`). This gate makes the seller-line requirement fail closed:
//
// - Always: a non-empty `VITE_ADSENSE_CLIENT` must be `ca-pub-` plus exactly 16
//   digits; a malformed value fails the build naming the variable (spec AC-23).
// - Ads enabled: `dist/ads.txt` (or `ADS_TXT_PATH`) must contain the matching
//   `google.com, pub-<digits>, DIRECT, f08c47fec0942fa0` seller line, otherwise
//   the build fails with the pinned `ads.txt: missing matching seller line for
//   <client>` message.
// - Ads disabled: a comment-only placeholder is accepted, so the dark build
//   keeps serving `/ads.txt` without authorizing any ad seller.
//
// `ADS_TXT_PATH` is the test seam used by `src/build/check-ads-txt.test.ts`; the
// default path is resolved from this file's URL, never from the caller's cwd, so
// `npm run build -w @cubeclicker/frontend` and root builds agree. No dependency.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

/** The pinned publisher-ID shape shared with `src/ads/config.ts`. */
const CLIENT_PATTERN = /^ca-pub-\d{16}$/;

/** The Google certification authority ID for AdSense ads.txt seller lines. */
const CERTIFICATION_AUTHORITY_ID = 'f08c47fec0942fa0';

/** Exact stderr/stderr-facing messages (pinned by the build-log evidence). */
const MESSAGES = Object.freeze({
  clientRequired: 'ads.txt: VITE_ADSENSE_CLIENT is required when VITE_ADS_ENABLED=true',
  clientInvalid: (raw) =>
    `ads.txt: VITE_ADSENSE_CLIENT must match ^ca-pub-\\d{16}$; received "${raw}"`,
  readFailed: (file) => `ads.txt: cannot read ${file}`,
  sellerMissing: (client) => `ads.txt: missing matching seller line for ${client}`,
  sellerVerified: 'ads.txt: seller line verified.',
  placeholderAccepted: 'ads.txt: ads disabled; placeholder accepted.',
});

/** Resolve the ads.txt path: `ADS_TXT_PATH` when set, otherwise `../dist/ads.txt`. */
function resolveAdsTxtPath(env) {
  const override = env.ADS_TXT_PATH;
  if (override !== undefined && override !== '') return path.resolve(override);
  return fileURLToPath(new URL('../dist/ads.txt', import.meta.url));
}

/** Extract the non-comment, non-empty, trimmed seller records from ads.txt content. */
function sellerLines(content) {
  return content
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter((line) => line.length > 0);
}

/** True when one line carries exactly the expected AdSense seller fields. */
function isSellerLine(line, expectedFields) {
  const fields = line.split(',').map((field) => field.trim());
  return (
    fields.length === expectedFields.length &&
    fields.every((field, index) => field === expectedFields[index])
  );
}

/** Validate the configured client; throws the pinned stderr message on failure. */
function validateClient(env, enabled) {
  const raw = env.VITE_ADSENSE_CLIENT ?? '';
  if (raw === '') {
    if (enabled) throw new Error(MESSAGES.clientRequired);
    return null;
  }
  if (!CLIENT_PATTERN.test(raw)) throw new Error(MESSAGES.clientInvalid(raw));
  return raw;
}

/** Run the gate. Returns the process exit code (0 pass, 1 fail). */
export function checkAdsTxt(env) {
  const enabled = env.VITE_ADS_ENABLED === 'true';
  const client = validateClient(env, enabled);
  const adsTxtPath = resolveAdsTxtPath(env);

  let content;
  try {
    content = readFileSync(adsTxtPath, 'utf8');
  } catch {
    console.error(MESSAGES.readFailed(adsTxtPath));
    return 1;
  }

  if (!enabled) {
    console.log(MESSAGES.placeholderAccepted);
    return 0;
  }

  const digits = client.slice('ca-pub-'.length);
  const expectedFields = ['google.com', `pub-${digits}`, 'DIRECT', CERTIFICATION_AUTHORITY_ID];
  if (!sellerLines(content).some((line) => isSellerLine(line, expectedFields))) {
    console.error(MESSAGES.sellerMissing(client));
    return 1;
  }
  console.log(MESSAGES.sellerVerified);
  return 0;
}

function main() {
  try {
    process.exitCode = checkAdsTxt(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] === undefined ? '' : path.resolve(process.argv[1]);
if (invokedPath === fileURLToPath(import.meta.url)) {
  main();
}
