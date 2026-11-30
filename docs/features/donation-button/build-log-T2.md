# Build log — T2 — Render the conditional support link in the top-right chrome

Task: T2 (2026-11-30)
Branch: `main` @ `8652d97` (T1 commit; local commit only, not pushed)
Files changed: `src/frontend/src/ui/UserPanel.tsx`, `src/frontend/src/ui/UserPanel.test.tsx`, `src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/game-view.css.test.ts`, `docs/features/donation-button/build-log-T2.md` (new)
Acceptance: AC-1, AC-2, AC-4, AC-6, AC-7, AC-8

## T1 handoff assumption

T1 is complete (`8652d97`) and ships the pure `src/frontend/src/donation.ts`
(`DONATION_URL_ENV_VAR = 'VITE_DONATION_URL'`, `resolveDonationUrl(...): string | null`, https-only,
no credentials). T2 consumes only the resolved value through a new optional `supportUrl` prop; it does
not import the resolver and does not edit `App.tsx`/`App.test.tsx` (T3 owns the shell wiring). No T1
file is touched.

## What changed & why

- `UserPanel` gains `supportUrl?: string | null` (default `null`); a truthy value renders the pinned
  native anchor after the spectate `Return to my cube` button and before an open `Crew` section, and
  an omitted/`null`/empty value leaves every existing prop and byte of markup unchanged.
- The anchor is exactly `<a class="support-link" href={supportUrl} target="_blank"
  rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support
  CubeClicker</a>`: native navigation, no handler, no role/type override, no nested content.
- `game-view.css` gains the four pinned `.support-link` rules (base, `::before` heart, `:hover`,
  `:focus-visible`) with the plan's exact declarations: 44 px target, `border-box`,
  `max-width: 100%`, `white-space: normal`, `text-decoration: none`, focus
  `2px solid var(--gf-focus)` / `offset 2px`; no `position`, `inset`, `z-index`, `transition`,
  `animation` or `transform`, and no rule in the 720 px band hides or repositions it.
- Tests: exact SSR string with the prop (and unchanged exact markup for omitted/`null`/empty),
  stack order, `getByRole('link', …)` + new-tab/handler-free attribute audit, `focus()` →
  `document.activeElement`, plus CSS declaration/absence guards and a stylesheet cascade check.

## Decisions

- Placement and styling follow plan decision 2/6/7 verbatim: prop seam on the accepted component
  (no wrapper, no `app.css` placement change), CSS-only decorative heart (no icon component).
- The anchor is emitted in the plan's exact JSX attribute order; React 19 SSR emitted the pinned
  string as written on the first run, so no order adjustment was needed.
- `supportUrl=''` is treated as absent by the component's truthy check (the resolver already maps
  whitespace/invalid values to `null`, pinned by T1), so the panel can never render an empty `href`.
- `game-view.css` is not a TypeScript module, so its coverage evidence is the declaration guard plus
  the jsdom cascade test; `UserPanel.tsx` itself is 100 % on all four metrics.

## Testing bar

- Unit / static: `game-view.css.test.ts` pins the exact declaration lists and the absence list.
- Integration: `UserPanel.test.tsx` renders the real component through SSR and jsdom (role/name,
  exact markup, order, focus); the CSS cascade test injects the real stylesheets over real markup.
- No container/service boundary is touched by T2 (static client-local markup; T4/T6 run the
  container proof), so no smoke run belongs to this task.

## Evidence

### `npm run lint` → exit 0

```
> lint
> eslint .

EXIT: 0
```

### `npm run typecheck` → exit 0

```
> typecheck
> npm run typecheck --workspaces --if-present


> typecheck
> tsc --noEmit


> typecheck
> tsc --noEmit

EXIT: 0
```

### `npm test --workspace @cubeclicker/frontend` → exit 0

```
 Test Files  84 passed (84)
      Tests  2893 passed (2893)
   Start at  13:48:37
   Duration  4.50s (transform 10.61s, setup 0ms, collect 28.48s, tests 18.96s, environment 12.89s, prepare 6.54s)
```

