# Build log — T1 — Remove backend runtime upgrade behavior

Task: T1 (2026-12-03)
Branch: `feat/remove-upgrades`
Preflight: planning artifacts committed first as `af7fae2` (`docs: add remove-upgrades planning artifacts`), staging only `docs/features/remove-upgrades/`.

Files changed:
- `src/backend/src/game/economy.ts`
- `src/backend/src/game/economy.test.ts`
- `src/backend/src/game/protocol.ts`
- `src/backend/src/game/protocol.test.ts`
- `src/backend/src/game/hub.ts`
- `src/backend/src/game/hub.test.ts`
- `src/backend/src/app.test.ts`
- `src/backend/src/observability/metrics.ts`
- `src/backend/src/observability/metrics.test.ts`
- `docs/features/remove-upgrades/build-log-T1.md`

What changed & why:
- `economy.ts`: removed the `UpgradeState`/`miniCubeMultiplier` imports and `idleMultiplier`; `idleCoins(elapsedMs)` now returns the unmultiplied base rate (0 below 60 s, 8 h cap, 0.01/s, rounded once).
- `protocol.ts`: removed the upgrade error codes, `purchaseUpgrade` client frame, `upgradesUpdate` server frame, `UpgradeState`, `Placement.upgrades`, welcome/worldEntered `upgrades`, the decode case, builders, and the copier.
- `hub.ts`: removed `Member.upgrades`, the upgrades import block, `upgradeRevisions`, the join upgrade read/fallback, `upgradesOfAccountMember`, `applyUpgradeSnapshot`, `broadcastUpgradesUpdate`, `handlePurchaseUpgrade`, its dispatch branch, and the close cleanup; `revisionStateForTesting()` returns only `{ economyRevisions }`. Mini-cubes credit `roundCoins(COINS_PER_MINI_CUBE)`, completions `roundCoins(COINS_PER_CUBE * (bonus ? 2 : 1))` with `elapsedMs <= thresholdSeconds(previousGridSize) * 1000`, idle uses `idleCoins(elapsed)`.
- `metrics.ts`: removed `purchaseUpgrade` from the received allow-list, `upgradesUpdate` from both outbound allow-lists, and `cubeclicker_upgrade_revision_rejections_total`; the catalog is 29 metrics.
- Tests: base-economy expectations with concrete values, removed upgrade codec/purchase/revision/multiplier tests, added removed-frame codec negatives and the AC-4 real-WebSocket stale-frame integration test.

Decisions:
- Kept `src/backend/src/game/upgrades.ts` and the repository's upgrade methods untouched, per the task notes (T2 deletes them). `hub.ts` and `economy.ts` no longer import the catalog.
- AC-4's metric proof uses the real `/metrics` scrape inside the app integration test (`cubeclicker_ws_messages_received_total{type="invalid"} 1`, no `purchaseUpgrade`/`upgradesUpdate` text) in addition to the label-list pins in `metrics.test.ts`; the containerized smoke half is T6.
- AC-6/AC-7 are pinned on the recorded completion credit delta (`creditDeltas.at(-1)`): exactly `10` at 0 ms and at exactly 15,000 ms, exactly `5` at 15,001 ms.

Evidence:

- `npm run lint` → exit 0 (no output):
```
> lint
> eslint .
```

- `npm run typecheck -w @cubeclicker/backend` → exit 0:
```
> typecheck
> tsc --noEmit
```

