# Build log — T1 — Move the support anchor to the bottom-centre shell slot

Task: T1 (2026-11-30)
Branch: `feat/donation-button-bottom-center-restyle` @ `dddb976` (base commit; local commit only, not pushed)
Files changed: `src/frontend/src/App.tsx`, `src/frontend/src/App.test.tsx`,
`src/frontend/src/ui/UserPanel.tsx`, `src/frontend/src/ui/UserPanel.test.tsx`,
`src/frontend/src/donation.ts` (module doc comment only),
`docs/features/donation-button-bottom-center-restyle/build-log-T1.md` (new)
Acceptance: AC-1, AC-2, AC-6, AC-9, AC-11

## What changed & why

- `App` now owns the support slot: `<main>` gains
  `data-support-link={welcomed && supportUrl ? 'true' : 'false'}` after `data-reduced-motion`, and
  the native anchor renders as the last child before `.phase-announcement` when
  `welcomed && supportUrl`. The lazy `useState(() => resolveDonationUrl())` wiring is unchanged.
- `UserPanel` loses the `supportUrl` prop, its default, its doc bullet and the conditional anchor;
  every other prop and all remaining panel markup are byte-identical.
- `donation.ts`: only the module doc comment's ownership sentence changed — `App` resolves the
  URL once per mount and renders the anchor as a direct `<main>` child when welcomed. Resolver,
  JSDoc, `DONATION_URL_ENV_VAR` and invalid-input behaviour are byte-identical; `donation.test.ts`
  untouched.
- Tests: the `UserPanel` support-link helpers/describe are removed (panel markup tests unchanged);
  the `App` donation describe now pins the shell slot, exact SSR anchor, accessible name/focus,
  the `true`/`false` marker, pre-welcome/verify-route absence and zero session command calls.
- No CSS change: T2 owns the bottom-centre placement/restyle rules.

## Decisions

- The anchor was placed after the auth-menu block and immediately before `.phase-announcement`, so
  `link.nextElementSibling` is the live region in every gate state (the plan's "last child before
  the live region" contract), not just when the menu is closed.
- `shellHtml` and the pinned reduced-motion `<main>` assertion gained `data-support-link="false"`,
  matching the unset environment used by those cases (the helper always has the marker false).
- The old `html.not.toContain('support-link')` guards became `not.toContain('class="support-link"')`
  (and `occurrences(...) === 0`), because the new `data-support-link` marker itself contains the
  substring `support-link`; the assertions stay exact and are not weakened.
- The DOM location test asserts `link.parentElement === main` plus
  `link.parentElement?.tagName === 'MAIN'` and `link.nextElementSibling?.className ===
  'phase-announcement'`, avoiding a null-unsafe direct dereference under strict TypeScript.
- `donation.ts`'s ownership sentence was reflowed across three comment lines (still only the
  module doc comment; `git diff` below shows no code line changed).

## Testing-bar note

- Unit tier: the pure resolver (`donation.test.ts`) is unchanged and re-ran green in the workspace
  run; no resolver behaviour changed.
- Integration tier: `App.test.tsx` renders the real shell (DOM render and `renderToStaticMarkup`)
  and exercises the real `App`/`UserPanel` composition; `UserPanel.test.tsx` keeps the SSR
  component tier for the unchanged panel markup (and no longer renders an anchor).
- CSS cascade/`@media` evidence belongs to T2 (`game-view.css.test.ts`); T1 makes no CSS change.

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
 ✓ src/ui/SpaceshipCustomizationPanel.test.tsx (75 tests) 1643ms
 ✓ src/ui/AuthForms.test.tsx (60 tests) 1939ms

 Test Files  84 passed (84)
      Tests  2897 passed (2897)
   Start at  19:54:57
   Duration  4.40s (transform 9.34s, setup 0ms, collect 28.32s, tests 18.17s, environment 12.26s, prepare 7.99s)

TEST_EXIT=0
```

(The run still prints the pre-existing jsdom/three `getContext`/WebGL warnings from
`SpaceshipCustomizationPanel.test.tsx`; no failures.)

### `npm run coverage --workspace @cubeclicker/frontend` → exit 0

```
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.79 |    98.6 |   97.22 |
 src               |   88.92 |    86.84 |   95.74 |   88.92 |
  App.tsx          |   87.03 |     83.8 |   96.42 |   87.03 | ...41-443,465-466
  donation.ts      |     100 |    93.33 |     100 |     100 | 53
