# Build log — T11 — App, HUD and PerfOverlay wiring

Task: T11 (2026-11-30)
Files changed (only `files_owned` + this log):
`src/frontend/src/App.tsx`, `src/frontend/src/App.test.tsx`,
`src/frontend/src/ui/Hud.tsx`, `src/frontend/src/ui/Hud.test.tsx`,
`src/frontend/src/ui/PerfOverlay.tsx`, `src/frontend/src/ui/PerfOverlay.test.tsx`,
plus `docs/features/rewarded-ads-monetization/build-log-T11.md`.

Sketch (≤5 lines):
1. `App`: resolve `loadAdsConfig(import.meta.env, { dev: import.meta.env.DEV })` once, create the configured `fake`/`adsense` provider with `onInterruption = session.setAdInterruption`, and own the shared `AdMetricsRecorder` and free-lootbox open state.
2. Gate the toggle: ads enabled + welcomed + (guest, or account whose session snapshot carries the placement `adReward`); render the lazy `DeferredFreeLootboxPanel` while open with the session `adClaim`/`adReward`, the guest `onSignIn = AuthGate.backToLogin`, and the pinned `flag` reason on an account without `adReward`.
3. `Hud`: optional validated `SupportLink` (`hud-support`), independent of ads.
4. `PerfOverlay`: optional sixth `Ads` row from a shared `AdMetrics` snapshot on the existing 250 ms stats poll; unchanged five-row markup without counters, and the component still mounts only behind `VITE_PERF_OVERLAY`.
5. Pin the wiring with App/HUD/PerfOverlay tests, then run lint/typecheck/tests/coverage/build and measure the Q-4 bundle.

What changed & why:
- **App configuration and provider (AC-1 consumer, AC-12).** `resolveAdsConfig()` reads Vite's `import.meta.env` with `{ dev: import.meta.env.DEV }`; the shipped default is dark (`enabled: false`, `client: null`, `provider: 'fake'`, `supportUrl: null`). `createConfiguredAdProvider(config, session, dev)` returns `AdSenseAdProvider` only for an enabled `adsense` config with a non-null validated client, and `FakeAdProvider` otherwise; both receive `onInterruption(active) => session.setAdInterruption?.(active)`. No provider exists while ads are disabled, so no consent/init/adBreak/script/claim path exists (AC-2).
- **Entry gating and flag mismatch (AC-3, AC-4, AC-15, AC-34).** `freeLootboxEligible = adsConfig.enabled && adProvider !== null && welcomed && (mode === 'guest' || (mode === 'account' && adReward !== null))`. A guest sees the entry/`Sign in` gate; an account sees the entry only when the session adopted the placement `adReward`; a frontend-on/backend-off account sees no entry, and an already-open panel (guest opened it, then the account rejoined without `adReward`) receives `unavailableReason='flag'` → `Ad rewards are unavailable right now` with no `Watch ad`. The open state survives the sign-in hand-off because `onSignIn` is `AuthGate.backToLogin` and App does not close the panel.
- **Panel wiring (AC-12, AC-22, AC-26, AC-32).** App passes `mode`, the session `adReward`/`adClaim`, `adsConfig`, the provider, the shared recorder, `adsConfig.supportUrl`, `reducedMotion`, `onClaim` → `session.claimAdReward(claimId)`, `onSignIn` → `gate.backToLogin`, and `onClose`. The panel remains presentation-only; the session persists/sends the panel-created claim id.
- **HUD donation link (AC-22).** `Hud` accepts `supportUrl?: string | null` and renders one validated `SupportLink` with `class="hud-support"` after `.hud-grid`. It renders nothing for unset/empty/invalid URLs and is independent of `adsConfig.enabled`, so the link is visible when ads are off.
- **PerfOverlay Ads row (AC-26).** `PerfOverlay` accepts optional `adMetrics?: AdMetrics`; when supplied it reads `snapshot()` on mount and on every existing 250 ms stats poll and renders a sixth row via `formatAdMetricsRow()`: `Ads open <n> req <n> view <n> dismiss <n> claim <attempt>/<success>/<cooldown>/<error>`. Without `adMetrics` the original five-row markup is byte-identical; the component still only mounts when `isPerfOverlayEnabled()` is true, so with `VITE_PERF_OVERLAY` unset there is no overlay, row or interval.
- **Tests.** `App.test.tsx` adds 9 wiring tests (dark default, HUD donation while dark, guest gate + `backToLogin`, account panel, hidden account entry, open-panel flag copy, full watched-ad claim through the session with the provider interruption hook, fake factory, AdSense selection) and updates the existing dev-overlay assertion to the six-row text. `Hud.test.tsx` adds 3 donation cases. `PerfOverlay.test.tsx` adds the five-row-without-metrics case, the sixth-row/refresh case, the no-extra-interval assertion and two formatter cases.

