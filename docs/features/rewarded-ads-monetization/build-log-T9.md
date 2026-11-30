# Build log — T9 — Free-lootbox UI, donation/help links and styles

Task: T9 (2026-11-30)
Files changed (only `files_owned` + this log):
`src/frontend/src/game/parts-v3.ts`, `src/frontend/src/game/parts-v3.test.ts`,
`src/frontend/src/ui/FreeLootboxToggle.tsx`, `src/frontend/src/ui/FreeLootboxToggle.test.tsx`,
`src/frontend/src/ui/DeferredFreeLootboxPanel.tsx`, `src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx`,
`src/frontend/src/ui/FreeLootboxPanel.tsx`, `src/frontend/src/ui/FreeLootboxPanel.test.tsx`,
`src/frontend/src/ui/SupportLink.tsx`, `src/frontend/src/ui/SupportLink.test.tsx`,
`src/frontend/src/ui/app.css`, `src/frontend/src/ui/app.css.test.ts`,
`src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/game-view.css.test.ts`,
plus `docs/features/rewarded-ads-monetization/build-log-T9.md`.

Sketch (≤5 lines):
1. `parts-v3.ts`: export `LOOT_WEIGHT`/`LOOTABLE_PARTS` and add `deriveLootOdds()` (aggregate 75/25, per-part `0.1119`/`0.0373`, counts 1,340/670/670/11) without touching the draw.
2. Build `FreeLootboxToggle` (native, `aria-expanded`) and `DeferredFreeLootboxPanel` (dynamic import, `Loading free lootbox…`, pinned error + `Try again`).
3. Build `FreeLootboxPanel`: title/`Ad`/exact reward/derived odds/policy, paginated 50-row × 27-page disclosure of all 1,340 lootable rows, silent countdown, guest gate, three fail-closed copies, consent/init/prompt/claim flow, success only from `adClaim.status === 'success'`, `Get help` ≠ donation.
4. Add `SupportLink` (validated HTTPS, one anchor per component) and the free-lootbox/panel styles in `app.css`/`game-view.css`.
5. Pin every state with unit + component-render integration tests; record lint/typecheck/tests/coverage/build and Q-4 headroom.

What changed & why:
- **Derived odds (AC-5).** `LOOT_WEIGHT` is now exported and `deriveLootOdds()` reduces the mirrored catalog to `{ totalWeight: 2,680, lootableCount: 1,340, rareCount: 670, epicCount: 670, standardCount: 11, rarePercent: 75, epicPercent: 25, rarePartPercent: 0.11194029850746269, epicPartPercent: 0.0373134328358209 }`. `selectLootPartV3` and its rng behavior are unchanged; the existing 2,010/670 walk test still passes.
- **Toggle (AC-4).** `FreeLootboxToggle` is exactly `<button type="button" class="free-lootbox-toggle" aria-expanded={open}>Free lootbox</button>`; it owns no state and forwards one activation.
- **Deferred loader (AC-4).** `DeferredFreeLootboxPanel` keeps the only static reference to the panel behind `import('./FreeLootboxPanel')`, renders the pinned `Loading free lootbox…` status, and on rejection renders `Free lootbox could not be loaded.` with a `Try again` button that re-runs the loader. Tests include the real production dynamic loader (no injected loader) resolving the actual panel module.
- **Panel (AC-4…AC-8, AC-12, AC-13, AC-22, AC-30, AC-34).** Presentation-only component: it owns the local ad-flow phase (`idle/loading/prompt/playing`), accepts `mode`, `adReward`, `adClaim`, `adsConfig`, `adProvider`, `consent`, `metrics`, `supportUrl`, `reducedMotion`, `unavailableReason`, `onClaim`, `onSignIn`, `onClose`, `createClaimId`, and never persists, sends or grants anything itself.
  - Opening does zero ad work (no consent query, `init`, `showRewarded`, script or `adBreak`); only the explicit `Watch ad` starts `ensureConsent()` → `provider.init()` → `showRewarded`.
  - `onRewardAvailable(showAd)` renders the confirmation prompt; the confirmation `Watch ad` calls `showAdFn()`. `onViewed` creates one claim id through T8 `createAdClaimId` (injectable factory) and calls `onClaim(claimId)`. `onDismissed` sends no claim. Every non-viewed terminal status shows the pinned `No ad available right now. Try again later.`; a script/API failure maps to `Ads are unavailable.`.
  - The success copy `Claimed: +1 lootbox, +1 key, +25 coins` is rendered only from the session's `adClaim.status === 'success'`; there is no local optimistic grant. The claim-in-flight state shows `Confirming your reward…`, the storage-fallback warning, `Reward not confirmed` + `Get help` on expiry/definitive rejection, and the cooldown countdown without a success toast.
  - Guest mode shows exactly `Sign in to claim your free lootbox` + `Sign in` (calls `onSignIn`) and no `Watch ad`. Account mode without a server `adReward`, with `adsConfig.enabled === false`, or with an explicit reason renders the three pinned copies (`consent` → `Ads need your consent to load.` with a `Privacy choices` link; `script` → `Ads are unavailable.`; `flag` → `Ad rewards are unavailable right now`) and no `Watch ad` in any.
  - Countdown is `max(0, nextAvailableAt - serverTime)` at receipt, displayed with `Math.ceil(remainingMs / 1000)` as `HH:MM:SS`, in `role="timer"`/`aria-live="off"`, and decrements locally once per second. `Available now` enables `Watch ad`; a future cooldown disables it.
  - Disclosure: a `View all 1,340 possible rewards` button (`aria-expanded`/`aria-controls`) opens exactly 50 rows per page across 27 pages (last page 40), each row exposing the part name and id; the list states that all 11 standard parts are always owned and never looted. Pagination uses native 44 px buttons (keyboard Enter/Space works) and disables Previous/Next at the boundaries.
  - Non-modal `<section>` labelled by the title (no dialog role, no scrim, no focus trap); Escape closes it and the cleanup returns focus to the opener (the toggle). `reducedMotion` sets `data-reduced-motion="true"` and the CSS disables transitions.
  - Footer links `/privacy.html`, `/cookies.html`, `/terms.html` and one `SupportLink`; the expired/definitive notice links `Get help` → `/help.html`, distinct from the donation destination.
