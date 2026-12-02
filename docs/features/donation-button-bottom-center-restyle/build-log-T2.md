# Build log — T2 — Bottom-centre placement, support-button restyle and three-band spacing rules

Task: T2 (2026-11-30)
Branch: `feat/donation-button-bottom-center-restyle` @ `f9f5d9c` (base commit; local commit only, not pushed)
Files changed: `src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/game-view.css.test.ts`,
`docs/features/donation-button-bottom-center-restyle/build-log-T2.md` (new)
Acceptance: AC-3, AC-4, AC-5, AC-6 (CSS half), AC-7, AC-8

## What changed & why

- Replaced the old raised `.support-link` pill with the pinned amber support-button contract: absolute
  bottom-centre (`bottom: calc(1rem + env(safe-area-inset-bottom, 0px))`), left/right safe insets,
  layer 4, `width: fit-content` + `margin-inline: auto`, viewport clamp, 44 px minimum, amber
  gradient + dark `--gf-cta-text` ink, uppercase 0.82 rem label, heart in a dark circular `::before`
  badge, warm glow, `filter` hover/active, the shared `--gf-focus` ring and the 90 ms filter
  transition. No `animation`, no `transform`.
- Rewrote the stale `.support-link` CSS comment to the new contract (absolute bottom-centre, layer 4,
  safe areas, centring, 90 ms transition, both reduced-motion memberships and the three width bands).
- Added `main[data-support-link='true'] .phase-announcement` at `4.5rem` inside the existing
  `@media (min-width: 721px)` block; added exactly one new `@media (min-width: 721px) and
  (max-width: 1024px)` clearance band immediately after it (link `5rem`, announcement `1.5rem`,
  upgrades `8.5rem` + `calc(60vh - 7.5rem)`, normal hangar `8.5rem` + `calc(60vh - 4.5rem)`, no
  reveal-state rule).
- Added the phone rules inside the existing `@media (max-width: 720px)` block (link `5rem`; upgrades
  `8.5rem` + `calc(35vh - 3.5rem)`, hangar `8.5rem` + `calc(45vh - 3.5rem)`, reveal `8.5rem` +
  `calc(60vh - 3.5rem)`); added `.support-link` to both reduced-motion off-switch lists.
- Rewrote the `support link chrome` describe in `game-view.css.test.ts` into exact declaration guards,
  layer ordering, media-scoped static-parser guards, clearance arithmetic derived from the parsed
  declarations, the 1024/1025 px boundary identities, hiding/absence guards and the `withGameStyles`
  base computed-style integration case (plus the session reduced-motion cascade).

## Decisions

- The band block is written immediately after the `min-width: 721px` block so its announcement reset
  wins on source order at equal specificity; the guard pins the block order via `indexOf` of both
  exact media selectors.
- `.support-link` was added to the reduced-motion lists right after `.upgrade-buy`, and the
  `OS_REDUCED_SELECTOR_PARTS`/`SESSION_REDUCED_SELECTOR_PARTS` guards were extended in the same
  position (the existing hard-coded specificity sample moved from index 8 to 9, same selector).
- The arithmetic tests parse the `calc(...)` offsets and max-height reductions out of the real
  stylesheets and then assert the pinned gaps/identities (`0.75`, `1.25`, `0.5`, `7.5`, `4.5`, `3.5`)
  so a declaration change fails them instead of re-asserting constants (spec-review r2 N1).
- The 17 rem (272 px) button width is the spec's conservative max-content bound, kept as a documented
  test constant; the panel width (22 rem = 352 px) and 1 rem inset are parsed from `app.css`/
  `game-view.css`, giving the exact 648/656/648.5/657 boundary identities (r2 N2).
- Computed-style assertions stay on the base `.support-link` declarations and the top-level session
  reduced-motion block only: jsdom does not evaluate `@media` (spec-review r1 F2), so the 721 px lift
  and the clearance band are pinned by the static parser.

## Testing-bar note

- Unit tier: the pure resolver (`donation.test.ts`) is unchanged and re-ran green; no resolver
  behaviour changed. The CSS declaration guards are static-parser unit evidence.