- `npm run typecheck` (whole repo) → exit 2, the only failure is in T5-owned, untouched frontend CSS-test content (`src/frontend/src/ui/game-view.css.test.ts:2627` still indexes `MOTION.upgradePulseMs`, which T4 removed from `motion.ts`; T5 owns the CSS-test update). The backend workspace typecheck above passes:
```
> typecheck
> npm run typecheck --workspaces --if-present

> typecheck
> tsc --noEmit

> typecheck
> tsc --noEmit

src/ui/game-view.css.test.ts(2627,53): error TS7053: Element implicitly has an 'any' type because expression of type '"coinPopMs" | "lootboxChargeMs" | "orbOvershootMs" | "lootboxFlashMs" | "lootboxRevealMs" | "lootboxSettleMs" | "levelBurstMs" | "bannerPeakMs" | "bannerOvershootMs" | "bannerHaloMs" | ... 10 more ... | "tabSwitchMs"' can't be used to index type '{ readonly reticleDwellMs: 250; readonly coinPopMs: 1100; readonly coinRisePx: 45; readonly coinRiseMs: 220; readonly coinMaxConcurrent: 3; readonly shockwaveGrowMs: 330; readonly shockwaveFadeMs: 150; ... 89 more ...; readonly tabSwitchMs: 140; }'.
  Property 'upgradePulseMs' does not exist on type '{ readonly reticleDwellMs: 250; readonly coinPopMs: 1100; readonly coinRisePx: 45; readonly coinRiseMs: 220; readonly coinMaxConcurrent: 3; readonly shockwaveGrowMs: 330; readonly shockwaveFadeMs: 150; ... 89 more ...; readonly tabSwitchMs: 140; }'.
npm error Lifecycle script `typecheck` failed with error:
npm error code 2
npm error path /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
npm error workspace @cubeclicker/frontend
npm error location /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
npm error command failed
npm error command sh -c tsc --noEmit
```