Decisions:
- The resolved config is `useState` state (one synchronous read per mount) so tests can stub `import.meta.env` per render; the provider and recorder are also created once and stay stable.
- `resolveAdsConfig` and `createConfiguredAdProvider` are exported pure helpers in `App.tsx` so the provider-selection/interruption wiring is directly testable without reaching into React internals. The config is not caught: an invalid enabled build throws at render, while the T12 `ads.txt`/client build gates fail the build first.
- The `Ads` row is a single compact monospace line; it reuses the stats poll instead of adding a third timer. `breakDone`/per-status counts remain available in the recorder snapshot for a future overlay expansion; AC-26 only pins the row's existence and source.
- `Hud` places the donation anchor outside `.hud-grid`, so the HUD's minimized state still shows it; no CSS change was made (not owned by T11).
- No real ads: the fake provider is the dev/test default, and the AdSense adapter is constructed only for an enabled owner-opt-in config; its script is never loaded at mount.
- No commit/push per the brief; the working tree keeps the earlier T1–T12 batch for the orchestrator.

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

### 3. Targeted tests → exit 0, 3 files / 107 tests

Command (exactly the tasks.md verify list):

```
npm test -w @cubeclicker/frontend -- src/App.test.tsx src/ui/Hud.test.tsx src/ui/PerfOverlay.test.tsx
```

```
 ✓ src/ui/PerfOverlay.test.tsx (9 tests) 98ms
 ✓ src/ui/Hud.test.tsx (27 tests) 176ms
 ✓ src/App.test.tsx (71 tests) 1405ms

 Test Files  3 passed (3)
      Tests  107 passed (107)
   Start at  09:27:52
   Duration  2.52s (transform 525ms, setup 0ms, collect 876ms, tests 1.68s, environment 1.08s, prepare 182ms)

TEST_EXIT:0
```

The jsdom `HTMLCanvasElement.getContext` / WebGL stderr lines are the pre-existing React-residual noise from the canvas mock, not failures.

### 4. Frontend coverage → exit 0, thresholds green

Command:

```
npm run coverage -w @cubeclicker/frontend -- --coverage.reportsDirectory=coverage-T11
```

Whole frontend suite under coverage: 99 files / 3,260 tests passed. The pinned reporter is `['text']`, so no report directory is written.

```
 Test Files  99 passed (99)
      Tests  3260 passed (3260)

 % Coverage report from v8
 -------------------|---------|----------|---------|---------|-------------------
 File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
 -------------------|---------|----------|---------|---------|-------------------
 All files          |   97.41 |    96.75 |   98.61 |   97.41 |

  App.tsx          |   88.16 |    85.28 |   94.11 |   88.16 | ...04-506,528-529
  Hud.tsx          |     100 |      100 |     100 |     100 |
  PerfOverlay.tsx  |   98.76 |      100 |     100 |   98.76 | 109
  SupportLink.tsx  |     100 |      100 |     100 |     100 |
  ...boxToggle.tsx |     100 |      100 |     100 |     100 |
  ...tboxPanel.tsx |   92.72 |    86.66 |     100 |   92.72 | 58-59,64-65

COVERAGE_EXIT:0
```

All four workspace thresholds pass (statements 97.41, branches 96.75, functions 98.61, lines 97.41 ≥ 80). No exclusion was added or changed: `src/frontend/vitest.config.ts` still excludes only the test patterns and the existing composition-root `src/main.tsx`. `PerfOverlay.tsx:109` is the pre-existing RTT `.catch` branch, unrelated to T11.

### 5. `npm run build -w @cubeclicker/frontend` → exit 0, `Bundle budget OK`

