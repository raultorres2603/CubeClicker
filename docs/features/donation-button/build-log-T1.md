# Build log — T1 — Donation URL resolver

Task: T1 (2026-11-30)
Branch: `main` @ `d046275` (local commit only; not pushed)
Files changed: `src/frontend/src/donation.ts` (new), `src/frontend/src/donation.test.ts` (new), `docs/features/donation-button/build-log-T1.md` (new)
Acceptance: AC-3

## What changed & why

- Added the pure, dependency-free `src/frontend/src/donation.ts`: `DONATION_URL_ENV_VAR = 'VITE_DONATION_URL'` and `resolveDonationUrl(env = import.meta.env)`.
- Resolution order per plan § Interfaces: non-string → `null`; `trim()`; empty → `null`; `new URL` failure → `null`; `protocol !== 'https:'` → `null`; empty `hostname` → `null`; non-empty `username` or `password` → `null`; otherwise `parsed.href` (bare host normalizes to a trailing `/`).
- Added `src/frontend/src/donation.test.ts` pinning the exact T1 table: variable name, three accepted/normalization cases and twelve rejected cases (two concrete credential fixtures: username-only and password-with-empty-username), all with concrete `toBe`/`toBeNull` assertions. No DOM, no timers.
- No other production file changed; no dependency added.

## Decisions

- Followed the existing `perf/overlay.ts` pattern for the default parameter (`env: Record<string, unknown> = import.meta.env as unknown as Record<string, unknown>`), so the shell can call `resolveDonationUrl()` and tests inject explicit records.
- `VITE_DONATION_URL` stays out of `vite.config.ts`'s `define` (plan decision 8), so `vi.stubEnv` remains effective; the default-environment test uses `vi.stubEnv` + `vi.unstubAllEnvs()` like `perf/overlay.test.ts`.
- The rejected table is literal (`{ VITE_DONATION_URL: … }` spelled out per row) rather than keyed off the exported constant, so the test pins the real variable name independently of the implementation.
- One harmless observation: the `hostname === ''` guard (line 52) is defensively unreachable through WHATWG `new URL` for the special `https:` scheme — every hostless `https://` form throws instead — but the plan's interface contract requires the rule, so it stays; it is the only uncovered branch in the file and aggregate coverage remains far above the gate (documented below).

## Testing-bar note (integration tier)

T1 is a pure module with no integration boundary: it performs no I/O, has no framework, no DOM and no wire. Its integration surface (App → `UserPanel` anchor) is the subject of T2/T3, whose `files_owned` forbid changes here. Documented exception per the web-implementation testing bar; unit tier is complete and the integration tier lands in T3.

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
 ✓ src/donation.test.ts (17 tests) 6ms
...
 Test Files  84 passed (84)
      Tests  2884 passed (2884)
   Start at  13:43:19
   Duration  4.78s (transform 11.43s, setup 0ms, collect 31.20s, tests 19.30s, environment 13.23s, prepare 7.05s)
```

(The run also prints pre-existing jsdom/three `getContext`/WebGL warnings from `SpaceshipCustomizationPanel.test.tsx`; no failures.)

### `npm run coverage --workspace @cubeclicker/frontend` → exit 0

```
> coverage
> vitest run --coverage

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
      Coverage enabled with v8
...
 Test Files  84 passed (84)
      Tests  2884 passed (2884)
   Start at  13:43:26
   Duration  6.36s (transform 10.33s, setup 0ms, collect 30.91s, tests 29.11s, environment 14.35s, prepare 8.42s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.78 |    98.6 |   97.22 |                   
 src               |    88.7 |    86.43 |   95.74 |    88.7 |                   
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
 src/ui            |   97.77 |    95.23 |   99.11 |   97.77 |                   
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

Thresholds 80 on statements/branches/functions/lines are configured in `src/frontend/vitest.config.ts`; the run exits 0 (no threshold error). Aggregate: 97.22 / 96.78 / 98.6 / 97.22.

### `git status --short` (scope audit)

```
 M docs/features/README.md
?? docs/features/donation-button/
?? src/frontend/src/donation.test.ts
?? src/frontend/src/donation.ts
```

`docs/features/README.md` was already modified before this task (orchestrator-owned, untouched by T1); `docs/features/donation-button/` is the untracked feature artifact directory. The T1 commit stages only the two source files and this build log.

## Acceptance audit

- AC-3 → met: `DONATION_URL_ENV_VAR` pinned exactly (`donation.test.ts` `toBe('VITE_DONATION_URL')`); `new URL(value.trim()).href` returned for `https://donate.example.test/give?monthly=1` (unchanged), the trimmed input and the bare host (`https://donate.example.test/`); `null` pinned for missing key, `42`, `''`, `'   '`, `http://`, `javascript:`, `data:`, protocol-relative, relative, scheme-only `https://`, username-bearing `https://support@donate.example.test/give` and password-with-empty-username `https://:placeholder@donate.example.test/give`. Evidence: 17/17 tests pass and the coverage row above.
- Integration tier → documented exception (see § Testing-bar note); T2/T3 own the shell integration.

Deviations from spec: none. No other production file changed; no dependency, config or lockfile change.
Documentation: T1 adds no user-facing behavior or configuration, and T5 owns the feature documentation pass (README, architecture and product docs), so no doc edit belongs to this task.