(The run also prints pre-existing jsdom/three `getContext`/WebGL warnings from
`SpaceshipCustomizationPanel.test.tsx`; no failures. Baseline was 2884 tests at T1; T2 adds 9.)

Focused proof run — `npx vitest run src/ui/UserPanel.test.tsx src/ui/game-view.css.test.ts --reporter=verbose` → exit 0:

```
 ✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > declares the exact raised pill with the 44 px target and wrap safeguards 0ms
 ✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > renders the decorative heart glyph and the pinned hover/focus states 0ms
 ✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > declares no position, layer, motion or transform and no hiding rule at 720 px (AC-4, AC-8) 0ms
 ✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > cascades the pill metrics onto real markup 166ms
 ✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > keeps the exact panel markup when supportUrl is omitted, null or empty (AC-1) 1ms
 ✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > renders the exact pinned anchor after the toggle when supportUrl is set (AC-2) 1ms
 ✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > stacks the support link after Users on Server and the optional return, before the open crew list (AC-4) 1ms
 ✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > exposes a native link with the announced new-tab name and no handler or override (AC-2, AC-6) 83ms
 ✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > moves document.activeElement to the support link on focus (AC-6) 8ms

 Test Files  2 passed (2)
      Tests  126 passed (126)
```

### `npm run coverage --workspace @cubeclicker/frontend` → exit 0