- Integration tier: the `withGameStyles` cases mount the real anchor markup with both real stylesheets
  and assert the computed base declarations plus the session reduced-motion cascade. The media-scoped
  rules have no jsdom evaluation boundary, so they are proven by the exact static parse as planned.
- No banned matchers: every assertion is an exact string, exact declaration list, exact number or an
  exact parsed-arithmetic identity. No snapshots, no `expect.anything()`-style wildcards, no
  assertion-free tests.

## Evidence

### `npm run lint` → exit 0

```
> lint
> eslint .

LINT_EXIT=0
```

### `npm run typecheck` → exit 0

```
> typecheck
> npm run typecheck --workspaces --if-present


> typecheck
> tsc --noEmit


> typecheck
> tsc --noEmit

TYPECHECK_EXIT=0
```

### `npm test --workspace @cubeclicker/frontend` → exit 0

```
 Test Files  84 passed (84)
      Tests  2908 passed (2908)
   Start at  20:04:05
   Duration  6.79s (transform 18.06s, setup 0ms, collect 47.60s, tests 28.30s, environment 18.30s, prepare 10.30s)

TEST_EXIT=0
```

T1 recorded 2897 tests; the rewritten CSS describe adds 11 net tests (118 in
`game-view.css.test.ts`, up from 107 before T2). The pre-existing jsdom/three `getContext`/WebGL
warnings from `SpaceshipCustomizationPanel.test.tsx` still print; no failures.

### `npm run coverage --workspace @cubeclicker/frontend` → exit 0

```
 Test Files  84 passed (84)
      Tests  2908 passed (2908)
All files          |   97.22 |    96.79 |   98.6 |   97.22 |
COVERAGE_EXIT=0
```

Thresholds are 80 statements/branches/functions/lines per workspace; the run exits 0 with no
threshold error. Aggregate: **97.22 / 96.79 / 98.6 / 97.22**. T2 changes no source file, so the
aggregate matches T1; the changed test file is inside the workspace test scope.

### Feature-specific proof — `npx vitest run src/ui/game-view.css.test.ts` (frontend workspace) → exit 0

```
 ✓ src/ui/game-view.css.test.ts (118 tests) 372ms

 Test Files  1 passed (1)
      Tests  118 passed (118)
   Start at  20:04:27
   Duration  1.07s (transform 116ms, setup 0ms, collect 128ms, tests 372ms, environment 351ms, prepare 48ms)

CSS_TEST_EXIT=0
```

### `git diff --check` → exit 0

```
DIFF_CHECK_EXIT=0
```

### `git diff --name-only` / `git status --short` (scope audit, pre-commit)

```
src/frontend/src/ui/game-view.css
src/frontend/src/ui/game-view.css.test.ts
---
 M src/frontend/src/ui/game-view.css
 M src/frontend/src/ui/game-view.css.test.ts
?? docs/features/donation-button-bottom-center-restyle/plan.md
?? docs/features/donation-button-bottom-center-restyle/reviews/
?? docs/features/donation-button-bottom-center-restyle/spec.md
?? docs/features/donation-button-bottom-center-restyle/status.md
?? docs/features/donation-button-bottom-center-restyle/tasks.md
```

Only the two owned frontend files changed; the untracked `spec.md`, `plan.md`, `tasks.md`,
`status.md` and `reviews/` are orchestrator-owned and left untouched/unstaged. No App/UserPanel/
donation.ts, docs (other than this log), package, backend, compose/Docker/deploy or config file
changed.

## Acceptance audit

- **AC-3 — Bottom-centre placement mechanics → met.** Base `.support-link` exact declaration guard:
  `position: absolute`, the three safe-area insets, `z-index: 4`, `width: fit-content`, the
  `calc(100vw - 2rem - env(...) - env(...))` clamp and `margin-inline: auto`. No other rule overrides
  `position`/`left`/`right`/`z-index` (scan over every rule whose selector contains `.support-link`).
  Layer test parses `4` vs panels `3`, banner `5`, reveal `20`, toggle `21`, auth `100`. Band and
  phone rules pin `bottom` at `5rem`.