- `npm run coverage -w @cubeclicker/backend` → exit 0 (52 files, 2066 tests passed; coverage gate green):
```
> coverage
> vitest run --coverage


 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend
      Coverage enabled with v8

 ✓ src/db/schema-contract.test.ts (11 tests) 12ms
 ✓ src/db/schema-bootstrap.test.ts (12 tests) 13ms
 ✓ src/auth/config.test.ts (61 tests) 19ms
 ✓ src/game/cubes.test.ts (24 tests) 9ms
 ✓ src/game/broadcast.test.ts (13 tests) 19ms
 ✓ src/game/parts.test.ts (19 tests) 9ms
 ✓ src/deploy/render-env.test.ts (65 tests) 23ms
 ✓ src/game/leaderboard.test.ts (23 tests) 21ms
 ✓ src/server.test.ts (6 tests) 12ms
 ✓ src/observability/metrics.test.ts (37 tests) 30ms
 ✓ src/db/startup.test.ts (18 tests) 23ms
 ✓ src/auth/email.test.ts (62 tests) 49ms
 ✓ src/game/servers.test.ts (47 tests) 143ms
 ✓ src/observability/metrics-route.test.ts (3 tests) 150ms
 ✓ src/observability/logging.test.ts (29 tests) 201ms
 ✓ src/game/parts-v3.test.ts (63 tests) 261ms
 ✓ src/db/migrate.test.ts (11 tests) 19ms
 ✓ src/auth/email-template.test.ts (30 tests) 13ms
 ✓ src/game/protocol.test.ts (522 tests) 96ms
 ✓ src/db/verification-cleanup.test.ts (10 tests) 21ms
 ✓ src/auth/verification-token-repository.test.ts (44 tests) 38ms
 ✓ src/observability/shutdown.test.ts (7 tests) 17ms
 ✓ src/auth/password.test.ts (17 tests) 412ms
 ✓ src/db/lifecycle-config.test.ts (29 tests) 11ms
 ✓ src/game/players.test.ts (13 tests) 13ms
 ✓ src/auth/session-repository.test.ts (35 tests) 21ms
 ✓ src/db/migrate-cli.test.ts (8 tests) 12ms
 ✓ src/observability/db-metrics.test.ts (8 tests) 12ms
 ✓ src/auth/user-repository.test.ts (40 tests) 18ms
 ✓ src/game/config.test.ts (13 tests) 9ms
 ✓ src/game/parts-v2.test.ts (40 tests) 26ms
 ✓ src/cors.test.ts (20 tests) 256ms
 ✓ src/db/migrate-runner.test.ts (9 tests) 17ms
 ✓ src/auth/email-cli.test.ts (28 tests) 493ms
 ✓ src/game/hub.test.ts (206 tests) 478ms
 ✓ src/game/upgrades.test.ts (20 tests) 8ms
 ✓ src/game/activity.test.ts (24 tests) 17ms
 ✓ src/db/pool.test.ts (10 tests) 8ms
 ✓ src/auth/rate-limit.test.ts (19 tests) 10ms
 ✓ src/observability/config.test.ts (24 tests) 5ms
 ✓ src/game/economy.test.ts (14 tests) 6ms
 ✓ src/observability/shutdown-before-close.test.ts (5 tests) 9ms
 ✓ src/deploy/render-env-cli.test.ts (38 tests) 956ms
 ✓ src/auth/auth-routes.test.ts (43 tests) 1477ms
 ✓ src/auth/auth-service.test.ts (73 tests) 1732ms
 ✓ src/app.test.ts (52 tests) 2712ms
   ✓ GET /ws > packs three servers after each completion over live sockets (X = 2, AC-10, F3)  1112ms
 ✓ src/auth/economy-repository.test.ts (124 tests) 2883ms
 ✓ src/db/schema-contract-postgres.test.ts (4 tests) 3011ms
 ✓ src/db/migration-006.test.ts (13 tests) 3036ms
 ✓ src/db/migration-007.test.ts (11 tests) 2955ms
 ✓ src/db/verification-cleanup-postgres.test.ts (2 tests) 3078ms
 ✓ src/db/schema-bootstrap-postgres.test.ts (7 tests) 3248ms

 Test Files  52 passed (52)
      Tests  2066 passed (2066)
   Start at  11:43:25
   Duration  4.36s (transform 5.40s, setup 0ms, collect 15.95s, tests 28.13s, environment 11ms, prepare 6.24s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.44 |    92.54 |     100 |   97.44 |
 src               |   97.58 |    93.52 |     100 |   97.58 |
  app.ts           |   97.01 |    91.74 |     100 |   97.01 | ...10-411,459-461
  cors.ts          |     100 |      100 |     100 |     100 |
 src/auth          |   96.79 |    86.79 |     100 |   96.79 |
  auth-routes.ts   |    84.4 |    61.26 |     100 |    84.4 | ...30-432,438-439
  auth-service.ts  |     100 |    87.62 |     100 |     100 | ...29,534,551,636
  config.ts        |     100 |      100 |     100 |     100 |
  ...repository.ts |   95.74 |     86.2 |     100 |   95.74 | ...77-778,834-847
  email-cli.ts     |   98.48 |    88.09 |     100 |   98.48 | 195-196
  ...l-template.ts |     100 |      100 |     100 |     100 |
  email.ts         |     100 |      100 |     100 |     100 |
  password.ts      |     100 |      100 |     100 |     100 |
  rate-limit.ts    |     100 |      100 |     100 |     100 |
  ...repository.ts |   96.53 |    84.37 |     100 |   96.53 | ...40-141,146-147
  ...repository.ts |    98.8 |    89.65 |     100 |    98.8 | 61-62,315
  ...repository.ts |   97.29 |    91.66 |     100 |   97.29 | 63-68
 src/db            |   99.07 |    96.44 |     100 |   99.07 |
  ...cle-config.ts |     100 |      100 |     100 |     100 |
  migrate-cli.ts   |   95.74 |       75 |     100 |   95.74 | 82-83
  ...ate-runner.ts |   96.61 |    95.45 |     100 |   96.61 | 107-108
  migrate.ts       |     100 |      100 |     100 |     100 |
  pool.ts          |     100 |      100 |     100 |     100 |
  ...-bootstrap.ts |     100 |    97.56 |     100 |     100 | 181
  ...a-contract.ts |     100 |      100 |     100 |     100 |
  startup.ts       |    98.5 |    96.29 |     100 |    98.5 | 162-163
  ...on-cleanup.ts |     100 |      100 |     100 |     100 |
 src/deploy        |   98.81 |     99.3 |     100 |   98.81 |
  ...er-env-cli.ts |   95.49 |    96.66 |     100 |   95.49 | 185-189
  render-env.ts    |     100 |      100 |     100 |     100 |
 src/game          |   97.09 |    95.79 |     100 |   97.09 |
  activity.ts      |     100 |      100 |     100 |     100 |
  broadcast.ts     |   97.12 |    95.65 |     100 |   97.12 | 137-138,231-232
  config.ts        |     100 |      100 |     100 |     100 |
  cubes.ts         |     100 |      100 |     100 |     100 |
  economy.ts       |     100 |      100 |     100 |     100 |
  hub.ts           |   93.08 |    90.86 |     100 |   93.08 | ...1691,1778-1781
  leaderboard.ts   |     100 |      100 |     100 |     100 |
  parts-v2.ts      |     100 |      100 |     100 |     100 |
  parts-v3.ts      |     100 |      100 |     100 |     100 |
  parts.ts         |     100 |      100 |     100 |     100 |
  players.ts       |     100 |      100 |     100 |     100 |
  protocol.ts      |   99.66 |    99.17 |     100 |   99.66 | 470-471
  servers.ts       |   99.01 |    98.71 |     100 |   99.01 | 289-290
  upgrades.ts      |   94.44 |    93.33 |     100 |   94.44 | 41-42
 src/observability |   99.67 |    96.66 |     100 |   99.67 |
  config.ts        |     100 |      100 |     100 |     100 |
  db-metrics.ts    |     100 |      100 |     100 |     100 |
  logging.ts       |     100 |      100 |     100 |     100 |
  metrics-route.ts |     100 |      100 |     100 |     100 |
  metrics.ts       |   99.44 |    93.54 |     100 |   99.44 | 244-245
  shutdown.ts      |     100 |    94.73 |     100 |     100 | 74
-------------------|---------|----------|---------|---------|-------------------
```

