# Build log — T8 — Verify & integrate

Task: T8 (2026-12-03)
Branch: `feat/remove-upgrades`
Preflight commit: `f5a69f5` (`docs: record remove-upgrades build progress`)
Feature base: `5385620` (`main`); planning/files base for scope analysis: `af7fae2` (T1–T7 start)

Files changed:
- `docs/features/remove-upgrades/build-log-T8.md` (this log — the only file in the T8 commit)
- `docs/features/remove-upgrades/status.md`, `docs/features/remove-upgrades/tasks.md` (orchestrator-owned progress record, committed separately as `f5a69f5`; staged explicitly, nothing else)

Sketch (≤5 lines):
- Commit the orchestrator-owned status/tasks progress record first, staging only those two files; then run the full gate from a clean tree.
- Neutralize the host-exported `VITE_DONATION_URL` for the test/coverage processes (pre-existing donation goldens) and record the bare-run failure.
- Run the bare `npm run smoke` once to record the host `crun`/`oom_score_adj` failure, then the documented `--no-deps` recipe for the real full PASS.
- Run every pinned production grep, doc audit, and diff-scope check; confirm the coverage thresholds and that no exclusions were added.
- Record the feature-index reconciliation for the orchestrator; commit only this build log.

What changed & why: verification only. No application code, spec, plan, tasks, status, review, live doc, or configuration was edited. The preflight commit records the orchestrator's T1–T7 progress checkmarks and loop-log entries verbatim from the working tree.

