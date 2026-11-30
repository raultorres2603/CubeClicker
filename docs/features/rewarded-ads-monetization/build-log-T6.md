# Build log — T6 — Hub claim, placement, direct + other-tab fan-out

Task: T6 (2026-11-30)
Files changed: `src/backend/src/game/hub.ts`, `src/backend/src/game/hub.test.ts`, `src/backend/src/app.test.ts`
What changed & why:

- Account join/rejoin now carries `adReward` (only when `AD_REWARD_ENABLED === true`), loaded from `findAdRewardState` on a fresh join and kept in memory across grace/rejoin; guests and dark deployments omit the field.
- `claimAdReward` is handled with the pinned precedence: codec `bad_message` → `not_joined` → guest `not_authenticated` → flag/no-repo `ad_unavailable` → per-account 5/s `rate_limited` → repository latest-replay/cooldown/grant.
- A fresh success updates every account tab's economy/customization/adReward, applies the revision-guarded economy snapshot with an immediate `economyUpdate`, broadcasts `customizationUpdate`, and delivers one encoded `adRewardClaimed` to the claimer plus every other joined tab; a replay is direct-only.
- `cubeclicker_ad_claims_total` records all eight labels; invalid codecs stay on the existing `invalid` counter; the limiter is dropped with the account's last member.
- Tests pin placement (account/guest/flag-off), precedence matrix, 5/s sixth rejection, 24 h boundary, concurrent one-winner, claimer-one-message, other-tab silent update, replay direct-only, reconnect/fresh-join placement, repository failure, and integration join/claim round-trips.

Decisions:
- Rejoin keeps the in-memory member timestamp (plan § 7); a fresh join reads the repository and prefers a newer in-memory timestamp when another tab claimed during the join await.
- Replay updates the in-memory adReward timestamp but skips economy/customization broadcasts: nothing changed for the other tabs and AC-18 says replay is direct-only. The revision guard also rejects the replay snapshot (same revision).
- The claim-specific `not_joined` path increments the ad-claims counter itself so AC-25's `not_joined` label is reachable without affecting other game messages.
- No document edits outside the build log: T14 owns the docs pass and the task's `files_owned` is limited to hub/test/app.test.

Evidence:

- `npm run lint` → exit 0 (no output beyond the script banner).
- `npm run typecheck -w @cubeclicker/backend` → exit 0 (no output beyond the script banner).
- `npm test -w @cubeclicker/backend -- src/game/hub.test.ts src/app.test.ts` → 2 files passed, 281 tests passed.

```
> test
> vitest run src/game/hub.test.ts src/app.test.ts

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend

 ✓ src/game/hub.test.ts (223 tests) 203ms
 ✓ src/app.test.ts (58 tests) 2477ms
   ✓ GET /ws > packs three servers after each completion over live sockets (X = 2, AC-10, F3)  1112ms

 Test Files  2 passed (2)
      Tests  281 passed (281)
   Start at  08:15:42
   Duration  3.18s (transform 450ms, setup 0ms, collect 848ms, tests 2.68s, environment 0ms, prepare 98ms)
```

- `npm run coverage -w @cubeclicker/backend -- --coverage.reportsDirectory=coverage-T6` → exit 0; 54 files / 2233 tests passed; aggregate 97.07% statements, 92.49% branches, 99.66% functions, 97.07% lines (thresholds 80). Raw table:

```
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.07 |    92.49 |   99.66 |   97.07 |                   
 src               |   97.58 |    93.52 |     100 |   97.58 |                   
  app.ts           |   97.01 |    91.74 |     100 |   97.01 | ...10-411,459-461 
  cors.ts          |     100 |      100 |     100 |     100 |                   
 src/auth          |   96.93 |    87.44 |     100 |   96.93 |                   
  auth-routes.ts   |    84.4 |    61.26 |     100 |    84.4 | ...30-432,438-439 
  auth-service.ts  |     100 |    87.62 |     100 |     100 | ...29,534,551,636 
  config.ts        |     100 |      100 |     100 |     100 |                   
  ...repository.ts |   96.51 |    88.92 |     100 |   96.51 | ...1117,1173-1186 
  email-cli.ts     |   98.48 |    88.09 |     100 |   98.48 | 195-196           
  ...l-template.ts |     100 |      100 |     100 |     100 |                   
  email.ts         |     100 |      100 |     100 |     100 |                   
  password.ts      |     100 |      100 |     100 |     100 |                   
  rate-limit.ts    |     100 |      100 |     100 |     100 |                   
  ...repository.ts |   96.53 |    84.37 |     100 |   96.53 | ...40-141,146-147 
  ...repository.ts |    98.8 |    89.65 |     100 |    98.8 | 61-62,315         
  ...repository.ts |   97.29 |    91.66 |     100 |   97.29 | 63-68             
 src/db            |   99.08 |    96.44 |     100 |   99.08 |                   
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
 src/game          |   96.16 |     94.9 |   99.19 |   96.16 |                   
  activity.ts      |     100 |      100 |     100 |     100 |                   
  ads.ts           |     100 |      100 |     100 |     100 |                   
  broadcast.ts     |   97.12 |    95.65 |     100 |   97.12 | 137-138,231-232   
  config.ts        |     100 |      100 |     100 |     100 |                   
  cubes.ts         |     100 |      100 |     100 |     100 |                   
  economy.ts       |     100 |      100 |     100 |     100 |                   
  hub.ts           |    91.4 |    89.08 |   98.68 |    91.4 | ...2056,2143-2146 
  leaderboard.ts   |     100 |      100 |     100 |     100 |                   
  parts-v2.ts      |     100 |      100 |     100 |     100 |                   
  parts-v3.ts      |     100 |      100 |     100 |     100 |                   
  parts.ts         |     100 |      100 |     100 |     100 |                   
  players.ts       |     100 |      100 |     100 |     100 |                   
  protocol.ts      |   99.43 |    99.65 |   98.11 |   99.43 | 525-526,1264-1265 
  servers.ts       |   99.01 |    98.71 |     100 |   99.01 | 289-290           
  upgrades.ts      |   94.44 |    93.33 |     100 |   94.44 | 41-42             
 src/observability |   99.68 |    96.66 |     100 |   99.68 |                   
  config.ts        |     100 |      100 |     100 |     100 |                   
  db-metrics.ts    |     100 |      100 |     100 |     100 |                   
  logging.ts       |     100 |      100 |     100 |     100 |                   
  metrics-route.ts |     100 |      100 |     100 |     100 |                   
  metrics.ts       |   99.48 |    93.54 |     100 |   99.48 | 271-272           
  shutdown.ts      |     100 |    94.73 |     100 |     100 | 74                
-------------------|---------|----------|---------|---------|-------------------
```

Acceptance audit:

- AC-3 → met: enabled account welcome carries `adReward`; guest and missing/`false` flag omit it; flag-off claim returns `error { code: 'ad_unavailable' }` with no repository write (`hub.test.ts` placement + precedence, `app.test.ts` flag-missing integration).
- AC-15 → met: `welcome`/`worldEntered` placement carries null timestamps before the first claim and the persisted `lastClaimedAt`/`nextAvailableAt` after; reconnect rejoin and a fresh tab join rebuild the state (`hub.test.ts` reconnect test).
- AC-16 → met: one grant (+1/+1/+25), revision-bumped economy snapshot, immediate `economyUpdate`, `customizationUpdate` broadcast, one encoded `adRewardClaimed` direct to the claimer and every other joined tab (other accounts excluded); repository failure → `ad_unavailable` (`hub.test.ts` fan-out/failure, `app.test.ts` claim round-trip).
- AC-17 → met: `bad_message` before `not_joined`; guest `not_authenticated` even with the flag off; flag/no-repo `ad_unavailable`; rate limit before cooldown; cooldown + grant failure keeps `ad_cooldown`; no grant/cooldown/revision change on rejection (`hub.test.ts` precedence matrix).
- AC-19 → met: fresh success fans to every joined tab so all share the cooldown; a replay is direct-only (no other-tab frame); reconnect `welcome` reconciles the authoritative state; stale economy snapshots are revision-rejected (`hub.test.ts` replay/concurrent/reconnect/race tests).
- AC-21 → met: per-account true trailing-second window of 5; sixth returns `rate_limited` without a grant/cooldown change; another account is unaffected; the window reopens after 1000 ms (`hub.test.ts` rate-limit test).
- AC-33 (server side) → met: latest-claim replay is served from the repository and delivered direct-only; definitive/retryable classification is the frontend's; a repository throw maps to `ad_unavailable` (`error` metric) (`hub.test.ts` replay/failure tests).
- AC-25 labels → met: `success`, `replay`, `cooldown`, `unavailable`, `rate_limited`, `unauthenticated`, `not_joined`, `error` are all asserted from rendered metrics; codec-invalid frames stay off the ad counter.

Deviations from spec: none.
