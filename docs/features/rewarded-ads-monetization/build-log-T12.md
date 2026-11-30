# Build log — T12 — Static assets, legal/info pages, `ads.txt` build gate, compose env

Task: T12 (2026-11-30)
Files changed (all within `files_owned`; nothing else touched):
`src/frontend/public/ads.txt`, `src/frontend/public/privacy.html`,
`src/frontend/public/cookies.html`, `src/frontend/public/terms.html`,
`src/frontend/public/about.html`, `src/frontend/public/how-to-play.html`,
`src/frontend/public/help.html`, `src/frontend/scripts/check-ads-txt.mjs`,
`src/frontend/src/build/check-ads-txt.test.ts`,
`src/frontend/src/build/vercel-config.test.ts`,
`src/frontend/src/docs/legal-pages.test.ts`, `src/frontend/vercel.json`,
`src/frontend/package.json`, `compose.yaml`, plus this log.

Sketch (≤5 lines):
1. `public/ads.txt`: comment-only placeholder (no active seller line) that Vite copies to `dist/`.
2. Six self-contained static pages with pinned headings/cross-links; `help.html` is the script-free, PII-free `Reward not confirmed — what to do` route with retry/keep-tab-open guidance, what-to-include, never-a-password and the GitHub Issues contact.
3. `scripts/check-ads-txt.mjs`: validates a non-empty `VITE_ADSENSE_CLIENT` in every mode, requires the exact AdSense seller line when `VITE_ADS_ENABLED=true`, accepts the placeholder when disabled, `ADS_TXT_PATH` seam, pinned stderr and exit 1; wired after Vite + bundle budget.
4. `vercel.json`: SPA rewrite excludes `/assets/`, `/ads.txt` and `*.html`; cache headers unchanged. Compose passes the five config names with safe defaults (five lines, no service/port/image change).
5. Subprocess checker tests, rewrite-behaviour tests and legal-page content/link/safety tests; run lint, typecheck, targeted tests, dark/enabled/invalid-client builds, and coverage.

What changed & why:
- **`ads.txt` (AC-23).** Comment-only placeholder; every non-empty line is a `#` comment, so no ad seller is authorized. The owner replaces it with the real AdSense line before enabling ads (Q-5).
- **Build gate (AC-23).** `scripts/check-ads-txt.mjs` runs after `vite build` and `check-bundle-budget.mjs`. It treats ads as enabled only for the exact string `true` (mirrors `loadAdsConfig`), validates a non-empty `VITE_ADSENSE_CLIENT` as `^ca-pub-\d{16}$` even when disabled, requires the exact four-field line `google.com, pub-<digits>, DIRECT, f08c47fec0942fa0` when enabled, and fails the build with the pinned messages:
  - enabled placeholder/mismatch → stderr `ads.txt: missing matching seller line for <ca-pub client>`, exit 1;
  - malformed/required client → stderr naming `VITE_ADSENSE_CLIENT`, exit 1;
  - disabled placeholder → stdout `ads.txt: ads disabled; placeholder accepted.`, exit 0.
  A missing/unreadable `ads.txt` fails even while disabled, because the static `/ads.txt` asset is part of the served contract.
- **Vercel delivery (AC-23/AC-24).** Rewrite source becomes `/((?!assets/|ads\.txt$|.*\.html$).*)`, so `ads.txt` and the six `.html` pages are served as files instead of the SPA shell. The three existing `Cache-Control` header rules are unchanged (no caching loosened).
- **Legal/info pages (AC-24).** `privacy.html`, `cookies.html`, `terms.html`, `about.html`, `how-to-play.html`, `help.html` each carry the required h1/h2 sections, share a nav cross-linking About/How-to-play/Privacy/Cookies/Terms/Help, and are fully standalone (inline style only). `help.html` pins the exact `Reward not confirmed — what to do` heading, the retry/keep-tab-open guidance, what to include (account email/username, approximate time), “Never include your password…”, and the owner-editable `https://github.com/raultorres2603/CubeClicker/issues` route; it is explicitly not the donation page and contains no scripts, forms or inline handlers.
- **Compose env (AC-29).** `compose.yaml` adds exactly five environment lines: backend `AD_REWARD_ENABLED=false`; frontend `VITE_ADS_ENABLED=false`, `VITE_ADSENSE_CLIENT=` (empty), `VITE_AD_PROVIDER=fake`, `VITE_SUPPORT_URL=` (empty). No service, port, image, volume, healthcheck or Dockerfile change; `compose.smoke.yaml`, both Dockerfiles and `src/backend/src/server.ts` are untouched.

