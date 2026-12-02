# Build log — T3 — Documentation pass

Task: T3 (2026-11-30)
Branch: `feat/donation-button-bottom-center-restyle` @ `c71a57a` (base commit; local commit only, not pushed)
Files changed: `docs/architecture/frontend-rendering.md`, `docs/product/glossary.md`,
`docs/features/donation-button-bottom-center-restyle/build-log-T3.md` (new)
Acceptance: AC-10

## What changed & why

- `docs/architecture/frontend-rendering.md` § Game shell layering: added the layer-4 row
  `| Support link | 4 | .support-link (bottom-centre; above the panel layer, below the level banner) |`
  between the panel layer 3 and the level banner 5 (reveal 20, toggle 21 and auth 100 unchanged), plus
  one paragraph pinning the anchor as a direct `<main>` child, the `1rem` bottom with safe-area inset,
  the left/right insets + `width: fit-content` + `margin-inline: auto` centring, and the three bands
  (desktop announcement lift to `4.5rem`; the `(min-width: 721px) and (max-width: 1024px)` clearance
  band with link `5rem`, announcement `1.5rem`, panels `8.5rem` and `7.5rem`/`4.5rem` top-preserving
  max-height reductions; the phone band with panels `8.5rem` and `3.5rem`-reduced max-heights). It
  states the band exists so the persistent layer-4 button never covers the always-visible corner
  panels on tablet and small-laptop widths.
- `docs/product/glossary.md` § support link: "top-right chrome" replaced with the exact phrase
  `bottom centre of the game shell`, the professional support-button pill described (amber capsule,
  warm rim, dark circular heart badge, uppercase label, safe-area spacing, native link with focus
  ring); the no-payment/no-advantage/no-account text is byte-identical.
- No source, test, package, config, container or deploy file changed; `docs/features/README.md` and
  `status.md` are orchestrator-owned and untouched (row proposed below).

## Decisions

- The paragraph is appended after the existing reveal note so the accepted text keeps its order and
  the diff is one row + one paragraph; all AC-10 literal values are inside that single paragraph.
- The row keeps the table's exact required text (no backticks, as pinned by tasks.md T3) and the
  table's surrounding rows are unchanged, so the layer order reads canvas 0 → ambience 2 → panels 3 →
  support link 4 → banner 5 → reveal 20 → toggle 21 → auth 100.
- The glossary keeps the `VITE_DONATION_URL` rendering rules and the whole
  no-payment/no-advantage/no-account sentence untouched; only the placement sentence and one new
  appearance sentence changed.

## Proposed `docs/features/README.md` row (orchestrator-applied; file not edited)

```diff
+| donation-button-bottom-center-restyle | Donation Button Reposition & Restyle (bottom-centre support button) | <state> | 2026-11-30 |
```

`<state>` is the orchestrator's feature state at the time it applies the row (e.g. `building` until
T4/acceptance, then `accepted`).

## Acceptance-report line (final report to the user)

> the existing `VITE_DONATION_URL` value renders the restyled bottom-centre button; no configuration or provider change was made.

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
> test
> vitest run

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend

 ...
 ✓ src/ui/game-view.css.test.ts (118 tests) 713ms
 ✓ src/docs/links.test.ts (1 test) 4ms
 ✓ src/App.test.tsx (71 tests) 1239ms
 ...

 Test Files  84 passed (84)
      Tests  2908 passed (2908)
   Start at  20:07:20
   Duration  4.33s (transform 10.66s, setup 0ms, collect 27.53s, tests 18.27s, environment 12.20s, prepare 6.31s)

TEST_EXIT=0
```

(The run still prints the pre-existing jsdom/three `getContext`/WebGL warnings from
`SpaceshipCustomizationPanel.test.tsx`; no failures. `src/docs/links.test.ts` stays green, so the
edited docs add no broken relative link; its result is included in the 84/2908 totals.)

### `npm run coverage --workspace @cubeclicker/frontend` → exit 0

```
 Test Files  84 passed (84)
      Tests  2908 passed (2908)
