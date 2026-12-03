# Build log — T6 — Prove stale-frame and cross-service behavior

Task: T6 (2026-12-03)
Branch: `feat/remove-upgrades`
Base commit: `16bcc45` (T5)

Files changed:
- `tests/e2e/smoke.mjs`
- `tests/bench/realtime-broadcast.mjs`
- `docs/features/remove-upgrades/build-log-T6.md` (this log)

Sketch (≤5 lines):
- Add one smoke check after the two-client join: A sends the removed `purchaseUpgrade` frame and
  must receive exactly `{"type":"error","code":"bad_message"}`; after a 200 ms negative window
  neither A nor B may hold an `upgradesUpdate` frame.
- Keep every existing smoke check byte-intact and in its current order; add the header checklist
  entry `4a` only.
- Remove `upgradesUpdate` from `SERVER_MESSAGE_TYPES` in the benchmark.
- Run the full coverage gate with the host `VITE_DONATION_URL` unexported and the containerized
  smoke; record raw output here.

What changed & why:
- `tests/e2e/smoke.mjs`: after the two-client join (and before the activity snapshot), joined
  client A sends `{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}`. `waitForMessage`
  consumes the reply and the check pins the exact frame text
  `{"type":"error","code":"bad_message"}` (so an extra `detail` field or any other code fails).
  The script then waits `UPGRADE_NEGATIVE_WINDOW_MS = 200` and scans both A's and B's frame
  history from before the send; any `upgradesUpdate` on either client fails the check. The header
  checklist gained item `4a`; the other header entries and every existing check/order were left
  intact (smoke run below went from 29 to 30 PASS lines with the new line in the join position).
- `tests/bench/realtime-broadcast.mjs`: removed `'upgradesUpdate'` from `SERVER_MESSAGE_TYPES`
  (the only bench occurrence), so the encode counter attributes exactly the post-removal server
  catalog.
- No production source, container, compose, dependency, or documentation file was touched.

Decisions:
- The stale frame is sent by guest A after both clients are joined and their `welcome`s are
  consumed; that is the earliest point where the "joined client" contract applies and it leaves
  the existing activity/appearance/leaderboard checks untouched. The new check runs before the
  activity snapshot, so it adds only the pinned 200 ms negative window to the run.
- Negative assertion scans both clients' post-send histories (not just A), proving no
  account-scoped or broadcast `upgradesUpdate` is emitted; `historyStart` is captured before the
  send so the window is the period under test.
- The exact-frame assertion uses `JSON.stringify(errorFrame)` against the literal
  `{"type":"error","code":"bad_message"}`. The hub's `sendError` calls `errorMessage(code)` with
  no `detail`, so this pins the whole frame (keys, values, no extra field) rather than a subset.
- `VITE_DONATION_URL` is exported by the host shell (`https://ko-fi.com/raultorres26`). Per the
  task, the full coverage run uses `env -u VITE_DONATION_URL` so the pre-existing donation
  goldens see the documented empty/unset default. This neutralizes the variable only for the
  coverage process; no file or environment definition was changed.