- **SupportLink (AC-22).** Re-validates the config-resolved URL (absolute `https:` with host; trims whitespace), renders exactly one `<a target="_blank" rel="noopener noreferrer">Support CubeClicker</a>` or nothing for unset/invalid values. No fetch/backend/tracking/payment.
- **Styles (AC-30).** `app.css` adds `.free-lootbox-panel` to the one shared Neon Forge frame (and its `::before`/`::after`), the bottom-centre toggle/panel placement (absolute, 26 rem / 70 vh, z-index 22), the `Ad` chip, reward/odds/countdown/help/disclosure/pagination/link styles, the `[data-reduced-motion='true']` switch, and the toggle in the OS reduced-motion block. `game-view.css` adds the shared `:focus-visible` ring for the toggle, panel buttons and panel links. The panel deliberately declares no animation/transform/filter so the countdown remains readable.

Decisions:
- The panel takes an optional `consent?: AdConsentGate` prop (default `createTcfConsentGate()`) so AC-11's order is enforced inside the component while T11 only needs to supply config/provider/session state. Tests inject `createFakeConsentGate`.
- `FreeLootboxPanel` records AC-26 counters through an optional `metrics?: AdMetrics` seam (menu open once per mount, request, viewed/dismissed/each `breakDone`, claim attempt, success/cooldown/error on status transitions). T11 passes the shared recorder; this task never edits `metrics.ts`.
- The panel uses the session snapshot as the sole success authority. A definitive `ad_cooldown` claim status shows the cooldown and `Get help` (no success toast); a success still renders a disabled `Watch ad` because the server cooldown is active (AC-6/AC-13), while expired/unavailable states render no `Watch ad` at all.
- The reward copy is centralised in `FREE_LOOTBOX_REWARD = { lootboxes: 1, keys: 1, coins: 25 }` (Q-1 default) so the list and success sentence cannot drift. No reward amount is sent client-side.
- The countdown resets only when the server-derived remainder changes, so unrelated parent re-renders cannot move it; the interval exists only while `remainingMs > 0`.
- Pagination is client-only over the mirrored catalog; no part names/percentages are hard-coded in the panel. The page info is `Page N of 27` and the list keeps 27 × 50 = 1,340 rows reachable.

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

### 3. T9 targeted tests → exit 0, 7 files / 291 tests

Command (exactly the tasks.md verify list):

```
npm test -w @cubeclicker/frontend -- src/game/parts-v3.test.ts src/ui/FreeLootboxToggle.test.tsx src/ui/DeferredFreeLootboxPanel.test.tsx src/ui/FreeLootboxPanel.test.tsx src/ui/SupportLink.test.tsx src/ui/app.css.test.ts src/ui/game-view.css.test.ts
```