All files          |   97.22 |    96.79 |   98.6 |   97.22 |
COVERAGE_EXIT=0
```

Thresholds are 80 statements/branches/functions/lines per workspace; the run exits 0 with no
threshold error. T3 changes no production or test file, so the aggregate matches T1/T2:
**97.22 / 96.79 / 98.6 / 97.22**.

### `git diff --check` → exit 0

```
DIFF_CHECK_EXIT=0
```


### T3 verify greps (exact commands from `tasks.md`)

```
$ grep -nF '| Support link | 4 |' docs/architecture/frontend-rendering.md
166:| Support link | 4 | .support-link (bottom-centre; above the panel layer, below the level banner) |
GREP_EXIT=0

$ grep -nF 'bottom: calc(1rem + env(safe-area-inset-bottom, 0px))' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** The optional support anchor is a direct `<main>` child, absolutely positioned at `bottom: calc(1rem + env(safe-area-inset-bottom, 0px))` with left/right safe-area insets, `width: fit-content` and `margin-inline: auto` centring (no transform); at `max-width: 720px` it moves to `5rem`. While `main[data-support-link='true']` renders it, the phase announcement moves to `4.5rem` above the desktop link (a 0.75 rem gap over the 44 px button). At `(min-width: 721px) and (max-width: 1024px)` — the clearance band — the link lifts to `5rem`, the announcement returns to `1.5rem`, and the upgrades and customization panels lift to `8.5rem` with max-heights reduced by `7.5rem` and `4.5rem`, preserving their accepted top edges, while the reveal spotlight stays the centred overlay; the band exists so the persistent layer-4 button never covers the always-visible bottom-corner panels (or the hangar toggle) on tablet and small-laptop widths. On the phone band the upgrades, customization and reveal surfaces move to `8.5rem` with max-heights reduced by `3.5rem`.
GREP_EXIT=0

$ grep -nF '4.5rem' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** … announcement moves to `4.5rem` … max-heights reduced by `7.5rem` and `4.5rem` … (same line as above)
GREP_EXIT=0

$ grep -nF '8.5rem' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** … panels lift to `8.5rem` … surfaces move to `8.5rem` … (same line as above)
GREP_EXIT=0

$ grep -nF '3.5rem' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** … max-heights reduced by `3.5rem`. (same line as above)
GREP_EXIT=0

$ grep -nF '(min-width: 721px) and (max-width: 1024px)' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** … At `(min-width: 721px) and (max-width: 1024px)` — the clearance band — … (same line as above)
GREP_EXIT=0

$ grep -nF '7.5rem' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** … max-heights reduced by `7.5rem` and `4.5rem` … (same line as above)
GREP_EXIT=0

$ grep -nF 'bottom centre of the game shell' docs/product/glossary.md
180:**Definition:** The optional, single in-game link at the bottom centre of the game shell that opens the operator-configured external donations page in a new tab. It renders as a professional support-button pill — an amber capsule with a warm rim, a dark circular heart badge and an uppercase `Support CubeClicker` label — centred above the bottom edge with safe-area spacing, and it is a native link that keeps its visible focus ring. It renders only when `VITE_DONATION_URL` is an absolute `https://` URL without embedded credentials; when the variable is unset, empty or invalid the link is hidden entirely. CubeClicker processes no payment and collects no card data: the provider's page owns every donation detail, and the link never gates play, grants no gameplay advantage and introduces no purchase flow. It requires no account and behaves identically for **guests** and accounts, and `target="_blank"` with `rel="noopener noreferrer"` keeps the game tab (and its WebSocket **presence**) alive.
GREP_EXIT=0

$ ! grep -nF 'top-right chrome' docs/product/glossary.md
(no output)
NEGATED_GREP_EXIT=0   # inner grep exits 1 (no match), so the negated command succeeds
```

(The grep transcripts collapse the long repeated paragraph onto "…" only for readability of the
duplicate searches; the first two search transcripts and the glossary transcript are verbatim. The
raw repeated output for greps 3–7 was the identical single line 174 returned above.)

### `git diff --name-only` (scope audit, pre-commit)

```
docs/architecture/frontend-rendering.md
docs/product/glossary.md
```

`git status --short` at the same point:

```
 M docs/architecture/frontend-rendering.md
 M docs/product/glossary.md