```
 Test Files  84 passed (84)
      Tests  2893 passed (2893)
   Start at  13:48:55
   Duration  6.40s (transform 12.07s, setup 0ms, collect 28.76s, tests 28.95s, environment 14.23s, prepare 8.52s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.78 |    98.6 |   97.22 |                   
 src               |    88.7 |    86.48 |   95.74 |    88.7 |                   
  App.tsx          |   86.72 |    83.25 |   96.42 |   86.72 | ...35-437,459-460 
  browser-env.ts   |   93.65 |      100 |   92.85 |   93.65 | 76-79             
  config.ts        |     100 |      100 |     100 |     100 |                   
  donation.ts      |     100 |    92.85 |     100 |     100 | 52                
 src/auth          |   97.14 |     87.2 |   96.29 |   97.14 |                   
  api.ts           |    97.1 |    89.42 |     100 |    97.1 | ...55,173-174,249 
  store.ts         |   97.18 |    85.04 |   93.93 |   97.18 | ...63-164,190-193 
 src/game          |   97.02 |    99.51 |   99.16 |   97.02 |                   
  board.ts         |     100 |      100 |     100 |     100 |                   
  economy.ts       |     100 |      100 |     100 |     100 |                   
  effects.ts       |     100 |      100 |     100 |     100 |                   
  engine.ts        |   99.48 |      100 |     100 |   99.48 | 987-988,1297-1298 
  motion.ts        |     100 |      100 |     100 |     100 |                   
  parts-v2.ts      |     100 |      100 |     100 |     100 |                   
  parts-v3.ts      |     100 |      100 |     100 |     100 |                   
  parts.ts         |     100 |      100 |     100 |     100 |                   
  progression.ts   |     100 |      100 |     100 |     100 |                   
  reveal-motion.ts |     100 |      100 |     100 |     100 |                   
  rotation.ts      |     100 |      100 |     100 |     100 |                   
  session.ts       |   91.51 |    98.96 |   97.61 |   91.51 | ...1852,1989-1990 
  ship-forms.ts    |     100 |      100 |     100 |     100 |                   
  types.ts         |     100 |      100 |     100 |     100 |                   
  upgrades.ts      |   94.44 |    93.33 |     100 |   94.44 | 41-42             
 src/input         |     100 |      100 |     100 |     100 |                   
  gestures.ts      |     100 |      100 |     100 |     100 |                   
  keyboard.ts      |     100 |      100 |     100 |     100 |                   
 src/multiplayer   |   95.77 |    97.56 |   98.03 |   95.77 |                   
  ...y-lifetime.ts |     100 |      100 |     100 |     100 |                   
  protocol.ts      |   93.47 |    97.41 |   95.65 |   93.47 | ...1706,1710-1721 
  server-state.ts  |   97.97 |    96.15 |     100 |   97.97 | ...44,446-447,510 
  spectate.ts      |     100 |      100 |     100 |     100 |                   
  transport.ts     |   99.49 |      100 |     100 |   99.49 | 200               
 src/perf          |     100 |      100 |     100 |     100 |                   
  overlay.ts       |     100 |      100 |     100 |     100 |                   
 src/render        |   98.68 |    98.84 |   98.98 |   98.68 |                   
  ...round-life.ts |     100 |      100 |     100 |     100 |                   
  ...c-backdrop.ts |      99 |      100 |     100 |      99 | 299-300           
  cube-view.ts     |   99.29 |      100 |     100 |   99.29 | 344-345           
  cursor-ship.ts   |   99.58 |    98.18 |     100 |   99.58 | 228-229           
  ...ct-effects.ts |   98.64 |      100 |     100 |   98.64 | ...49-350,474-475 
  ...box-reveal.ts |     100 |      100 |     100 |     100 |                   
  nebula.ts        |     100 |      100 |     100 |     100 |                   
  particles.ts     |     100 |      100 |     100 |     100 |                   
  picking.ts       |     100 |      100 |     100 |     100 |                   
  ...processing.ts |     100 |      100 |     100 |     100 |                   
  preview.ts       |     100 |      100 |     100 |     100 |                   
  quality.ts       |   98.31 |      100 |     100 |   98.31 | 316-317,400-401   
  remote-ship.ts   |     100 |    97.93 |     100 |     100 | 509,516           
  scene.ts         |   97.32 |      100 |      96 |   97.32 | ...1202,1210-1211 
  ship-motion.ts   |     100 |      100 |     100 |     100 |                   
  shot-visuals.ts  |     100 |      100 |     100 |     100 |                   
  ...ship-model.ts |     100 |      100 |     100 |     100 |                   
  spaceship.ts     |   96.33 |      100 |   97.29 |   96.33 | ...23-724,750-753 
  ...ate-travel.ts |     100 |      100 |     100 |     100 |                   
  starfield.ts     |     100 |      100 |     100 |     100 |                   
  targeting.ts     |   95.78 |      100 |     100 |   95.78 | ...64-166,178-179 
  webgl.ts         |     100 |      100 |     100 |     100 |                   
  world.ts         |   97.56 |    90.98 |     100 |   97.56 | ...09-510,544-545 
 src/ui            |   97.78 |    95.24 |   99.11 |   97.78 |                   
  ActivityFeed.tsx |     100 |      100 |     100 |     100 |                   
  AuthForms.tsx    |   99.39 |    97.81 |     100 |   99.39 | 295-296           
  AuthMenu.tsx     |     100 |      100 |     100 |     100 |                   
  ...ionBanner.tsx |     100 |      100 |     100 |     100 |                   
  ...ionToggle.tsx |     100 |      100 |     100 |     100 |                   
  ...tionPanel.tsx |   91.66 |    86.66 |     100 |   91.66 | 60-61,66-67       
  GameCanvas.tsx   |   96.61 |       95 |     100 |   96.61 | 62-63             
  Hud.tsx          |     100 |      100 |     100 |     100 |                   
  Leaderboard.tsx  |     100 |      100 |     100 |     100 |                   
  ...eteBanner.tsx |     100 |      100 |     100 |     100 |                   
  ...boxReveal.tsx |   98.24 |    94.89 |     100 |   98.24 | 154-155,275-276   
  PerfOverlay.tsx  |   98.52 |      100 |     100 |   98.52 | 84                
  ...tionPanel.tsx |   96.35 |    91.33 |     100 |   96.35 | ...05-406,435-436 
  ...ipPreview.tsx |   86.99 |    77.41 |      75 |   86.99 | ...27-128,133-134 
  ...adesPanel.tsx |    97.1 |    91.89 |     100 |    97.1 | 84-85,103-104     
  UserPanel.tsx    |     100 |      100 |     100 |     100 |                   
  ...onPending.tsx |     100 |      100 |     100 |     100 |                   
  VerifyEmail.tsx  |     100 |      100 |     100 |     100 |                   
  hangar-tabs.ts   |     100 |      100 |     100 |     100 |                   
  icons.tsx        |     100 |      100 |     100 |     100 |                   
  theme.ts         |     100 |      100 |     100 |     100 |                   
 src/ws            |   95.34 |    92.85 |     100 |   95.34 |                   
  connection.ts    |   95.34 |    92.85 |     100 |   95.34 | 53-54,99-100      
-------------------|---------|----------|---------|---------|-------------------

```