```
> vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs

vite v7.3.7 building client environment for production...
transforming...
✓ 128 modules transformed.
dist/assets/FreeLootboxPanel-C3khJMvP.js               9.83 kB │ gzip:   3.65 kB
dist/assets/index-BUEApE-x.js                        126.57 kB │ gzip:  38.34 kB
dist/assets/react-BYqCGoBQ.js                        221.70 kB │ gzip:  68.96 kB
dist/assets/three-Ddozhxko.js                        610.56 kB │ gzip: 154.65 kB
✓ built in 1.51s
entry index assets/index-BUEApE-x.js raw=126570 gzip=38335
initial files=2 raw=348269 gzip=107291 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=7 raw=1052233 gzip=295550 budget=300000
chunk FreeLootboxPanel assets/FreeLootboxPanel-C3khJMvP.js raw=9831 gzip=3646 initial=false
chunk SpaceshipCustomizationPanel assets/SpaceshipCustomizationPanel-BoKFuxGA.js raw=17903 gzip=6386 initial=false
chunk browser-env assets/browser-env-BXKbWGLY.js raw=57261 gzip=20844 initial=false
chunk cursor-ship assets/cursor-ship-Cm4YrbCy.js raw=8406 gzip=2736 initial=false
chunk index assets/index-BUEApE-x.js raw=126570 gzip=38335 initial=true
chunk react assets/react-BYqCGoBQ.js raw=221699 gzip=68956 initial=true
chunk three assets/three-Ddozhxko.js raw=610563 gzip=154647 initial=false

Bundle budget OK.
ads.txt: ads disabled; placeholder accepted.

BUILD_EXIT:0
```

## Q-4 — bundle measurement (`panel` now wired)

Baseline was the T9 measurement (panel not imported by `App`): initial 104,697 / three 154,647 / total 289,309 B gzip. After T11:

| Measure | Before (T9) | After (T11) | Δ | Budget B | Headroom B |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initial | 104,697 | 107,291 | +2,594 | 150,000 | 42,709 |
| Three vendor | 154,647 | 154,647 | 0 | 165,000 | 10,353 |
| Total (all JS) | 289,309 | 295,550 | +6,241 | 300,000 | 4,450 |

The emitted panel chunk is `FreeLootboxPanel-C3khJMvP.js`, raw 9,831 B / gzip 3,646 B, `initial=false`; the initial closure has 2 files (`index`, `react`) and no free-lootbox chunk. Both ceilings are unchanged; the total keeps 4,450 B of headroom (within budget, so no escalation). The new initial code is the ads config/provider adapters/metrics/HUD-link/toggle/deferred-wrapper wiring; the panel stays lazy as required by AC-4/AC-27.

## Test coverage map (unit + integration tier)

- `App.test.tsx` (component/integration through the real shell + lazy panel, 9 new):
  - Dark default: no `Free lootbox`, no `.free-lootbox-panel`, no `adsbygoogle` script, no `claimAdReward`/`setAdInterruption` calls.
  - HUD `Support CubeClicker` link while ads are off: exact href/target/rel/class and one link.
  - Guest: toggle `aria-expanded` false→true, guest copy, no `Watch ad`, exact `gate.getSnapshot()` → `{ view: 'menu', pendingEmail: null, menuDefaultView: 'login' }`, login heading, panel still open.
  - Account with `adReward`: panel renders `Daily free lootbox`, `Available now`, enabled `Watch ad`, `+1 lootbox`/`+1 key`/`+25 coins`, no guest copy.
  - Account without `adReward` (backend off): no toggle/panel.
  - Guest-open panel then account without `adReward`: exact `Ad rewards are unavailable right now`, no `Watch ad`, no guest gate, no toggle.
  - Full claim: TCF `gdprApplies:false` stub → consent → fake provider → confirmation `Watch ad` → one `claimAdReward` with the deterministic claim id and `setAdInterruption` exactly `[[true],[false]]`; TCF command order `['addEventListener','ping']`.
  - Factories: `FakeAdProvider` with the interruption hook; `AdSenseAdProvider` only for enabled adsense; disabled adsense config returns the fake.
  - Existing dev-overlay test now pins the six-row text including `Ads open 0 req 0 view 0 dismiss 0 claim 0/0/0/0`.
