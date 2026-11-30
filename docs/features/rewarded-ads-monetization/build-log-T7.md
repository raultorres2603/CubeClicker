# Build log — T7 — Frontend ads config, provider seam, consent

Task: T7 (2026-11-30)
Files changed (all new; no edits outside `files_owned`):
`src/frontend/src/ads/config.ts`, `config.test.ts`, `provider.ts`, `provider.test.ts`, `callback-matrix.test.ts`, `fake-provider.ts`, `fake-provider.test.ts`, `adsense.ts`, `adsense.test.ts`, `provider-selection.test.ts`, `consent.ts`, `consent.test.ts`, plus this log.

Sketch (≤5 lines):
1. `config.ts`: pure `loadAdsConfig(env, { dev })` — dark default, strict `'true'`, `ca-pub-\d{16}`, fake/adsense with production-fake rejection, HTTPS-only donation URL.
2. `provider.ts`: closed `AdBreakStatus` union, `AdProvider`/`AdRewardedHandlers`, and `createAdPlacement` guards for reward-offer-once, exact callback order, single claim trigger and once-per-placement terminals.
3. `fake-provider.ts`: deterministic 11-mode fake with the pinned mode→status map and an interruption hook; `adsense.ts`: lazy injected script loader/global, dev-only test attribute, one-time `adConfig`, `adBreak` reward placement, `onInterruption`.
4. `consent.ts`: TCF v2 `__tcfapi` gate (`addEventListener`/`ping`/`getTCData`) with absent/denied/accepted/`gdprApplies:false`/timeout/error/change-event handling plus a fake gate.
5. Tests per module + a full AC-9 callback matrix through the fake; run lint, typecheck, targeted tests, workspace coverage, frontend build.

What changed & why:
- Added the five-value frontend ads config resolver (spec AC-1 frontend half, AC-22 URL validation). It is pure, reads no global by default, and fails closed: ads are dark unless `VITE_ADS_ENABLED` is exactly `'true'`; a non-empty `VITE_ADSENSE_CLIENT` must match `^ca-pub-\d{16}$` in every mode and is required when enabled; `VITE_AD_PROVIDER` accepts exactly `fake|adsense` (default `fake`) and must be `adsense` for an enabled production build; `VITE_SUPPORT_URL` resolves to an absolute HTTPS URL with a host or `null`.
- Added the provider seam and the shared placement-callback guard (AC-9, AC-12). `onRewardAvailable(showAd)` fires at most once; `viewed()`/`done('viewed')` fire `onViewed()` then `onDone('viewed')`; dismissal fires `onDismissed()` then `onDone('dismissed')`; every other terminal status fires only `onDone(status)`; `onError(reason)` always precedes `onDone`; no callback runs after the first terminal.
- Added the network-free `FakeAdProvider` (dev/test default, `viewed` mode) implementing every documented mode, with the optional `onInterruption` hook only while an ad plays.
- Added the owner-opt-in `AdSenseAdProvider` (AC-10): the external script is inserted exactly once and only from `init()`, with `?client=<ca-pub-id>` and `data-adbreak-test="on"` only for `dev: true`; `adConfig({ sound: 'on', preloadAdBreaks: 'auto' })` runs once; `adBreak({ type: 'reward', name: 'daily_free_lootbox', … })` translates AdSense callbacks through the shared guard; `showAdFn` is only handed to `onRewardAvailable`; `beforeAd`/`afterAd`/`adBreakDone` drive `onInterruption`. Loader and `window` surface are injectable; tests make no network request.
- Added the production TCF v2 consent gate (AC-11): `addEventListener` subscription once, `ping` then `getTCData`; no `__tcfapi` → `false`; `gdprApplies === false` → `true`; otherwise a non-empty `tcString` plus purposes 1/2 (3/4 when `requirePersonalized`); timeout/API error → `false`; consent-change events can settle an in-flight query and are re-read on the next call. No backend secret or new config value. `createFakeConsentGate` is the test double; the future panel must `await ensureConsent()` before `provider.init()` (wired by T9/T11, not here).
- Ships dark and unwired: nothing imports these modules yet, so no user-facing behavior, bundle graph or env value changes. No new dependency, no network call, no real ad request.