```
 ✓ src/game/parts-v3.test.ts (75 tests) 281ms
 ✓ src/ui/SupportLink.test.tsx (6 tests) 56ms
 ✓ src/ui/app.css.test.ts (51 tests) 172ms
 ✓ src/ui/DeferredFreeLootboxPanel.test.tsx (6 tests) 159ms
 ✓ src/ui/FreeLootboxToggle.test.tsx (7 tests) 144ms
 ✓ src/ui/game-view.css.test.ts (106 tests) 388ms
 ✓ src/ui/FreeLootboxPanel.test.tsx (40 tests) 717ms

 Test Files  7 passed (7)
      Tests  291 passed (291)
   Start at  09:13:27
   Duration  1.53s (transform 290ms, setup 0ms, collect 790ms, tests 1.91s, environment 2.32s, prepare 434ms)

TEST_EXIT:0
```

### 4. Frontend coverage → exit 0, thresholds green

Command:

```
npm run coverage -w @cubeclicker/frontend -- --coverage.reportsDirectory=coverage-T9
```

Whole frontend suite under coverage: 99 files / 3,244 tests passed. V8 text reporter (`reporter: ['text']`), so no report directory is emitted and no other coverage directory was touched.

```
 Test Files  99 passed (99)
      Tests  3244 passed (3244)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.39 |    96.72 |    98.6 |   97.39 |
...
 src/game
  parts-v3.ts      |     100 |      100 |     100 |     100 |
...
 src/ui
  ...tboxPanel.tsx |   92.72 |    86.66 |     100 |   92.72 | 58-59,64-65     (DeferredFreeLootboxPanel.tsx)
  ...tboxPanel.tsx |     100 |    89.58 |    87.5 |     100 | ...43,347,355,365 (FreeLootboxPanel.tsx)
  ...boxToggle.tsx |     100 |      100 |     100 |     100 |                 (FreeLootboxToggle.tsx)
  SupportLink.tsx  |     100 |      100 |     100 |     100 |

COVERAGE_EXIT:0
```

Notes: the text reporter truncates the long filenames; the parenthesised names above identify the rows. All four workspace thresholds pass (statements 97.39, branches 96.72, functions 98.6, lines 97.39 ≥ 80). No new exclusion was added; the existing composition-root exclusion (`src/main.tsx`) remains. The two cancellation branches in `DeferredFreeLootboxPanel` (the `cancelled` early returns) remain uncovered by design: React 19 produces no observable failure if they are removed, so a test for them would be useless; the production dynamic loader itself is now exercised by the "resolves the real panel through the production dynamic loader" test.

### 5. `npm run build -w @cubeclicker/frontend` → exit 0, `Bundle budget OK`

```
> build
> vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs

vite v7.3.7 building client environment for production...
transforming...
✓ 118 modules transformed.
dist/index.html                                        0.49 kB │ gzip:   0.31 kB
dist/.vite/manifest.json                               1.37 kB │ gzip:   0.38 kB
dist/assets/index-B2ixAf8L.css                        50.85 kB │ gzip:   8.99 kB
dist/assets/cursor-ship-CP8FQPrN.js                    8.41 kB │ gzip:   2.74 kB
dist/assets/SpaceshipCustomizationPanel-DSkNXOYT.js   17.90 kB │ gzip:   6.38 kB
dist/assets/browser-env-Do5XSIjE.js                   57.26 kB │ gzip:  20.85 kB
dist/assets/index-4oJhIXGZ.js                        118.10 kB │ gzip:  35.74 kB
dist/assets/react-BYqCGoBQ.js                        221.70 kB │ gzip:  68.96 kB
dist/assets/three-Ddozhxko.js                        610.56 kB │ gzip: 154.65 kB
✓ built in 1.53s
entry index assets/index-4oJhIXGZ.js raw=118097 gzip=35741
initial files=2 raw=339796 gzip=104697 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1033929 gzip=289309 budget=300000
chunk SpaceshipCustomizationPanel assets/SpaceshipCustomizationPanel-DSkNXOYT.js raw=17903 gzip=6383 initial=false
chunk browser-env assets/browser-env-Do5XSIjE.js raw=57261 gzip=20845 initial=false
chunk cursor-ship assets/cursor-ship-CP8FQPrN.js raw=8406 gzip=2737 initial=false
chunk index assets/index-4oJhIXGZ.js raw=118097 gzip=35741 initial=true
chunk react assets/react-BYqCGoBQ.js raw=221699 gzip=68956 initial=true
chunk three assets/three-Ddozhxko.js raw=610563 gzip=154647 initial=false

Bundle budget OK.
ads.txt: ads disabled; placeholder accepted.

BUILD_EXIT:0
```