- `Hud.test.tsx` (component integration, 3 new): exact full-HUD markup with the `hud-support` anchor after `.hud-grid`; exact outbound-safe attributes/label/one anchor; no link for `undefined`/`null`/empty/whitespace/`javascript:`/`http:`/relative URLs with unchanged markup.
- `PerfOverlay.test.tsx` (component integration, 4 new): five rows and no `Ads` text without `adMetrics`; sixth row with exact `Ads open 1 req 1 view 1 dismiss 0 claim 1/1/0/0`, then `…dismiss 1 claim 1/1/1/1` after the 250 ms poll with exactly two timers; formatter zero/populated snapshots pin the field order and separators.
- Assertions use concrete strings/numbers/objects/arrays/instanceof; no `expect.anything()`/`expect.any()`/`objectContaining`/`arrayContaining`/`stringContaining`/`stringMatching`/`toMatchObject`/snapshot-only/argument-unchecked calls; no weak existential stand-ins.

## Scope audit

`git status --short` for the owned paths shows only the six source/test files (plus this build log):

```
 M src/frontend/src/App.test.tsx
 M src/frontend/src/App.tsx
 M src/frontend/src/ui/Hud.test.tsx
 M src/frontend/src/ui/Hud.tsx
 M src/frontend/src/ui/PerfOverlay.test.tsx
 M src/frontend/src/ui/PerfOverlay.tsx
```

No CSS/panel/session/protocol/backend/T12-static/tasks/status edits belong to T11. The working tree also contains the earlier uncommitted T1–T12 work left for the orchestrator's batch commit; nothing was committed or pushed. Documentation beyond this log (observability/rendering/config tables) is T14-owned and remains untouched.

## Acceptance audit (T11 scope)

- **AC-2 — ads off means no ad UX or ad traffic** → met. Dark App renders no toggle/panel, creates no provider, inserts no script and makes no consent/init/adBreak/claim call (spies); the validated HUD donation link still renders when `VITE_SUPPORT_URL` is set. Evidence: `App.test.tsx` dark/donation cases, `Hud.test.tsx`.
- **AC-3 — server flag gates the feature** → met at the UI boundary: an account without the placement `adReward` gets no entry, and the open panel renders the flag state; an account with `adReward` gets the account panel. Evidence: `App.test.tsx` account/hidden/flag cases; backend placement is T6.
- **AC-8 — guests are gated before any ad** → met. Guest copy + `Sign in`, no `Watch ad`; `Sign in` calls `AuthGate.backToLogin`, the gate reopens at the login view, and the open state survives. Evidence: `App.test.tsx` guest case.
- **AC-15 — placement state and reconnect** → met on the client: App renders the account entry/panel from the session snapshot's adopted `adReward`; adoption/reconnect merging is pinned by T10. Evidence: `App.test.tsx` account case, T10 `session.test.ts`.
- **AC-22 — one donation destination, one link per component** → met. HUD renders exactly one validated `Support CubeClicker` anchor with `target="_blank"`/`rel="noopener noreferrer"` and nothing for unset/unsafe URLs; it is visible with ads off, and the panel receives the same `adsConfig.supportUrl`. Evidence: `Hud.test.tsx`, `App.test.tsx` donation case, T9 panel tests.
- **AC-26 — frontend ad counters / sixth `Ads` row** → met. `PerfOverlay` renders the sixth `Ads` row from a shared `AdMetricsRecorder` only when supplied by the flag-gated App; with `VITE_PERF_OVERLAY` unset the overlay mounts neither row nor interval. Evidence: `PerfOverlay.test.tsx`, `App.test.tsx` overlay flag tests.
- **AC-34 — flag mismatch is fail-closed** → met. No account entry without `adReward`; an already-open panel shows the exact `Ad rewards are unavailable right now` with no `Watch ad`; guests still see the sign-in gate when the frontend flag is on. Evidence: `App.test.tsx` three mismatch/guest cases.

## Deviations from spec

None. The feature remains dark (no real ads, no script load in tests), no dependency/lockfile/coverage-exclusion change, and no commit or push was made (per the T11 brief). Q-4 stays inside the unchanged budget.