Decisions:
- `loadAdsConfig(env, options)` takes `{ dev: boolean }` with the production-safe default `dev: false` when options are omitted; `App` (T11) will pass `import.meta.env.DEV`.
- `VITE_ADS_ENABLED` is matched without trimming (only the exact string `'true'` enables), mirroring the perf-overlay strictness; `VITE_ADSENSE_CLIENT` and `VITE_AD_PROVIDER` are also matched exactly (no whitespace coercion), while `VITE_SUPPORT_URL` is trimmed before URL parsing so an accidental surrounding space does not discard a valid HTTPS link.
- A non-empty client and a non-empty provider are validated even while ads are disabled, so a typo fails the dark build instead of surfacing only when the owner enables ads (consistent with T12's checker requiring a valid client while disabled).
- `AdBreakStatus` is derived from the exported `AD_BREAK_STATUSES` tuple so the runtime list and the type cannot drift; the order is exactly the AC-9 order.
- `createAdPlacement` centralizes the AC-9 matrix for both adapters, including the AdSense edge case where `adBreakDone` arrives after `adViewed`/`adDismissed` (the later terminal is ignored). `onDone('viewed')`/`onDone('dismissed')` route through the matching callback so an adapter that only sees the terminal SDK status still produces the pinned order.
- The AdSense adapter captures `adBreak` after a successful `init()` and memoizes `init()` (one script, one `adConfig`); a script/`adConfig` failure resolves `false` and a later `showRewarded` emits `onError('script')` + `onDone('notReady')`. `adBreakDone` maps the documented AdSense break statuses to the closed union and maps anything unknown/missing to `other`.
- The consent gate denies unless a CMP is present; the change listener is registered once per gate and is not removed (the gate lives for the page), so repeated `ensureConsent()` calls cannot stack handlers.
- Test seams are constructor/option parameters (`loadScript`, `global`, `tcfapi`), not environment reads; the only production global read is `window.__tcfapi`/`window` at call time (SSR-safe `typeof` guards).

## Evidence (raw)

### 1. `npm run lint` (repo root) → exit 0

```
> lint
> eslint .

LINT_EXIT:0
```

### 2. `npm run typecheck -w @cubeclicker/frontend` → exit 0

```
> typecheck
> tsc --noEmit

TYPECHECK_EXIT:0
```

### 3. `npm test -w @cubeclicker/frontend -- src/ads/config.test.ts src/ads/provider.test.ts src/ads/callback-matrix.test.ts src/ads/fake-provider.test.ts src/ads/adsense.test.ts src/ads/provider-selection.test.ts src/ads/consent.test.ts` → exit 0, 7 files / 118 tests

```
> test
> vitest run src/ads/config.test.ts src/ads/provider.test.ts src/ads/callback-matrix.test.ts src/ads/fake-provider.test.ts src/ads/adsense.test.ts src/ads/provider-selection.test.ts src/ads/consent.test.ts

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend

 ✓ src/ads/provider-selection.test.ts (7 tests) 3ms
 ✓ src/ads/provider.test.ts (13 tests) 4ms
 ✓ src/ads/callback-matrix.test.ts (6 tests) 3ms
 ✓ src/ads/config.test.ts (27 tests) 5ms
 ✓ src/ads/fake-provider.test.ts (10 tests) 7ms
 ✓ src/ads/consent.test.ts (30 tests) 9ms
 ✓ src/ads/adsense.test.ts (25 tests) 25ms

 Test Files  7 passed (7)
      Tests  118 passed (118)
   Start at  08:07:25
   Duration  666ms (transform 188ms, setup 0ms, collect 295ms, tests 57ms, environment 762ms, prepare 474ms)

TEST_EXIT:0
```

### 4. `npm run coverage -w @cubeclicker/frontend -- --coverage.reportsDirectory=coverage-T7` → exit 0, thresholds green

Whole frontend suite (unfiltered) ran under coverage: 90 files / 3,079 tests passed. V8 text report (`reporter: ['text']`, so no report directory is emitted; no other coverage directory was touched or deleted):

```
 Test Files  90 passed (90)
      Tests  3079 passed (3079)
   Start at  08:06:50
   Duration  6.76s (transform 9.31s, setup 0ms, collect 30.32s, tests 30.59s, environment 17.40s, prepare 9.29s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.34 |    96.82 |   98.69 |   97.34 |
 src/ads           |     100 |    96.55 |     100 |     100 |
  adsense.ts       |     100 |       98 |     100 |     100 | 152
  config.ts        |     100 |      100 |     100 |     100 |
  consent.ts       |     100 |     92.3 |     100 |     100 | ...21,165,177,189
  fake-provider.ts |     100 |    96.96 |     100 |     100 | 148
  provider.ts      |     100 |      100 |     100 |     100 |
COVERAGE_EXIT:0
```

No `ERROR: Coverage` line; all four thresholds (≥80 statements/branches/functions/lines) pass. The only uncovered branches are defensive/SSR guards (`typeof window === 'undefined'` in `adsense.ts`/`consent.ts`), the already-settled guards after a late CMP callback, and the idempotent interruption no-op; there is no new exclusion in `vitest.config.ts` (existing composition-root exclusions remain).

### 5. `npm run build -w @cubeclicker/frontend` → exit 0, `Bundle budget OK`

```
> build
> vite build && node scripts/check-bundle-budget.mjs

vite v7.3.7 building client environment for production...
transforming...
✓ 117 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.49 kB │ gzip:   0.30 kB
dist/.vite/manifest.json                               1.37 kB │ gzip:   0.38 kB
dist/assets/index-laKoxB0N.css                        45.63 kB │ gzip:   8.21 kB
dist/assets/cursor-ship-DEezKNA8.js                    8.41 kB │ gzip:   2.74 kB
dist/assets/SpaceshipCustomizationPanel-CmnlGbZ3.js   17.90 kB │ gzip:   6.38 kB
dist/assets/browser-env-CNhhLkCm.js                   57.26 kB │ gzip:  20.84 kB
dist/assets/index-ZVAaZxbF.js                        112.10 kB │ gzip:  33.88 kB
dist/assets/react-BYqCGoBQ.js                        221.70 kB │ gzip:  68.96 kB
dist/assets/three-Ddozhxko.js                        610.56 kB │ gzip: 154.65 kB
✓ built in 1.51s
entry index assets/index-ZVAaZxbF.js raw=112100 gzip=33877
initial files=2 raw=333799 gzip=102833 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1027932 gzip=287443 budget=300000
chunk SpaceshipCustomizationPanel assets/SpaceshipCustomizationPanel-CmnlGbZ3.js raw=17903 gzip=6383 initial=false
chunk browser-env assets/browser-env-CNhhLkCm.js raw=57261 gzip=20844 initial=false
chunk cursor-ship assets/cursor-ship-DEezKNA8.js raw=8406 gzip=2736 initial=false
chunk index assets/index-ZVAaZxbF.js raw=112100 gzip=33877 initial=true
chunk react assets/react-BYqCGoBQ.js raw=221699 gzip=68956 initial=true
chunk three assets/three-Ddozhxko.js raw=610563 gzip=154647 initial=false

Bundle budget OK.
BUILD_EXIT:0
```

The five new modules are not imported by the current entry (wiring is T9/T11), so the shipped bundle is unchanged by T7; the measured initial/total gzip are the same as the pre-T7 build.

## Test coverage map (unit + integration tier)

- `config.test.ts` (unit, 27): dark default in dev/production and with omitted options; exact-`'true'` matrix (`'1'`, `'TRUE'`, `'yes'`, `' true '`, boolean/number); client required/malformed/valid-while-disabled/non-string; provider default/empty/explicit/production-fake rejection/unknown values; support URL valid/trimmed/missing/empty/`javascript:`/`http:`/relative/scheme-only/unparseable; combined config and support-when-disabled.
- `provider.test.ts` (unit, 13): runtime union order; reward offer once and ignored after settle; `viewed`/`dismissed` order; all eight non-view/dismiss terminal statuses fire `onDone` only; terminal callbacks once (viewed, dismissed, done); `onError` before `onDone` and only once; API failure pair.
- `callback-matrix.test.ts` (integration through the real `FakeAdProvider`, 6): unavailable init false with no callbacks; show-before-ready pair; the full mode→ordered-event matrix; `onViewed` count 1 only for viewed; duplicate `showAd` runs one terminal sequence; two placements get independent sequences.
- `fake-provider.test.ts` (unit, 10): mode list; default `viewed`; every mode's init/ready/event map; init idempotence; pre-ready and post-unavailable failure pairs; `showAd` idempotence; interruption only while viewed/dismissed play and never for no-fill/error/timeout/not-ready.
- `adsense.test.ts` (integration with injected loader/global, jsdom for the real loader, 25): nothing before init; exact script URL/`testMode`; production no test attribute; `adConfig` exact options and once; memoized init; loader rejection/missing `adConfig`/missing `adBreak`/throwing `adConfig` → false; pre-init and failed-init placement failures; exact `adBreak` reward shape; `showAdFn` only after `beforeReward` and never auto-invoked; view/dismiss translation; all terminal break-status mappings; `adBreak` throw; interruption dedupe; `mapAdSenseBreakStatus` table; default loader inserts one async script with the dev-only attribute, resolves on load, rejects with the pinned message on error; full provider+jsdom-head load path.
- `provider-selection.test.ts` (integration of resolver with mode, 7): dev fake default, explicit adsense opt-in, dark fake; production explicit/default fake rejection with the exact message; production adsense accepted; shipped dark build.
- `consent.test.ts` (integration through the real gate with a fake CMP, jsdom, 30): pure evaluation (missing data, `gdprApplies:false`, TC string required, purposes 1/2, 3/4 option); absent `__tcfapi`/non-function/window default; ping-only gdpr-false; accepted/denied/no-TC-string; ping failure/throw, getTCData failure/throw; subscription failure tolerated; timeout waiting for ping and for getTCData; change-event settlement (denial, consent, gdpr-false, incomplete ignored); re-read after change; concurrent callers share one query and one subscription; fake gate.

No banned matchers were used: every assertion compares exact strings, exact objects/arrays, exact booleans/numbers, or `toHaveBeenCalledWith`-free captured callback data; there is no `expect.anything()`/`any`/`objectContaining`/snapshot-only/assertion-free test. Every test can fail on a real regression of the module it names.

## Acceptance audit

- **AC-1 (frontend config)** → met: `loadAdsConfig({}, { dev: true })` returns exactly `{ enabled: false, client: null, provider: 'fake', supportUrl: null }`; only exact `'true'` enables; client regex + required-when-enabled errors name `VITE_ADSENSE_CLIENT`; provider set is exactly `fake|adsense` with `fake` default and production fake rejection naming `VITE_AD_PROVIDER`; valid HTTPS support URL or `null`. Evidence: `config.test.ts`, `provider-selection.test.ts`. The backend flag half is T1 (already recorded).
- **AC-9 (contract/status union/callback matrix)** → met: exact `AD_BREAK_STATUSES` union incl. `viewed`/`dismissed`; `AdProvider` `init`/`isReady`/`showRewarded(handlers)`; pinned order for init failure, pre-ready, `adBreak` throw, availability, completion, dismissal and all non-reward statuses; `onViewed` is the only completion/claim callback; each terminal fires once per placement. Evidence: `provider.test.ts`, `callback-matrix.test.ts`, `fake-provider.test.ts`, `adsense.test.ts`.
- **AC-10 (lazy, owner-opt-in AdSense adapter)** → met: selected only by config `adsense`; exactly one script inserted only from `init()` with the exact `?client=<ca-pub-id>` URL; `data-adbreak-test="on"` only for `dev: true`; one `adConfig({ sound: 'on', preloadAdBreaks: 'auto' })`; exact `adBreak({ type: 'reward', name: 'daily_free_lootbox', … })`; `showAdFn` only reaches `onRewardAvailable`; injected loader/global means no network in tests; no npm dependency.
- **AC-11 (consent before any script/request)** → met for the T7 half: production TCF v2 adapter calls `addEventListener` once, `ping` then `getTCData`; absent → `false`; `gdprApplies === false` → `true`; otherwise non-empty `tcString` + purposes 1/2 (3/4 when personalized is required); timeout/API error → `false`; consent changes are observed and re-evaluated; default unconfigured gate is `false`; fake gate available. The panel-ordering assertion (`ensureConsent()` before `init()`, no script on denial) belongs to T9/T11 wiring and is documented here, not implemented.
- Verify gate: lint, frontend typecheck, the seven targeted test files (118 tests), frontend coverage (all thresholds ≥80, `src/ads` 100/96.55/100/100) and the frontend build (`Bundle budget OK`) all exit 0.

## Deviations from spec

None. T7 ships dark and unwired as required; no `App.tsx`, session, UI, protocol, backend, compose, package or config file was touched, and no new dependency, env value, secret or real ad network request was introduced. Documentation beyond this log is deferred to T14 (T7 has no user-facing behavior/config change); `docs/features/README.md` is untouched (orchestrator-owned). Nothing was committed or pushed; the working tree also contains concurrent T2/T4/T6/T8 edits that are not T7's.