Thresholds 80 on statements/branches/functions/lines are configured in
`src/frontend/vitest.config.ts`; the run exits 0 (no threshold error). Aggregate:
**97.22 / 96.78 / 98.6 / 97.22**. Touched production file row: `UserPanel.tsx` 100 / 100 / 100 / 100;
`game-view.css` is CSS (not instrumented) and is covered by the declaration and cascade tests.

### Scope audit — `git diff --name-only`

```
docs/features/README.md
src/frontend/src/ui/UserPanel.test.tsx
src/frontend/src/ui/UserPanel.tsx
src/frontend/src/ui/game-view.css
src/frontend/src/ui/game-view.css.test.ts
```

`docs/features/README.md` was already modified before this task (orchestrator-owned; untouched by
T2 and not staged). The T2 commit stages only the four owned source files and this build log. No
`App.tsx`/`App.test.tsx`, backend, protocol, shared config, dependency or lockfile change.

## Acceptance audit

- **AC-1 — Conditional rendering → met.** `UserPanel.test.tsx` asserts the exact unchanged panel
  markup for omitted, `null` and `''` `supportUrl`, and the exact anchor-bearing markup when set;
  T3 adds the App-level `VITE_DONATION_URL` cases.
- **AC-2 — Link markup contract → met.** The exact pinned SSR string is `toBe`-asserted; the rendered
  element is a native `A` with exact `href`, `target="_blank"`, `rel="noopener noreferrer"` and
  `aria-label`, no `onclick`, no `role`, no `type` and no child nodes.
- **AC-4 — Placement, no new layer → met.** Order assertion pins
  `users-badge < Return to my cube < support-link < users-list` (and toggle `< support-link < users-list`
  when not spectating); the CSS guard proves no `position`, `inset` or `z-index` on any
  `.support-link` rule, so the layer table is unchanged.
- **AC-6 — Accessibility → met.** `getByRole('link', { name: 'Support CubeClicker (opens in a new tab)' })`
  resolves the anchor, the visible label is a prefix of the accessible name, `link.focus()` sets
  `document.activeElement` to it, and the CSS pins `min-height: 44px`, the decorative `::before`
  heart and `outline: 2px solid var(--gf-focus); outline-offset: 2px`.
- **AC-7 — Responsive fit → met.** Base rule pins `box-sizing: border-box`, `max-width: 100%` and
  `white-space: normal`; the test proves the `max-width: 720px` block contains no `.support-link` rule
  (nothing hides or repositions it) inside the accepted 8.5rem `.user-panel` clamp.
- **AC-8 — Reduced motion → met.** The absence guard sweeps the base, `::before`, `:hover` and
  `:focus-visible` rules for `transition`, `animation` and `transform` (also `position`, `inset`,
  `z-index`); no new motion entry is needed.

## Deviations from spec

None. No dependency added, no assertion weakened, no out-of-scope edit.

## Documentation

T2 changes a user-facing surface but the feature documentation pass is owned by T5
(`README.md`, `docs/architecture/*`, `docs/product/*`); no documentation file belongs to this task.
`docs/features/README.md` stays orchestrator-owned and untouched.