### 6. Scope audit

`git status --short` for the T9 paths shows only the fourteen owned files plus the new build log; no `App.tsx`/`Hud.tsx`/`session.ts`/backend/protocol/tasks/status edits:

```
 M src/frontend/src/game/parts-v3.test.ts
 M src/frontend/src/game/parts-v3.ts
 M src/frontend/src/ui/app.css
 M src/frontend/src/ui/app.css.test.ts
 M src/frontend/src/ui/game-view.css
 M src/frontend/src/ui/game-view.css.test.ts
?? src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx
?? src/frontend/src/ui/DeferredFreeLootboxPanel.tsx
?? src/frontend/src/ui/FreeLootboxPanel.test.tsx
?? src/frontend/src/ui/FreeLootboxPanel.tsx
?? src/frontend/src/ui/FreeLootboxToggle.test.tsx
?? src/frontend/src/ui/FreeLootboxToggle.tsx
?? src/frontend/src/ui/SupportLink.test.tsx
?? src/frontend/src/ui/SupportLink.tsx
```

`docs/features/rewarded-ads-monetization/tasks.md` and `status.md` were not edited (their mtimes predate this session). Nothing was committed or pushed.

## Q-4 — bundle headroom (measured; panel chunk deferred to T11)

The current build (T9 changes, panel not yet imported by `App`) measures:

| Measure | Gzip B | Budget B | Headroom B |
| --- | ---: | ---: | ---: |
| Initial (entry + static imports) | 104,697 | 150,000 | 45,303 |
| Three vendor chunk | 154,647 | 165,000 | 10,353 |
| Total (all JS chunks) | 289,309 | 300,000 | 10,691 |

The `free-lootbox` panel is **not in the Vite graph yet** because T11 owns the `App` import; `DeferredFreeLootboxPanel` keeps it behind `import('./FreeLootboxPanel')`, so when T11 wires the entry the panel will be a lazy chunk and only its own code (plus any not-already-shared imports) will add to the total. Q-4's panel-chunk measurement and the T11 decision therefore carry forward with 10,691 B total / 10,353 B three headroom; the budget was not raised and no budget file changed. The new CSS (+0.78 KB gzip) is outside the JS budget script's manifest accounting.

## Test coverage map (unit + integration tier)

- `parts-v3.test.ts` (unit, 5 new): `LOOT_WEIGHT`; lootable order/count; exact derived object; recomputation from catalog weights; `toFixed` disclosure formatting + unchanged draw boundaries.
- `FreeLootboxToggle.test.tsx` (component integration, 7): exact SSR markup, class/name/aria-expanded rerender, click, Enter and Space.
- `DeferredFreeLootboxPanel.test.tsx` (component integration, 6): resolved props, pending status, rejected alert, retry re-runs, real production dynamic loader resolves the actual panel, and closed wrapper never calls the loader.
- `FreeLootboxPanel.test.tsx` (component integration, 40): title/`Ad`/reward/odds/per-part/count/policy; legal links; one donation link + config fallback; guest gate + callback and no ad calls; Available now; 24:00:00; 23:59:59 at 1,001 ms; 1 s ticks to available; no ad work on mount; consent → init → showRewarded order; confirmation `showAd` → one claim id + `onClaim`; dismissal no claim; no-fill/API/script/rejected-init/throwing-init; consent denial copy + privacy-choices; claim-id factory failure; metrics counters; three unavailable copies; missing `adReward`; disabled config; success once; no success for other statuses; pending + storage warning; expiry `Get help`; definitive cooldown + distinct donation/help; 50-row page/27 pages/all 1,340 unique ids/40 last/11 standard ids absent; keyboard pagination; collapse; non-modal no-dialog/timer semantics; Escape + focus return; reduced-motion marker; server-time helpers.
- `SupportLink.test.tsx` (component integration, 6): exact anchor, one per component, class, unset/empty, unsafe schemes/relative/malformed, trimming.
- `app.css.test.ts` (+7): toggle/panel placement and z-index, bounded reward list, 44 px controls, session reduced-motion rule, no importance/remote asset, shared frame selector updated.
- `game-view.css.test.ts` (+3): focus ring for toggle/buttons/links, motion-free panel base rule, one OS reduced-motion block and no fixed overlay.
- Assertions use concrete strings/numbers/objects/arrays. No `expect.anything()`/`expect.any()`/`objectContaining`/`arrayContaining`/`stringContaining`/`toMatchObject`/snapshot-only/argument-unchecked calls; no weak existential stand-ins.