- **AC-4 — Support-button visual contract → met.** Exact base list includes the capsule
  (`border-radius: 999px`), `min-height: 44px`, `padding: 0.55rem 1.15rem`,
  `border: 1px solid var(--gf-rim-warm)`, amber gradient, the 18 px warm glow, `--gf-cta-text`,
  `font-size: 0.82rem`, `font-weight: 800`, `letter-spacing: 0.1em`, uppercase, `nowrap`, cursor,
  inline-flex centred row with `gap: 0.45rem`; the `::before` exact list pins the 1.35 rem dark
  circular `'♥'` badge; `:hover` brightness + stronger glow, `:active` brightness `0.94`,
  `:focus-visible` 2 px `var(--gf-focus)` outline with 2 px offset.
- **AC-5 — Phase-announcement and bottom-chrome clearance (three bands) → met.** (a) the 721 px
  block's `main[data-support-link='true'] .phase-announcement` is exactly
  `bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px))`; the arithmetic test derives
  `4.5 − (1 + 2.75) = 0.75`. (b) the single band block contains exactly the four pinned rules with
  exact declarations, appears after the 721 block (source-order `indexOf` guard) and has no
  reveal-state rule (only the hangar lift's `:not(...)`); the arithmetic derives the toggle gap
  `5 − (1 + 2.75) = 1.25`, the announcement gap `5 − (1.5 + 3) = 0.5`, the panel gap
  `8.5 − (5 + 2.75) = 0.75` and the top-preserving reductions `8.5 − 1 = 7.5` (upgrades) and
  `8.5 − 4 = 4.5` (normal hangar). (c) the phone block pins the link at `5rem`, the announcement base
  from `app.css` at `1.5rem` (`5 − (1.5 + 3) = 0.5`), and the three panel rules at `8.5rem` with
  `3.5rem`-reduced max-heights (`8.5 − 5 = 3.5`, panel gap `8.5 − (5 + 2.75) = 0.75`). The
  1024/1025 px boundary identities are exact: `1024/2 + 136 = 648 < 1024 − 16 − 352 = 656`,
  `16 + 352 = 368 < 1024/2 − 136 = 376`, `1025/2 + 136 = 648.5 < 1025 − 368 = 657` (≥ 8 px),
  with the 17 rem button bound documented as the spec assumption and the panel width/inset parsed
  from CSS. The containerized manual pass remains T4.
- **AC-6 (CSS half) → met.** The base guard pins `min-height: 44px` and the `:focus-visible`
  `outline: 2px solid var(--gf-focus)` + `outline-offset: 2px`; the heart is CSS `::before` content
  (no markup text). The DOM accessible-name/focus half is T1's and stays green in the suite.
- **AC-7 — Responsive fit and safe areas → met as far as T2 owns it.** Base insets/clamp/`nowrap`
  guard; the hiding guard proves no `display: none` on `.support-link` or any
  `main[data-support-link='true']` rule while the accepted
  `main[data-customization-open='true'] .upgrades-panel { display: none; }` is preserved; the phone
  and band blocks do not hide the link. The 375×667 / 768×1024 / 1280×720 visual pass is T4.
- **AC-8 — Reduced motion → met.** `.support-link` appears in both the OS
  `@media (prefers-reduced-motion: reduce)` list and the `main[data-reduced-motion='true']` list
  (both exact lists assert `animation: none; transition: none`); absence guards prove no `animation`
  or `transform` on the link/`::before`; the session reduced-motion integration case computes
  `transition-duration: 0s` and `animation-name: none` on the real anchor.

## Deviations from spec

None. No duplicate 720/721 blocks were created (one 720, one 721, one 721–1024 band, one short
viewport block, one reduced-motion block — all counts green); the accepted rules outside the
support-link contract and pinned spacing adjustments are untouched; no docs edit beyond this log
(T3 owns `frontend-rendering.md`/`glossary.md`), no `status.md`/`tasks.md` edit, no package,
backend, compose/Docker/deploy change.

Commit: `4256a86` — `feat: restyle support link as bottom-centre support button` on
`feat/donation-button-bottom-center-restyle` (local only, not pushed).
