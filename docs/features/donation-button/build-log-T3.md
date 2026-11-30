# Build log — T3 — Wire the resolver through the shell

Task: T3 (2026-11-30)
Branch: `main` @ `1c428c7` (T2 commit; local commits only, not pushed)
Files changed: `src/frontend/src/App.tsx`, `src/frontend/src/App.test.tsx`, `docs/features/donation-button/build-log-T3.md` (new)
Acceptance: AC-1, AC-5, AC-11

## What changed & why

- `App.tsx` imports `resolveDonationUrl` from `./donation` and resolves the build-time URL once
  per mount in a lazy `useState` initializer (`const [supportUrl] = useState<string | null>(() =>
  resolveDonationUrl())`), beside the other composition-root state.
- The resolved value is passed to `<UserPanel … supportUrl={supportUrl} />`; `UserPanel` (T2) owns
  the conditional anchor, so `null` renders no link and an accepted URL renders exactly one.
- No per-frame work: App re-renders every frame, but the lazy initializer runs only on the first
  mount and the environment is never re-parsed (plan § Architecture — Wiring).
- Tests (`App.test.tsx`, jsdom + SSR): one link with the exact `href`/`target`/`rel` when
  `VITE_DONATION_URL=https://donate.example.test/give`; the exact anchor serialized once with no
  appended query; the pre-existing golden welcomed shell byte-identical when the variable is unset;
  zero links for `''` and `http://…`; no session command invoked by rendering.

## Decisions

- The resolver is called with its default `import.meta.env` argument (no `env` injection from
  `App`): the value is build-time configuration, and `VITE_DONATION_URL` is deliberately absent
  from `vite.config.ts`'s `define`, so `vi.stubEnv` stays effective (plan decision 8).
- The lazy `useState` keeps the read out of the render body on subsequent frames; `null` is the
  fail-closed default, so the panel receives exactly the T2 contract (`supportUrl?: string | null`).
- Exact-href assertions use the path URL `https://donate.example.test/give`, which `new URL().href`
  leaves unchanged; the bare-host trailing-`/` normalization stays pinned by `donation.test.ts` (T1).
- App-level tests read the real `import.meta.env` path through `vi.stubEnv`; the existing top-level
  `afterEach(() => vi.unstubAllEnvs())` restores the environment, so no new cleanup was added.

## Testing bar

- Unit tier: the resolver itself is covered by `donation.test.ts` (T1); T3 adds nothing pure.
- Integration tier: `App.test.tsx` composes the real `App` with the real `UserPanel` and an injected
  session fake in jsdom, plus `renderToStaticMarkup` SSR to pin the serialized anchor byte-for-byte.
- No container/service boundary is touched (static client-local markup; T4/T6 run the container
  proof), so no smoke run belongs to this task.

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
      Tests  2899 passed (2899)
   Start at  13:54:12
   Duration  4.59s (transform 12.44s, setup 0ms, collect 28.89s, tests 19.25s, environment 12.47s, prepare 7.80s)
```

(The run also prints the pre-existing jsdom/three `getContext`/WebGL warnings from
`SpaceshipCustomizationPanel.test.tsx`; no failures. Baseline was 2893 tests at T2; T3 adds 6.
`App.test.tsx` alone: 68 tests.)

Focused proof run — `npx vitest run src/App.test.tsx --reporter=verbose` → exit 0:

```
 ✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > renders exactly one support link with the resolved href and new-tab semantics (AC-1, AC-5) 5ms
 ✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > serializes the exact anchor once and appends no query in SSR markup (AC-1, AC-5) 2ms
 ✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > keeps the golden welcomed shell unchanged when the variable is unset (AC-1, AC-11) 1ms
 ✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > renders no support link for an empty value (AC-1) 5ms
 ✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > renders no support link for a non-https value (AC-1) 2ms
 ✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > calls no session command while rendering the link (AC-5) 5ms
 Test Files  1 passed (1)
      Tests  68 passed (68)
```

### `npm run coverage --workspace @cubeclicker/frontend` → exit 0

```
 Test Files  84 passed (84)
      Tests  2899 passed (2899)
   Start at  13:55:33
   Duration  6.11s (transform 10.98s, setup 0ms, collect 28.22s, tests 29.30s, environment 14.31s, prepare 8.80s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.79 |    98.6 |   97.22 |                   
 src               |   88.75 |    86.53 |   95.74 |   88.75 |                   
  App.tsx          |   86.79 |    83.33 |   96.42 |   86.79 | ...41-443,465-466 
  browser-env.ts   |   93.65 |      100 |   92.85 |   93.65 | 76-79             
  config.ts        |     100 |      100 |     100 |     100 |                   
  donation.ts      |     100 |    93.33 |     100 |     100 | 52                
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
 src/ui            |   97.78 |    95.25 |   99.11 |   97.78 |                   
  ActivityFeed.tsx |     100 |      100 |     100 |     100 |                   
  AuthForms.tsx    |   99.39 |    97.82 |     100 |   99.39 | 295-296           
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
**97.22 / 96.79 / 98.6 / 97.22**. Touched-file rows: `App.tsx` 86.79 / 83.33 / 96.42 / 86.79
(the new lazy initializer line is exercised by every App test; the remaining uncovered lines are
pre-existing shell paths), `UserPanel.tsx` 100 / 100 / 100 / 100 (T2, unchanged),
`donation.ts` 100 / 93.33 / 100 / 100 (T1, unchanged).

### Scope audit — `git diff --name-only`

```
docs/features/README.md
src/frontend/src/App.test.tsx
src/frontend/src/App.tsx
```

`docs/features/README.md` was already modified before this task (orchestrator-owned; untouched by
T3 and not staged). The T3 commit stages only the two owned source files and this build log. No
`src/backend/**`, `package.json`, `package-lock.json`, `src/frontend/vite.config.ts`,
`src/frontend/nginx.conf`, `src/frontend/vercel.json`, `render.yaml`, `compose.yaml` or dependency
change.

## Acceptance audit

- **AC-1 — Conditional rendering → met.** With
  `vi.stubEnv('VITE_DONATION_URL', 'https://donate.example.test/give')` the jsdom render finds
  exactly one `.support-link` (`toHaveLength(1)`); unset, `''` and
  `http://donate.example.test/give` each render zero (`toHaveLength(0)` / exact shell equality with
  no `support-link`). The T2 `UserPanel` tests pin the omitted/`null` markup.
- **AC-5 — No gameplay, economy or identity coupling → met.** The five session fakes (`join`,
  `retryConnection`, `purchaseUpgrade`, `openLootbox`, `spectateMember`) are all asserted
  `toHaveBeenCalledTimes(0)` while the link renders; the SSR anchor is pinned byte-for-byte with
  `href="https://donate.example.test/give"` (resolver output, no appended query; the URL occurs
  exactly once). The scope audit shows no backend, protocol, economy or persistence file.
- **AC-11 — Scope containment → met.** `git diff --name-only` lists only `App.tsx` and
  `App.test.tsx` from the tracked application tree (plus the pre-existing orchestrator edit to
  `docs/features/README.md`, not staged); no backend, dependency, build-config or deploy-config
  file changed.

## Deviations from spec

None. No dependency added, no assertion weakened, no out-of-scope edit.

## Documentation

T3 changes no user-facing copy or configuration surface by itself: the link renders only after T4
wires `VITE_DONATION_URL` through compose/Docker/Vercel, and the documentation pass is owned by T5
(`README.md`, `docs/architecture/*`, `docs/product/*`). No documentation file belongs to this task;
`docs/features/README.md` stays orchestrator-owned and untouched.