...
 src/ui            |   97.77 |    95.23 |   99.11 |   97.77 |
  UserPanel.tsx    |     100 |      100 |     100 |     100 |
...
 Test Files  84 passed (84)
      Tests  2897 passed (2897)
COVERAGE_EXIT=0
```

Thresholds 80 on statements/branches/functions/lines are configured per workspace; the run exits
0 (no threshold error). Aggregate: **97.22 / 96.79 / 98.6 / 97.22**. Changed files:
`App.tsx` 87.03 / 83.8 / 96.42 / 87.03, `donation.ts` 100 / 93.33 / 100 / 100,
`UserPanel.tsx` 100 / 100 / 100 / 100.

### `git diff --name-only` (scope audit)

```
src/frontend/src/App.test.tsx
src/frontend/src/App.tsx
src/frontend/src/donation.ts
src/frontend/src/ui/UserPanel.test.tsx
src/frontend/src/ui/UserPanel.tsx
```

`git diff src/frontend/src/donation.ts` touches only the module doc comment lines:

```diff
@@ -3,8 +3,9 @@
  * Layer: `src/**` — the pure, build-time resolver for the optional external support link.
  * The module is dependency-free: no DOM, no session/transport import, no timers, no
- * storage. `App` resolves the URL once per mount and hands it to `UserPanel` as a prop, so
- * `null` means "render no link": an unset, empty, malformed or unsafe value fails closed.
+ * storage. `App` resolves the URL once per mount and renders the anchor as a direct `<main>`
+ * child when welcomed, so `null` means "render no link": an unset, empty, malformed or
+ * unsafe value fails closed.
```

No CSS, docs (other than this log), package, config, backend, compose/Docker/deploy file changed.
The untracked feature artifact directory (`spec.md`, `plan.md`, `tasks.md`, `status.md`,
`reviews/`) is orchestrator-owned and left untouched/unstaged.

## Acceptance audit

- **AC-1 — Conditional rendering and shell location → met.** `App.test.tsx`: exactly one
  `.support-link` with a valid value; `link.parentElement === main` and tagName `MAIN`;
  `link.nextElementSibling.className === 'phase-announcement'`; `data-support-link="true"`;
  zero links + `data-support-link="false"` for unset/empty/non-https; zero links with a valid URL
  before welcome; the verify-route shell has no `data-support-link` attribute; the golden welcomed
  shell equals `shellHtml` with the single new false marker. `UserPanel.test.tsx` keeps every
  exact panel-markup assertion green with the prop removed.
- **AC-2 — Markup contract → met.** SSR `occurrences(html, SUPPORT_ANCHOR)` is exactly 1 with the
  byte-identical
  `<a class="support-link" href="https://donate.example.test/give" target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`,
  followed directly by the phase announcement and `</main>`; DOM assertions pin `A`, exact text,
  `href`, `target`, `rel`, `aria-label`, no `onclick`, no `role`, no `type`, no nested element;
  exactly one occurrence of the configured URL (no appended query).
- **AC-6 (DOM half) → met.** `getByRole('link', { name: 'Support CubeClicker (opens in a new tab)' })`
  resolves the anchor, label-in-name holds, and `link.focus()` moves `document.activeElement` to
  it. T2 owns the CSS focus-ring/44 px evidence.
- **AC-9 — No gameplay, economy or identity coupling → met.** The five session command/event
  fakes (`join`, `retryConnection`, `purchaseUpgrade`, `openLootbox`, `spectateMember`) receive
  zero calls while the link renders; `useSyncExternalStore` framework reads are not asserted as
  zero (they are required on every render). The `href` equals the resolver output exactly; the
  diff contains no backend/protocol/economy/persistence file.
- **AC-11 — Scope containment (T1 slice) → met.** Only the five owned frontend files changed;
  `donation.ts` is comment-only and `donation.test.ts` is unchanged; no config/container/deploy
  file touched. (The feature-level AC also covers T2's CSS and T3's docs, which are later tasks.)

## Deviations from spec

None. T1 deliberately leaves `game-view.css` and its guard untouched (T2) and does not edit
`docs/features/README.md`/`status.md`/`tasks.md` (orchestrator-owned; T3 owns the docs pass).

Commit: `e7f7d93` — `feat: move support link to bottom-centre shell slot` on
`feat/donation-button-bottom-center-restyle` (local only, not pushed). A commit cannot embed its
own hash, so the code/tests/log commit is `e7f7d93` and this hash is recorded by the immediate
`docs:` follow-up commit on the same branch; the header records the base commit `dddb976`.