Decisions:
- The checker validates the client **before** reading the file, so a typo cannot survive a dark build and surface only when ads are switched on (AC-23/F10); the enabled-empty case uses `ads.txt: VITE_ADSENSE_CLIENT is required when VITE_ADS_ENABLED=true`.
- `ADS_TXT_PATH` (non-empty) wins and is `path.resolve`d; the default is `../dist/ads.txt` resolved from the script URL, never `cwd`, matching `check-bundle-budget.mjs`.
- Seller-line matching strips `#` comments and surrounding whitespace, splits on commas and compares the four trimmed fields exactly, so the required values are exact while incidental spacing cannot break a valid file.
- The checker is verified by real subprocess execution (spec AC-23), not by importing it; the test also pins the `build` script wiring and that the committed placeholder stays comment-only.
- The legal copy is a product draft; a visible “not reviewed by legal counsel” note is included on privacy/cookies/terms. Owner/legal review remains Q-6.
- No dependency, lockfile, App/UI, session, backend or protocol change; the feature stays dark.

## Evidence (raw)

### 1. `npm run lint` (repo root) → exit 0

```
> lint
> eslint .

LINT_EXIT:0
```

### 2. `npm run typecheck -w @cubeclicker/frontend` → exit 0 (extra gate)

```
> typecheck
> tsc --noEmit

TYPECHECK_EXIT:0
```

### 3. `npm test -w @cubeclicker/frontend -- src/build/check-ads-txt.test.ts src/build/vercel-config.test.ts src/docs/legal-pages.test.ts` → exit 0, 3 files / 23 tests

```
> test
> vitest run src/build/check-ads-txt.test.ts src/build/vercel-config.test.ts src/docs/legal-pages.test.ts

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend

 ✓ src/build/vercel-config.test.ts (5 tests) 3ms
 ✓ src/docs/legal-pages.test.ts (7 tests) 4ms
 ✓ src/build/check-ads-txt.test.ts (11 tests) 318ms

 Test Files  3 passed (3)
      Tests  23 passed (23)
   Start at  08:48:56
   Duration  564ms (transform 75ms, setup 0ms, collect 93ms, tests 325ms, environment 0ms, prepare 183ms)

TEST_EXIT:0
```

### 4. `grep` compose for the five names → five safe defaults, `git diff` = 5 insertions

```
$ grep -nE 'AD_REWARD_ENABLED|VITE_ADS_ENABLED|VITE_ADSENSE_CLIENT|VITE_AD_PROVIDER|VITE_SUPPORT_URL' compose.yaml
54:      AD_REWARD_ENABLED: "${AD_REWARD_ENABLED:-false}"
89:      VITE_ADS_ENABLED: "${VITE_ADS_ENABLED:-false}"
90:      VITE_ADSENSE_CLIENT: "${VITE_ADSENSE_CLIENT:-}"
91:      VITE_AD_PROVIDER: "${VITE_AD_PROVIDER:-fake}"
92:      VITE_SUPPORT_URL: "${VITE_SUPPORT_URL:-}"
GREP_EXIT:0

$ git diff --stat compose.yaml
 compose.yaml | 5 +++++
 1 file changed, 5 insertions(+)
```

`git status` shows `compose.smoke.yaml`, `src/backend/Dockerfile`, `src/frontend/Dockerfile`,
`src/backend/src/server.ts` and `package-lock.json` unchanged; no new service/port/image.

### 5. `npm run build -w @cubeclicker/frontend` (dark default) → exit 0, `Bundle budget OK`, placeholder accepted

```
> build
> vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs

✓ built in 1.51s
entry index assets/index-RDZIub5A.js raw=118097 gzip=35740
initial files=2 raw=339796 gzip=104696 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1033929 gzip=289307 budget=300000

Bundle budget OK.
ads.txt: ads disabled; placeholder accepted.

BUILD_EXIT:0
```

`dist/` contains `ads.txt`, `privacy.html`, `cookies.html`, `terms.html`, `about.html`,
`how-to-play.html` and `help.html`.

### 6. Deliberate enabled build on the placeholder → exit 1 with the pinned stderr