Decisions:
- **Preflight staging.** `git add` named only `docs/features/remove-upgrades/status.md` and `docs/features/remove-upgrades/tasks.md`; `git commit` retried on index-lock only. The pre-existing untracked `docs/features/instant-local-cube-removal/status.md` was never staged (out of scope). No `git add -A`.
- **Environment neutralization.** `printenv VITE_DONATION_URL` returns the user-owned host export `https://ko-fi.com/raultorres26`. It flips the pre-existing donation support-link goldens in `App.test.tsx` (8 failures) because Vite bakes it into the test build. The gate runs `npm test`/`npm run coverage` as `env -u VITE_DONATION_URL` (the documented empty default, the same form T6/T7 used). The bare run is recorded below as a host condition only; no test was changed or weakened.
- **Smoke wrapper vs. accepted recipe.** `npm run smoke` was run once and failed before any assertion at the compose `db` health gate: this host's `crun` rejects the healthcheck's `podman exec` (`write to /proc/self/oom_score_adj: Permission denied`). Per `plan.md` § Risks & mitigations (documented `--no-deps`/prebuilt equivalent allowed when the project's recipe allows it), the accepted sequence ran the identical compose files and smoke image: `up -d --no-deps db mailpit` → `build frontend-prod` → `up -d --no-deps backend frontend frontend-prod` → `run --rm --no-deps smoke` → `SMOKE PASS (30/30 checks)`. The wrapper is not claimed as passed.
- **Diff baselines.** The pinned "must be empty" `git diff` checks are evaluated on the worktree (they prove T8 left those paths untouched; after the preflight commit the record files are also clean). The "both present" deployment-doc check is evaluated against the feature base `5385620`; the full feature diff is also classified against the union of T1–T7 `files_owned` plus planning artifacts/build logs.
- **Database proof.** `podman exec` is broken by the same host limitation, so the live container schema was read with a throwaway `postgres:16-alpine` client on the compose network (`podman run`, which works). This proves the migrated container DB has `001`–`008` recorded and no `user_economy.upgrades` column.
- **Coverage exclusions.** Both `vitest.config.ts` files are unchanged by the feature and exclude only test patterns plus the one composition-root entrypoint (`server.ts` / `main.tsx`); thresholds are 80 on statements/branches/functions/lines. No exclusion was added.

## Evidence — gate

### Preflight / clean tree

```
$ git log --oneline -2
f5a69f5 docs: record remove-upgrades build progress
06a9354 docs: remove upgrade references from live documentation

$ git status --porcelain=v1 -uall
?? docs/features/instant-local-cube-removal/status.md
```

```
$ node --version
v24.23.0
$ npm --version
11.21.3
$ printenv VITE_DONATION_URL
https://ko-fi.com/raultorres26
```

### 1. Lint

```
$ npm run lint
> lint
> eslint .
LINT_EXIT=0
```

### 2. Typecheck

```
$ npm run typecheck
> typecheck
> npm run typecheck --workspaces --if-present
> typecheck
> tsc --noEmit
> typecheck
> tsc --noEmit
TYPECHECK_EXIT=0
```

### 3. Full test suite (host variable neutralized)

```
$ env -u VITE_DONATION_URL npm test
> test
> npm run test --workspaces --if-present
...
[backend]  Test Files  52 passed (52)
           Tests  2032 passed (2032)
...
[frontend] Test Files  82 passed (82)
           Tests  2840 passed (2840)
TEST_EXIT=0
```

The frontend log contains the pre-existing `THREE.WebGLRenderer: Error creating WebGL context.` environment
warning; the suite still reports 82/82 files and 2840/2840 tests passed, exit 0. The backend run includes the
PostgreSQL suites (`migration-006/007/008`, `schema-contract-postgres`, `schema-bootstrap-postgres`,
`verification-cleanup-postgres`) actually executing, not skipped.

Bare run recorded for the host condition only (the two golden strings are multi-KB single lines, so the
excerpt below is abridged; the diff marks `data-support-link="false"` expected vs `"true"` plus the
`support-link` anchor received):

```
$ npm test
...
FAIL  src/App.test.tsx > App > renders the playing phase with an empty live region that is still present
AssertionError: expected '<main ... data-support-link="false" ...' to be '<main ... data-support-link="true" ...'
Expected:   ... data-support-link="false" ...
Received:   ... data-support-link="true"> ... <a class="support-link" href="https://ko-fi.com/raultorres26" ...>Support CubeClicker</a> ...
...
 Test Files  1 failed | 81 passed (82)
      Tests  8 failed | 2832 passed (2840)
BARE_TEST_EXIT=1
```

All 8 failures are the pre-existing donation support-link goldens and disappear with the variable unset.

### 4. Coverage gate

```
$ env -u VITE_DONATION_URL npm run coverage
...
[backend]
 Test Files  52 passed (52)
      Tests  2032 passed (2032)
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.45 |    92.53 |     100 |   97.45 |

[frontend]
 Test Files  82 passed (82)
      Tests  2840 passed (2840)
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.26 |    96.81 |   98.57 |   97.26 |
COVERAGE_EXIT=0
```

Threshold confirmation (≥ 80 on all four metrics, both workspaces, no exclusions added):

| Workspace | Statements | Branches | Functions | Lines | Thresholds |
| --- | --- | --- | --- | --- | --- |
| `@cubeclicker/backend` | 97.45 | 92.53 | 100 | 97.45 | 80/80/80/80 green |
| `@cubeclicker/frontend` | 97.26 | 96.81 | 98.57 | 97.26 | 80/80/80/80 green |

Coverage config audit (unchanged by the feature; only test patterns + one composition root per workspace):

```
$ git diff --name-only 5385620..HEAD -- src/backend/vitest.config.ts src/frontend/vitest.config.ts
(empty)

backend exclude:  ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/server.ts', ...coverageConfigDefaults.exclude]
frontend exclude: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/main.tsx', ...coverageConfigDefaults.exclude]
```

### 5. Build

```
$ npm run build
> build
> npm run build --workspaces --if-present
> build
> tsc
> build
> vite build && node scripts/check-bundle-budget.mjs
...
dist/assets/index-mthCkWoY.js    106.96 kB │ gzip: 32.51 kB
dist/assets/three-Ddozhxko.js    610.56 kB │ gzip: 154.65 kB
✓ built in 1.47s
...
total files=6 raw=1022788 gzip=286078 budget=300000

Bundle budget OK.
BUILD_EXIT=0
```

### 6. Containerized smoke

#### 6a. Bare wrapper (run once — host limitation, not an assertion failure)

```
$ npm run smoke
> smoke
> podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke
...
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose -f compose.yaml -f compose.smoke.yaml run --rm smoke: exit status 1
SMOKE_WRAPPER_EXIT=1
```

Host diagnosis (same pre-existing limitation recorded in `build-log-T6.md`):

```
$ podman exec cubeclicker-db-1 true
Error: crun: write to `/proc/self/oom_score_adj`: Permission denied: OCI permission denied
EXEC_EXIT=126

$ podman inspect cubeclicker-db-1 --format "{{.State.Health.Status}}"
unhealthy

$ podman logs --tail 3 cubeclicker-db-1
2026-12-03 11:19:10.510 UTC [1] LOG:  listening on Unix socket "/var/run/postgresql/.s.PGSQL.5432"
2026-12-03 11:19:10.512 UTC [23] LOG:  database system was shut down at 2026-12-03 11:09:50 UTC
2026-12-03 11:19:10.516 UTC [1] LOG:  database system is ready to accept connections
```

The database itself is ready; only the host's `podman exec` healthcheck path fails.

#### 6b. Accepted `--no-deps` recipe (same compose files, same smoke image, full assertions)

```
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps db mailpit
 Container cubeclicker-db-1 Running
 Container cubeclicker-mailpit-1 Running
UP_DB_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
 Image cubeclicker-frontend:prod-smoke Built
BUILD_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps backend frontend frontend-prod
 Container cubeclicker-frontend-prod-1 Running
 Container cubeclicker-frontend-1 Running
 Container cubeclicker-backend-1 Started
UP_REST_EXIT=0
```

```
$ podman compose -f compose.yaml -f compose.smoke.yaml run --rm --no-deps smoke
smoke: backend=http://backend:8080 frontend=http://frontend:5173 prodFrontend=http://frontend-prod:8080 ws=ws://backend:8080/ws readyTimeoutMs=30000
PASS backend http://backend:8080/healthz responds 200 with {"status":"ok"}
PASS frontend http://frontend:5173/ responds 200 with text/html
PASS websocket client 1 received hello from ws://backend:8080/ws
PASS websocket client 2 received hello from ws://backend:8080/ws
PASS multiplayer join: two clients land on the same server (maxUsers 2) with roster sizes 1 then 2 and A receives memberJoined — server 1
PASS stale purchaseUpgrade: a joined client receives exactly error bad_message and neither client sees an upgradesUpdate frame within 200ms — A received exactly error bad_message; 0 upgradesUpdate frames on A and B in 200ms
PASS activity snapshot: A's welcome feed is empty and B's welcome carries exactly A's memberJoined event — server 1; memberJoined id 1 for p1
PASS appearance projection: guest B's 11-slot setAppearance yields exactly one memberAppearance on guest A, and an unknown slot key yields bad_message without a broadcast — playerId p2; 11 slots; unknown slot key rejected with bad_message; 1 memberAppearance frame(s) seen by A
PASS leaderboard join: A's welcome is a one-entry zero snapshot and B's welcome carries A and B with zero counters and totals — server 1
PASS multiplayer overflow: the third client lands on the next server id (X = 2) — server 2
PASS multiplayer sync: A's valid explode yields miniCubeRemoved on A (ack) and B (broadcast)
PASS multiplayer batching: two explodes in one turn yield one miniCubesRemoved [front:0:1, front:0:2] on A (ack) and B (broadcast)
PASS multiplayer batching: front:0:1 and front:0:2 never arrive as single miniCubeRemoved frames on A or B
PASS leaderboard update: the accepted explodes yield a coalesced leaderboardUpdate with A clicks >= 3, B clicks = 0 and totals clicks >= 3 — A clicks 3, B clicks 0, totals clicks 3
PASS multiplayer leave: closing B's socket yields memberLeft(left) on A after the 1s grace window — memberLeft(left) received after 1003ms
PASS activity leave: A receives the memberLeft activity event with B's name and an id newer than the snapshot id — memberLeft id 2 for p2
PASS multiplayer explicit leave: D's leave yields memberLeft(left) on A in under 900ms without the grace window — memberLeft(left) received after 1ms
PASS multiplayer slot reuse: E fills D's freed slot 2 with welcome.roster exactly [A, E] — server 1; roster [A, E] in D's freed slot 2
PASS auth register: POST /auth/register returns 202
PASS auth verify: Mailpit delivers a verification email and POST /auth/verify activates the account
PASS auth login: POST /auth/login returns 200 with a session cookie
PASS auth guest: WebSocket join with mode "guest" yields a guest welcome
PASS metrics: a joined client sees the Prometheus endpoint with connections_open and servers_active >= 1 and live frame/join counters — cubeclicker_ws_connections_open=1 cubeclicker_servers_active=1 cubeclicker_ws_connections_total=9 cubeclicker_ws_messages_received_total{type="join"}=7 cubeclicker_ws_frames_sent_total{type="hello"}=9
PASS prod frontend http://frontend-prod:8080/ is ready for delivery checks
PASS prod http://frontend-prod:8080/bundle-report.json serves the build report with no-cache, gzip, and a lazy three chunk
PASS prod http://frontend-prod:8080/ serves the gzip app shell with no-cache and the report entry script — content-encoding gzip; cache-control no-cache
PASS prod /assets/index-DdhZDVVi.js is served gzip with immutable caching — content-encoding gzip; 106984 B decompressed
PASS prod /assets/three-Ddozhxko.js is served gzip with immutable caching — content-encoding gzip; 610563 B decompressed
PASS prod http://frontend-prod:8080/assets/missing.js returns 404 and never the app shell — status 404 without a long-cache header
PASS prod http://frontend-prod:8080/missing/route serves the gzip SPA shell with no-cache — status 200; cache-control no-cache
SMOKE PASS (30/30 checks)
SMOKE_RUN_EXIT=0
```

Supplementary migrated-boot proof (container DB after the smoke run; the backend booted and served all checks):

```
$ podman logs cubeclicker-backend-1 | grep -iE "migrat|008|listen"
{"level":20,...,"msg":"db_migrations_up_to_date"}
{"level":20,...,"table":"schema_migrations","msg":"db_schema_table_present"}
{"level":30,...,"migrated":0,"created":0,"outdated":0,"durationMs":32,"msg":"db_startup_completed"}
CubeClicker backend listening on http://0.0.0.0:8080 (WebSocket ws://0.0.0.0:8080/ws)
{"level":30,...,"msg":"Server listening at http://127.0.0.1:8080"}

$ podman run --rm --network cubeclicker_default docker.io/library/postgres:16-alpine \
    psql postgres://cubeclicker:cubeclicker@db:5432/cubeclicker -At \
    -c "SELECT name FROM schema_migrations ORDER BY name" \
    -c "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='user_economy' ORDER BY ordinal_position"
001_init.sql
002_economy.sql
003_upgrades.sql
004_idle_accrual.sql
005_spaceship_customization.sql
006_granular_spaceship_parts.sql
007_economy_revision.sql
008_drop_upgrades.sql
user_id
coins
clicks
faces_destroyed
cubes_destroyed
updated_at
last_seen_at
lootboxes
keys
parts
appearance
customization_version
economy_revision
PSQL_EXIT=0
```

(The smoke stack was removed afterwards with `podman compose -f compose.yaml -f compose.smoke.yaml down`, exit 0; the DB volume was left in place.)

## Evidence — production greps

All three greps use the exact T8 commands; `EXIT=1` from `rg` means zero matches.

```
=== A1: upgrade-token production grep (expect zero) ===
rg -n "UPGRADE_CATALOG|UPGRADE_IDS|upgradeCost|upgradeLevel|miniCubeMultiplier|cubeMultiplier|speedWindowSeconds|UpgradeState|adoptUpgrades|upgradePulseMs|UpgradeClickIcon|UpgradeCubeIcon|UpgradeSpeedIcon|DiamondIcon|UPGRADE_GREEN" src --glob '!*.test.ts' --glob '!*.test.tsx'
A1_EXIT=1   (zero matches)

=== A2: upgrade-frame production grep (expect zero) ===
rg -n "purchaseUpgrade|upgradesUpdate|upgradeRevisions|findUpgrades|purchaseUpgradeMessage|upgradesUpdateMessage" src --glob '!*.test.ts' --glob '!*.test.tsx'
A2_EXIT=1   (zero matches)

=== A3: frontend upgrade selector production grep (expect zero) ===
rg -n "UpgradesPanel|upgrades-panel|upgrades-title|upgrades-balance|upgrade-row|upgrade-pip|upgrade-buy|data-affordable|data-purchased|data-filled|--upgrade-green|--motion-upgrade-pulse-ms" src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx'
A3_EXIT=1   (zero matches)
```

Deleted module paths (exact paths absent):

```
absent: src/backend/src/game/upgrades.ts
absent: src/backend/src/game/upgrades.test.ts
absent: src/frontend/src/game/upgrades.ts
absent: src/frontend/src/game/upgrades.test.ts
absent: src/frontend/src/ui/UpgradesPanel.tsx
absent: src/frontend/src/ui/UpgradesPanel.test.tsx
```

Note: `find src -iname '*upgrade*'` also matches one pre-existing, untracked directory artifact under
`src/frontend/src/ui/` whose garbled newline-containing name starts with `UpgradesPanel.tsx`; it contains
only eight nested empty directories (0 files, 0 bytes) and dates from 2026-11-06. It is outside this
feature's diff and is not a module; it was left untouched (out of scope).

## Evidence — documentation audits

```
=== A4: feature docs upgrad audit (expect zero) ===
! rg -ni "upgrad" docs/product/glossary.md docs/product/vision.md docs/architecture/frontend-rendering.md docs/architecture/realtime.md
A4_EXIT=0   (zero matches)

=== A5: live-doc feature-term negatives (expect zero) ===
! rg -ni "purchaseUpgrade|upgradesUpdate|upgrade levels|upgrade multiplier|upgrade-scaled|rank upgrades|upgrades panel|--upgrade|cubeclicker_upgrade|UPGRADE_GREEN|upgrade_revision" README.md docs/product docs/architecture
A5_EXIT=0   (zero matches)
```

```
=== D1: add-only except (expect both docs) ===
docs/architecture/deployment.md:88:- Migrations are forward-only; add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the dormant `upgrades` column). Applied migration files are immutable; new schema changes are new numbered files. The production build SHA selection schema gate compares migration names under this policy. The Neon `production` branch is not protected on the free plan — an accepted deviation recorded in the feature spec. See § Rollback for the database recovery path.
docs/architecture/vercel-render-neon.md:36:- **Neon contract.** ... Migrations are forward-only; add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the dormant `upgrades` column). Only accounts, sessions, verification tokens, economy and customization live in Postgres.
docs/architecture/vercel-render-neon.md:378:- Migrations are forward-only; add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the dormant `upgrades` column); there are no automatic down migrations.
D1_EXIT=0

=== D2: owner-approved destructive (expect both docs) ===
(same three lines: deployment.md:88, vercel-render-neon.md:36 and :378)
D2_EXIT=0

=== D3: forward-only and add-only (expect zero) ===
! rg -n "forward-only and add-only" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md
D3_EXIT=0   (zero matches)

=== D4: pre-migration Neon PITR (expect both) ===
docs/architecture/deployment.md:89:- Q-5 cutover: record a pre-migration Neon PITR/branch checkpoint, stop/suspend the Render backend before the CI migration, run migrate → Render deploy → frontend deploy, confirm no old backend serves against the dropped column, then resume traffic and run the deployed smoke.
docs/architecture/vercel-render-neon.md:37:- Q-5 cutover: record a pre-migration Neon PITR/branch checkpoint, stop/suspend the Render backend before the CI migration, run migrate → Render deploy → frontend deploy, confirm no old backend serves against the dropped column, then resume traffic and run the deployed smoke.
D4_EXIT=0

=== D5: stop/suspend the Render backend before the CI migration (expect both) ===
(same two Q-5 lines above)
D5_EXIT=0

=== D6: no old backend serves against the dropped column (expect both) ===
(same two Q-5 lines above)
D6_EXIT=0

=== D7: resume traffic and run the deployed smoke (expect both) ===
(same two Q-5 lines above)
D7_EXIT=0

=== D8: migrated with the seven numbered migrations (expect both, historical) ===
docs/architecture/deployment.md:84:- One Neon project with the `production` branch (... migrated with the seven numbered migrations and zero application rows at provisioning) ... The current migration set is eight.
docs/architecture/vercel-render-neon.md:165:- The Neon `production` branch is not protected on the free plan. ... migrated with the seven numbered migrations and zero application rows at provisioning; ... The current migration set is eight.
D8_EXIT=0

=== D9: current migration set is eight (expect both) ===
docs/architecture/deployment.md:84:... The current migration set is eight.
docs/architecture/vercel-render-neon.md:165:... The current migration set is eight.
D9_EXIT=0

=== D10: apply the eight numbered migrations|eight names (vercel future step) ===
docs/architecture/vercel-render-neon.md:212:1. **Neon:** ... apply the eight numbered migrations, and verify `schema_migrations` has the eight names with the four application tables at zero rows.
D10_EXIT=0

=== D11: stale seven future-step wording (expect zero) ===
! rg -n "apply the seven numbered migrations|schema_migrations.*seven names" docs/architecture/vercel-render-neon.md
D11_EXIT=0   (zero matches)
```

Deployment-doc diff reviewed line by line (`D12`):

```
 docs/architecture/deployment.md         | 5 +++--
 docs/architecture/vercel-render-neon.md | 9 +++++----
 2 files changed, 8 insertions(+), 6 deletions(-)
```

Review result: the only changes are (a) the appended "The current migration set is eight." on the
historical seven-at-provisioning bullet per doc, (b) the add-only policy replacement in the three pinned
occurrences (deployment `88`; vercel `36`, `378`), (c) the verbatim Q-5 cutover sentence in both docs, and
(d) the future re-provisioning step `seven → eight` with "apply the eight numbered migrations" / "the
eight names". No other migration-count sentence changed; the SMTP row's "these seven names" was not touched.

## Evidence — diff scope

```
=== S1: working tree tracked diff (expect empty) ===
$ git diff --name-only
(empty)
S1_EXIT=0

=== S2: working tree status ===
$ git status --porcelain=v1 -uall
?? docs/features/instant-local-cube-removal/status.md
S2_EXIT=0
```

The untracked `docs/features/instant-local-cube-removal/status.md` is a pre-existing orchestrator artifact
(out of scope); it was never staged.

```
=== S3: pinned forbidden-path diff vs the worktree (expect empty) ===
$ git diff --name-only -- compose.yaml compose.smoke.yaml src/backend/Dockerfile src/frontend/Dockerfile \
    src/frontend/vercel.json .github/workflows/deploy.yml render.yaml package.json package-lock.json \
    src/backend/package.json src/frontend/package.json \
    src/backend/src/db/migrations/005_spaceship_customization.sql src/backend/src/db/migration-006.test.ts \
    README.md .opencode docs/features/project-glossary/plan.md docs/features/spending-upgrades \
    docs/features/upgrades-panel-bottom-right docs/features/upgrades-buy-icon docs/features/README.md \
    docs/features/remove-upgrades/status.md docs/features/remove-upgrades/reviews
(empty)
S3_EXIT=0

=== S3b: same forbidden paths vs the feature base 5385620 (expect empty except the planning-added reviews) ===
$ git diff --name-only 5385620..HEAD -- <same list>
docs/features/remove-upgrades/reviews/spec-r1.md
docs/features/remove-upgrades/reviews/spec-r2.md
docs/features/remove-upgrades/reviews/spec-r3.md
docs/features/remove-upgrades/reviews/spec-r4.md
```

The four review files are the planner's `af7fae2` planning artifacts (added once, never modified since);
every container/dependency/historical/README/`005`/`006`/`.opencode`/`project-glossary` path is empty in the
feature diff. `docs/features/remove-upgrades/status.md` and `tasks.md` differ from the feature base only by
the orchestrator-owned progress records (planning addition + the T8 preflight commit).

```
=== S4: deployment docs in the feature diff (expect both present) ===
$ git diff --name-only 5385620..HEAD -- docs/architecture/deployment.md docs/architecture/vercel-render-neon.md
docs/architecture/deployment.md
docs/architecture/vercel-render-neon.md

=== S5: changed docs/architecture files ===
docs/architecture/deployment.md
docs/architecture/frontend-rendering.md
docs/architecture/observability.md
docs/architecture/realtime.md
docs/architecture/vercel-render-neon.md
```

Those are exactly the five T7-owned architecture docs; `deployment.md` + `vercel-render-neon.md` are the only
changed deployment docs (the other three are the feature/observability docs T7 owns). The retired Fly runbook
`docs/architecture/vercel-fly-neon.md` is unchanged (`git diff --name-only 5385620..HEAD --
docs/architecture/vercel-fly-neon.md` empty); its remaining `upgrade` occurrences are only the allowed
"WebSocket upgrade/handshake" wording and do not match the A5 feature-term grep. No other deployment doc
changed anywhere in the diff.

```
=== S6: full feature diff size ===
$ git diff --stat 5385620..HEAD | tail -1
 71 files changed, 3442 insertions(+), 3643 deletions(-)
   (47 under src/, 22 under docs/, 2 under tests/)

=== S7: changed paths minus the allowed set (union of T1–T7 files_owned + planning artifacts + build logs) ===
$ comm -23 <changed-paths> <allowed-paths>
(empty)
$ comm -13 <changed-paths> <allowed-paths>
(empty)
```

Classification of the 71 paths: 47 source/test files = the exact union of T1–T7 `files_owned`
(including deletions); 2 `tests/` files = T6; 7 live docs = T7; 7 `build-log-T1..T7.md`; 8 planning
artifacts = spec/plan/tasks/status + 4 reviews. The T8 preflight commit's `status.md`/`tasks.md` edits are
the only non-task-owned changes, and they are the orchestrator's recorded progress. Nothing else changed.

```
=== S8: 005/006 unchanged vs feature base (expect empty) ===
$ git diff --name-only 5385620..HEAD -- src/backend/src/db/migrations/005_spaceship_customization.sql src/backend/src/db/migration-006.test.ts
(empty)

=== S9: historical upgrade feature dirs unchanged vs feature base (expect empty) ===
$ git diff --name-only 5385620..HEAD -- docs/features/spending-upgrades docs/features/upgrades-panel-bottom-right docs/features/upgrades-buy-icon
(empty)

=== S10: docs/features/README.md unchanged vs feature base (expect empty) ===
$ git diff --name-only 5385620..HEAD -- docs/features/README.md
(empty)

=== S11: dependency/config paths unchanged vs feature base (expect empty) ===
$ git diff --name-only 5385620..HEAD -- package.json package-lock.json src/backend/package.json src/frontend/package.json compose.yaml compose.smoke.yaml src/backend/Dockerfile src/frontend/Dockerfile src/frontend/vercel.json .github/workflows/deploy.yml render.yaml
(empty)
```

## PASS/FAIL matrix

| # | Gate / audit | Command (as run) | Expected | Result |
| --- | --- | --- | --- | --- |
| 1 | Lint | `npm run lint` | exit 0 | PASS (exit 0) |
| 2 | Typecheck | `npm run typecheck` | exit 0 | PASS (exit 0) |
| 3 | Full tests | `env -u VITE_DONATION_URL npm test` | exit 0 | PASS (2032 + 2840 tests) |
| 4 | Coverage | `env -u VITE_DONATION_URL npm run coverage` | exit 0, ≥80 all metrics | PASS (97.45/92.53/100/97.45; 97.26/96.81/98.57/97.26) |
| 5 | Build | `npm run build` | exit 0, budget OK | PASS (exit 0, Bundle budget OK) |
| 6 | Smoke wrapper | `npm run smoke` | exit 0 | FAIL — host `crun`/`oom_score_adj` healthcheck limitation before assertions (recorded, not claimed) |
| 7 | Smoke proof | documented `--no-deps` recipe | 30/30 PASS incl. stale frame | PASS (`SMOKE PASS (30/30 checks)`) |
| 8 | AC-1 tokens | A1 grep | zero | PASS (exit 1, zero) |
| 9 | AC-3/4 frames | A2 grep | zero | PASS (exit 1, zero) |
| 10 | AC-2 selectors | A3 grep | zero | PASS (exit 1, zero) |
| 11 | AC-16 feature docs | A4 grep | zero | PASS (zero) |
| 12 | AC-16 live docs | A5 grep | zero | PASS (zero) |
| 13 | Add-only exception | D1 | both docs | PASS (deployment:88; vercel:36, 378) |
| 14 | Owner-approved destructive | D2 | both docs | PASS (same three lines) |
| 15 | Old policy gone | D3 | zero | PASS (zero) |
| 16 | Q-5 PITR | D4 | both docs | PASS (deployment:89; vercel:37) |
| 17 | Q-5 stop/suspend | D5 | both docs | PASS (same lines) |
| 18 | Q-5 no old backend | D6 | both docs | PASS (same lines) |
| 19 | Q-5 resume + smoke | D7 | both docs | PASS (same lines) |
| 20 | Historical seven | D8 | both docs | PASS (deployment:84; vercel:165) |
| 21 | Current eight | D9 | both docs | PASS (deployment:84; vercel:165) |
| 22 | Future eight | D10 | present | PASS (vercel:212) |
| 23 | Stale seven future step | D11 | zero | PASS (zero) |
| 24 | Deployment diff review | D12 | only expected edits | PASS (reviewed line by line) |
| 25 | Worktree clean | S1 | empty | PASS |
| 26 | Forbidden paths | S3 | empty | PASS |
| 27 | Deployment docs changed | S4 | both present | PASS |
| 28 | Diff scope | S7 | only T1–T7-owned | PASS (comm diff both ways empty) |
| 29 | 005 / 006 | S8 | empty | PASS |
| 30 | Historical artifacts | S9 | empty | PASS |
| 31 | Feature index untouched | S10 | empty | PASS |
| 32 | Dependencies/config | S11 | empty | PASS |
| 33 | Coverage exclusions | config audit | only test + entrypoint | PASS (configs unchanged) |
| 34 | Migrated container DB | live psql | 001–008, no `upgrades` column | PASS |

## Acceptance audit

- **AC-13 — unaffected gameplay suites stay green → met.** Full `npm test` (neutralized host var) is green:
  backend 52/52 files, 2032/2032 tests; frontend 82/82 files, 2840/2840 tests. This includes clicking and
  removal batching, rotation, level completion/travel, leaderboard, activity, presence/explicit leave,
  customization/lootbox, auth, the welcomed-shell goldens, and the docs link test. The only bare-run failures
  are the 8 pre-existing donation support-link goldens flipped by the host's exported `VITE_DONATION_URL`, a
  host condition unrelated to this feature; the neutralized run is green and no test was changed or weakened.
- **AC-17 (full) — container path unchanged; cutover documented; protocol proved → met.** The pinned
  container/dependency/Vercel/deploy-workflow paths have an empty diff (S3/S11). The smoke stack answered
  `GET /healthz` with `{"status":"ok"}`, served `GET /ws` (two clients received `hello`), joined two clients
  on one server, and the backend booted with `db_migrations_up_to_date` before listening; the live container
  DB records `001`–`008` and has no `user_economy.upgrades` column (psql proof). The stale
  `{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}` frame received exactly
  `{"type":"error","code":"bad_message"}`, and neither client saw an `upgradesUpdate` within 200 ms
  (`SMOKE PASS (30/30 checks)`). The deployment docs carry the Q-5 PITR/maintenance cutover wording in both
  runbooks (D4–D7). The deployed cutover itself remains an owner-action checkpoint (Q-5), not performed here.
- **AC-18 — coverage gate → met.** `npm run coverage` exit 0 with backend 97.45/92.53/100/97.45 and frontend
  97.26/96.81/98.57/97.26 — all ≥ 80. No coverage exclusion was added; both `vitest.config.ts` files are
  unchanged and exclude only test patterns plus the one composition-root entrypoint per workspace.
- **AC-19 — no dependency changes → met.** `git diff --name-only 5385620..HEAD -- package.json
  package-lock.json src/backend/package.json src/frontend/package.json` is empty.

Cross-checks: AC-1/AC-3/AC-4/AC-11 production greps zero (A1/A2) and the stale-frame smoke PASS line; AC-2
selector grep zero (A3) and the `UpgradesPanel`/`upgrades.ts` paths absent; AC-9 proven by the executed
PostgreSQL `migration-008.test.ts` suite (8 tests passed) plus the live container schema proof; AC-16 by
A4/A5 + D1–D11.

## Proposed `docs/features/README.md` reconciliation (orchestrator-owned; not applied)

Replace the three upgrade rows and add this feature's row. Proposal (state `superseded`, legend extended;
the orchestrator may instead keep `accepted` and annotate the titles — AC-16 only requires the rows be
updated):