## Acceptance audit (T9 UI scope)

- **AC-4 — dedicated entry and lazy panel** → met. Native `.free-lootbox-toggle` with `aria-expanded`; `DeferredFreeLootboxPanel` is the only static reference to the panel through `import()`, pinned loading status, pinned rejection alert and `Try again` retry, and no loader call while closed. Evidence: `FreeLootboxToggle.test.tsx`, `DeferredFreeLootboxPanel.test.tsx`.
- **AC-5 — exact reward and full disclosure** → met. `Daily free lootbox`, `Ad`, `+1 lootbox`/`+1 key`/`+25 coins`, `75% rare / 25% epic`, `1,340 lootable parts`, `0.1119%`/`0.0373%`, policy sentence, privacy/cookies/terms links, 50-row × 27-page list (last 40) exposing name + id; walking every page yields 1,340 unique ids and the 11 standard ids never appear; the note says they are always owned and never looted. All odds are derived from `LOOT_WEIGHT`/`deriveLootOdds()`. Evidence: `parts-v3.test.ts`, `FreeLootboxPanel.test.tsx`.
- **AC-6 — cooldown state and countdown** → met. No previous claim → `Available now` + enabled `Watch ad`; future `nextAvailableAt` → `Next free lootbox in HH:MM:SS`, disabled `Watch ad`, no ad request; server-derived remainder; exact `24:00:00` and `23:59:59` cases; local 1 s decrement and zero transition. Evidence: `FreeLootboxPanel.test.tsx` fake-timer cases.
- **AC-7 — opening loads no ad** → met. Mount performs no consent, `init`, `showRewarded`, script insert or `adBreak`; only the explicit click starts the flow. Evidence: `FreeLootboxPanel.test.tsx` opening test.
- **AC-8 — guests gated before any ad** → met. Exact gate text + `Sign in`, `onSignIn` called once, no `Watch ad`, no consent/init/claim. The parent re-render into the account view is T11's `App` wiring. Evidence: `FreeLootboxPanel.test.tsx` guest cases.
- **AC-12 — interruption contract and rewarded outcomes** → met for the panel: consent before init; prompt from `onRewardAvailable`; confirmation calls `showAdFn`; `onViewed` claims; dismissal/no-fill/frequency/timeout/error/notReady/invalid/ignored/other → pinned copy or script copy; no cooldown consumed; three unavailable reasons with no `Watch ad`. `setAdInterruption` is the provider/session seam (T7/T10), untouched here. Evidence: `FreeLootboxPanel.test.tsx` flow cases.
- **AC-13 — only the matching tab shows success** → met for the panel: success copy renders only from `adClaim.status === 'success'` and never from local state; other statuses never show it; no optimistic grant. Matching/idempotency is T10's session. Evidence: `FreeLootboxPanel.test.tsx` success/status cases.
- **AC-22 — one donation destination, one link per component** → met. `SupportLink` validates absolute HTTPS + host, renders one `Support CubeClicker` anchor per mount with `target="_blank"`/`rel="noopener noreferrer"`, nothing for unset/invalid, and is independent of ads; the panel renders exactly one and falls back to `adsConfig.supportUrl`. HUD usage is T11. Evidence: `SupportLink.test.tsx`, `FreeLootboxPanel.test.tsx`.
- **AC-30 — accessibility and policy copy** → met: native keyboard controls, `:focus-visible` ring, non-modal labelled `<section>` (no dialog/trap), Escape + focus return, `role="timer"`/`aria-live="off"`, reduced-motion marker + CSS, exact action/reward/no-reward/`Ad` copy and no forced view. Evidence: `FreeLootboxPanel.test.tsx`, `FreeLootboxToggle.test.tsx`, `app.css.test.ts`, `game-view.css.test.ts`.
- **AC-34 — flag mismatch fail-closed (UI)** → met: account without `adReward` (or with a disabled config / explicit `flag`) renders `Ad rewards are unavailable right now` and no `Watch ad`; guests still see the gate. Entry gating in `App` is T11. Evidence: `FreeLootboxPanel.test.tsx`.

## Deviations from spec

None. The panel remains presentation-only (no persistence/send/grant), the feature stays dark (no real ad/markup changes to `App`/HUD/session), no dependency or coverage exclusion was added, and no `.env*`/tasks/status file was touched. Documentation beyond this log is deferred to T14 (no user-facing behavior/config change outside the shipped-dark UI); `docs/features/README.md` is untouched (orchestrator-owned). The working tree also contains the earlier T1–T12 edits and is left for the orchestrator's batch commit; nothing was committed or pushed.