`VITE_ADS_ENABLED=true VITE_ADSENSE_CLIENT=ca-pub-1234567890123456 npm run build -w @cubeclicker/frontend`

```
Bundle budget OK.
ads.txt: missing matching seller line for ca-pub-1234567890123456
npm error Lifecycle script `build` failed with error:
npm error code 1
...
ENABLED_BUILD_EXIT:1
```

### 7. Disabled-invalid client → exit 1 naming `VITE_ADSENSE_CLIENT`

`VITE_ADS_ENABLED=false VITE_ADSENSE_CLIENT=bad npm run build -w @cubeclicker/frontend`

```
Bundle budget OK.
ads.txt: VITE_ADSENSE_CLIENT must match ^ca-pub-\d{16}$; received "bad"
npm error Lifecycle script `build` failed with error:
npm error code 1
...
INVALID_CLIENT_BUILD_EXIT:1
```

### 8. Dark build restored after the negative cases → exit 0

```
Bundle budget OK.
ads.txt: ads disabled; placeholder accepted.

DARK_BUILD_EXIT:0
```

### 9. `npm run coverage -w @cubeclicker/frontend -- --coverage.reportsDirectory=coverage-T12` → exit 0, thresholds green

```
> coverage
> vitest run --coverage --coverage.reportsDirectory=coverage-T12

 Test Files  95 passed (95)
      Tests  3173 passed (3173)
All files          |   97.34 |    96.96 |   98.77 |   97.34 |

COVERAGE_EXIT:0
```

No new coverage exclusions; `vitest.config.ts` is unchanged (existing composition-root exclusions only).
The text reporter writes no `coverage-T12` directory, so no other coverage directories were touched.

Final re-run after a comment-only cleanup in `check-ads-txt.mjs`: `npm run lint` exit 0, the
targeted suite again 3 files / 23 tests passed, and the dark build exit 0 with
`Bundle budget OK.` and `ads.txt: ads disabled; placeholder accepted.` (same output as above).

## Acceptance audit

- **AC-23 — `ads.txt` served at the root and gated by the build** → met for T12 scope: `src/frontend/public/ads.txt` is comment-only (pinned by test); the build script runs `node scripts/check-ads-txt.mjs` after Vite + bundle budget; enabled+placeholder and enabled+mismatch exit 1 with `ads.txt: missing matching seller line for ca-pub-1234567890123456`; disabled-invalid client exits 1 naming `VITE_ADSENSE_CLIENT`; disabled placeholder exits 0; checker is exercised as a real subprocess with the `ADS_TXT_PATH` seam; `vercel.json` excludes `/ads.txt` and `.html`; dark build and restored dark build exit 0 with `Bundle budget OK`. Deferred: the deployed smoke asset checks are T13 (dependency T12 → T13).
- **AC-24 — Legal and information pages** → met for T12 scope: all six pages exist with the exact required h1/h2 headings, pinned internal nav links (About/How-to-play linked from privacy/terms and each other, everything links Help), privacy/terms content and contact route, and the help page's pinned heading/guidance/contact route with no scripts, forms, inline handlers or `javascript:` URLs. Deferred: the panel's privacy/cookies/terms links and failed/expired `Get help` link are T9/T11, and the deployed smoke fetch is T13.
- **AC-29 (compose env half)** → met: exactly five added environment lines with safe defaults; `git diff` is limited to those lines; no new service, port, image, secret, health signal or WebSocket endpoint; `compose.smoke.yaml`, Dockerfiles and `server.ts` unchanged.
- **Dark-launch constraint** → met: no real ad network, no real AdSense seller line, no script in any committed page, no ad request; feature remains disabled by default.

## Deviations from spec

None. The checker additionally fails a missing/unreadable `ads.txt` even while disabled (a fail-closed guard for the served static asset; no spec behavior is weakened).

## Owner actions recorded (not performed here)

- Replace `public/ads.txt` with the approved AdSense seller line before setting `VITE_ADS_ENABLED=true` (Q-5).
- Set `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER=adsense` and `VITE_SUPPORT_URL` for the build, and `AD_REWARD_ENABLED=true` in the Render dashboard when ready (Q-2/Q-3).
- Legal review of the six pages and the general-audience/COPPA/GDPR-K posture (Q-6); the contact route is owner-editable.