- `npm run smoke` (the wrapper) cannot pass on this host: Compose's `db` health gate uses
  `podman exec`, and this host's crun rejects `write to /proc/self/oom_score_adj` (pre-existing
  host limitation already recorded in the donation-button/donation-restyle build logs). Per
  `plan.md` § Risks & mitigations ("use the documented `--no-deps`/prebuilt equivalent only if
  the project's existing smoke recipe allows it"), the documented `--no-deps` sequence ran the
  same compose stack and the same `smoke` image to `SMOKE PASS (30/30 checks)`. The bare wrapper
  failure is recorded verbatim; no smoke assertion is claimed as run through the wrapper.

Evidence:

- `node --check tests/e2e/smoke.mjs && node --check tests/bench/realtime-broadcast.mjs` → exit 0:
```
syntax OK
```

- `env -u VITE_DONATION_URL npm run coverage` → exit 0. Backend:
```
 Test Files  52 passed (52)
      Tests  2032 passed (2032)
...
All files          |   97.45 |    92.53 |     100 |   97.45 |
```
Frontend:
```
 Test Files  82 passed (82)
      Tests  2840 passed (2840)
...
All files          |   97.26 |    96.81 |   98.57 |   97.26 |
```
(The frontend log contains the pre-existing `THREE.WebGLRenderer: Error creating WebGL context.`
environment warning; the suite still reports 82/82 files and 2840/2840 tests passed, exit 0.)

- `node --import tsx tests/bench/realtime-broadcast.mjs --mode in-process --json` → exit 0
  (supplementary proof that the benchmark still runs after the set edit):
```
{"mode":"in-process","ok":true,"members":10,"clicks":100,"acceptedClicks":100,"bursts":4,"clicksPerBurst":25,"burstGapMs":1100,"gridSize":7,"countersResetAfterSetup":true,"setupFrames":[10,9,8,7,6,5,4,3,2,1],"encodeCallsPerBroadcast":1,"registrySnapshotsPerBroadcast":0,"registrySnapshots":0,"removalFramesPer100Clicks":4,"economyFramesPer100Clicks":4,"dbCreditsPer100Clicks":100,"maxRemovalFrameBytes":351,"removalEncodesInWindow":4,"totalEncodesInWindow":8,"removalBroadcastFramesOnClicker":4,"totalFramesPer100Clicks":12,"economyWriteMethod":"creditWithRevision"}
```

- `npm run smoke` (pinned wrapper) → exit 1 at the Compose `db` health gate (host limitation,
  not a smoke assertion):
```
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose -f compose.yaml -f compose.smoke.yaml run --rm smoke: exit status 1
```
Host diagnosis:
```
$ podman exec cubeclicker-db-1 true
Error: crun: write to `/proc/self/oom_score_adj`: Permission denied: OCI permission denied
EXEC_EXIT=126

$ podman inspect cubeclicker-db-1 --format "{{.State.Health.Status}}"
unhealthy

$ podman logs --tail 3 cubeclicker-db-1
2026-12-03 11:06:57.179 UTC [1] LOG:  listening on Unix socket "/var/run/postgresql/.s.PGSQL.5432"
2026-12-03 11:06:57.181 UTC [24] LOG:  database system was shut down at 2026-12-03 11:01:43 UTC
2026-12-03 11:06:57.184 UTC [1] LOG:  database system is ready to accept connections
```
The database itself is ready; only the host's `podman exec` healthcheck path fails.

- Documented `--no-deps` equivalent (same compose files, same smoke image, same assertions):
```
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps db mailpit
UP_DB_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
BUILD_EXIT=0
 Image cubeclicker-frontend:prod-smoke Built

$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps backend frontend frontend-prod
UP_REST_EXIT=0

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
PASS multiplayer explicit leave: D's leave yields memberLeft(left) on A in under 900ms without the grace window — memberLeft(left) received after 2ms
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
```
- `podman compose -f compose.yaml -f compose.smoke.yaml down` → exit 0 (stack removed; the
  database volume was left in place, no `-v`).

- `npm run lint` → exit 0 (no output after the script banner).

Acceptance audit:
- AC-4 (smoke half) → met. The joined guest's stale
  `{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}` yields exactly
  `{"type":"error","code":"bad_message"}` over the real containerized WebSocket, and neither
  joined client observes an `upgradesUpdate` in the 200 ms window (smoke PASS line above).
- AC-11 (smoke half) → met. No `upgradesUpdate` frame is encoded or sent through the real
  container path: the negative window is clean on both clients, and the benchmark's
  `SERVER_MESSAGE_TYPES` now lists only the post-removal server catalog.
- AC-17 (smoke half) → met for the local container path. The same smoke run proves the backend
  container answers `GET /healthz` with `{"status":"ok"}`, serves the WebSocket endpoint, and
  boots after the migration phase (the smoke exercised join/auth/metrics and the stale-frame
  rejection on the migrated stack); the deployed PITR/maintenance cutover remains T7's
  documentation scope, not performed here.

Deviations from spec: none in code. The only deviation is operational: the pinned
`npm run smoke` wrapper aborts on this host's `podman exec`/crun `oom_score_adj` limitation
before any assertion; the project's documented `--no-deps` equivalent ran the identical stack
and smoke image to 30/30 PASS, as `plan.md` allows. `status.md`/`tasks.md` remain
orchestrator-owned and were not staged or edited by this task.