```diff
@@ docs/features/README.md
-| spending-upgrades | Spending & Upgrades (spend coins on upgrades to earn faster) | accepted | 2026-10-30 |
+| spending-upgrades | Spending & Upgrades (spend coins on upgrades to earn faster) — removed by `remove-upgrades` | superseded | 2026-12-03 |
@@
-| upgrades-panel-bottom-right | Upgrades Panel Bottom Right (position upgrades panel bottom-right) | accepted | 2026-11-06 |
-| upgrades-buy-icon | Upgrades Buy Icon (replace Buy text with icon) | accepted | 2026-11-06 |
+| upgrades-panel-bottom-right | Upgrades Panel Bottom Right (position upgrades panel bottom-right) — removed by `remove-upgrades` | superseded | 2026-12-03 |
+| upgrades-buy-icon | Upgrades Buy Icon (replace Buy text with icon) — removed by `remove-upgrades` | superseded | 2026-12-03 |
@@
 | donation-button-bottom-center-restyle | Donation Button Reposition & Restyle (bottom-centre support button) | accepted | 2026-12-01 |
+| remove-upgrades | Remove Upgrades Feature (delete upgrade catalog, purchase path, persisted column, panel/CSS and metrics; live docs at the eight-migration state) | accepted | 2026-12-03 |
@@
-States: `planning` · `spec_review` · `awaiting_approval` · `building` · `code_review` · `accepted` · `blocked` · `escalated`
+States: `planning` · `spec_review` · `awaiting_approval` · `building` · `code_review` · `accepted` · `superseded` · `blocked` · `escalated`
```

The orchestrator also owns the building → code_review transition and the final acceptance-state change.

## Deviations from spec

- **Operational only (no code/doc deviation):** the pinned bare `npm run smoke` wrapper fails before any
  assertion on this host's `podman exec`/crun `oom_score_adj` limitation; the plan's documented `--no-deps`
  equivalent ran the same compose files and smoke image to `SMOKE PASS (30/30 checks)`. The wrapper is
  recorded as failed and not claimed as passed.
- **Host condition only:** the bare `npm test`/`npm run coverage` fail the pre-existing donation
  support-link goldens while the host shell exports `VITE_DONATION_URL`; the gate runs them neutralized
  (`env -u VITE_DONATION_URL`) as documented by T6/T7. No test or environment definition was changed.
- **Recorded for the orchestrator:** `docs/features/README.md` was not edited (historical ledger); the
  reconciliation diff above is proposed. `docs/features/instant-local-cube-removal/status.md` remains an
  untracked, pre-existing out-of-scope artifact.