?? docs/features/donation-button-bottom-center-restyle/build-log-T3.md
?? docs/features/donation-button-bottom-center-restyle/plan.md
?? docs/features/donation-button-bottom-center-restyle/reviews/
?? docs/features/donation-button-bottom-center-restyle/spec.md
?? docs/features/donation-button-bottom-center-restyle/status.md
?? docs/features/donation-button-bottom-center-restyle/tasks.md
```

Only the two owned docs changed (plus this new build log); the untracked `spec.md`, `plan.md`,
`tasks.md`, `status.md`, `reviews/` are orchestrator-owned and left untouched/unstaged. No source,
test, package, config, container, deploy, `README.md` or `docs/features/README.md` change.

### `git diff -- docs/architecture/frontend-rendering.md docs/product/glossary.md` → minimal diff

```diff
@@ -163,6 +163,7 @@ The game view is one stacking context inside `<main>`; the canvas, the CSS ambie
 | Game canvas | `0` | `main > canvas` (`position: relative`) |
 | Ambience | `2` | `.game-ambience` (procedural scanline/vignette/corner glow, `pointer-events: none`, `inset: 0`) |
 | Panels and controls | `3` | every Neon Forge panel surface (HUD, upgrades, activity feed, leaderboard, users list, connection banner, phase announcement, `main > section`), `.user-panel`, `.game-runtime-status`, `.game-runtime-error` |
+| Support link | 4 | .support-link (bottom-centre; above the panel layer, below the level banner) |
 | Level banner | `5` | `.level-complete` |
@@ -170,6 +171,8 @@
 The reveal is non-modal: there is no full-screen scrim and no `data-reveal-active` on `<main>`. Under reduced motion the ambience scanline animation is `none` and only the static gradients remain.
 
+**Bottom-centre support link (layer 4).** … [the paragraph recorded verbatim in the grep evidence above]
+
 ## Loading and code splitting
@@ -177,7 +177,7 @@
 ### support link
 
-**Definition:** The optional, single in-game link in the top-right chrome that opens the operator-configured external donations page in a new tab. …
+**Definition:** The optional, single in-game link at the bottom centre of the game shell that opens the operator-configured external donations page in a new tab. It renders as a professional support-button pill — an amber capsule with a warm rim, a dark circular heart badge and an uppercase `Support CubeClicker` label — centred above the bottom edge with safe-area spacing, and it is a native link that keeps its visible focus ring. …
```

## Acceptance audit

- **AC-10 — Documentation → met.** (a) `docs/architecture/frontend-rendering.md` § Game shell
  layering contains the exact row prefix `| Support link | 4 |` (grep exit 0, line 166) and the single
  layer-4 paragraph with the exact values `bottom: calc(1rem + env(safe-area-inset-bottom, 0px))`,
  `5rem`, `4.5rem`, `8.5rem`, `3.5rem`, `(min-width: 721px) and (max-width: 1024px)` and `7.5rem`
  (all greps exit 0), describing the three bands and that the tablet band lifts the corner panels to
  keep them clear of the link. The table keeps panels 3, banner 5, reveal 20, toggle 21 and auth 100
  unchanged around the new layer-4 row, matching the implemented `z-index: 4`.
  (b) `docs/product/glossary.md` § support link contains the exact phrase
  `bottom centre of the game shell` (grep exit 0) with no `top-right chrome` (negated grep exit 0)
  and describes the professional support-button pill; the no-payment/no-advantage/no-account text is
  intact. (c) The `docs/features/README.md` row is proposed above only; the file is not edited.

## Deviations from spec

None. T3 touches only the two owned docs plus this build log; it does not edit source/tests,
`docs/features/README.md`, `status.md`, `tasks.md`, package, container or deploy files, and it makes
no runtime, container or deployment documentation change.

Commit: `5dcb8ba` — `docs: document bottom-centre support link and three-band clearance` on
`feat/donation-button-bottom-center-restyle` (local only, not pushed). A commit cannot embed its own
hash, so `5dcb8ba` is the docs/log commit and this updated line is recorded by the immediate `docs:`
follow-up commit on the same branch; the header records the base commit `c71a57a`.