Acceptance audit:
- **AC-3 (backend) → met.** `ClientMessage` has no `purchaseUpgrade`; `ServerMessage` has no `upgradesUpdate`; `Placement`/`welcome`/`worldEntered` have no `upgrades`; `ErrorCode` has no `insufficient_funds`/`unknown_upgrade`/`max_level` (typecheck). `protocol.test.ts` asserts both removed frames decode via `parseClientMessage` to `{ ok: false, error: 'bad_message' }`.
- **AC-4 → met (code path; smoke half T6).** `app.test.ts` new real-WebSocket test: 100 seeded coins, `last_seen_at` pinned to 0 with a 0-ms clock, `purchaseUpgrade` yields exactly `{"type":"error","code":"bad_message"}`, no following frame within 50 ms, stored row unchanged `{ coins: 100, clicks: 0, facesDestroyed: 0, cubesDestroyed: 0 }`, `/metrics` counts `type="invalid"` and contains no `purchaseUpgrade`/`upgradesUpdate`. `metrics.test.ts` pins the received allow-list (no `purchaseUpgrade`, `invalid` present). Container smoke is T6.
- **AC-5 → met.** `hub.test.ts` two-tab case asserts the exact frame `{"type":"economyUpdate","coins":0.1,"clicks":1,...}` and the stored row `coins: 0.1`, `clicks: 1`; `economy.test.ts` pins `COINS_PER_MINI_CUBE = 0.1`.
- **AC-6 → met.** `hub.test.ts` asserts the recorded completion delta is exactly `{ coins: 10, cubesDestroyed: 1 }` with the speed bonus (0 ms and 15,000 ms) and `{ coins: 5, cubesDestroyed: 1 }` at 15,001 ms.
- **AC-7 → met.** `economy.test.ts` keeps `speedBonusApplies` 14,999/15,000 true and 15,001 false; `hub.test.ts` pins 15,000 → 10 coins and 15,001 → 5 coins with `thresholdSeconds(3) = 15`.
- **AC-8 → met.** `economy.test.ts` pins `idleCoins` 0 at 59,999 ms, `0.6` at 60,000, `1.2` at 120,000, `288` at and beyond `IDLE_CAP_MS`, and has no upgrade argument; `idleMultiplier` was deleted. `hub.test.ts` and `app.test.ts` pin a join with 5 coins and a 120 s gap to `6.2`.
- **AC-11 → met.** `hub.test.ts` two-connection case asserts both tabs receive one byte-identical coalesced `economyUpdate` text with `coins: 0.1`, `clicks: 1`, and no `upgradesUpdate` text; `metrics.test.ts` pins the outbound allow-lists without `upgradesUpdate`.
- **AC-12 (welcome half) → met.** The new app integration test asserts `'upgrades' in welcome === false` (`not.toHaveProperty('upgrades')`); the placement payload has no such field. The engine snapshot half is T4.
- **AC-15 → met.** `metrics.test.ts` pins exactly 29 metric names, removed `purchaseUpgrade` from received and `upgradesUpdate` from both outbound allow-lists, removed `cubeclicker_upgrade_revision_rejections_total` from the catalog and the exact rendered text.

Deviations from spec: none. The whole-repo `npm run typecheck` is red only on T5-owned `src/frontend/src/ui/game-view.css.test.ts` (`MOTION.upgradePulseMs`), which is outside T1's files_owned; the backend workspace typecheck is green.
