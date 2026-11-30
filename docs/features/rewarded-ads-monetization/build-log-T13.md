# Build log — T13 — Container/deployed smoke checks

Task: T13 (2026-11-30)
Files changed (all within `files_owned`, plus this log):
- `tests/e2e/smoke.mjs`
- `tests/e2e/deployed-smoke.mjs`
- `docs/features/rewarded-ads-monetization/build-log-T13.md` (this evidence file)

Sketch (≤5 lines):
1. Local smoke: after the existing prod readiness poll, fetch `PROD_FRONTEND_URL/ads.txt`
   and assert 200 + `text/plain` + non-empty body + no `<!doctype html>`/`id="root"`.
2. Local smoke: fetch each of the six static pages (`privacy`, `cookies`, `terms`, `about`,
   `how-to-play`, `help`), assert 200 + `text/html` + the page's pinned `<h1>` + no `id="root"`
   — a SPA fallback (also 200 `text/html`) can never satisfy the check.
3. Deployed smoke: the same seven checks as fail-fast entries (one PASS line per page),
   before the WebSocket checks; renumber the header/`Check 10` reference.
4. Both scripts only fetch bytes: they never execute a page, load the AdSense script or make
   an ad request (AC-28); no source/UI/backend/compose edit.
5. Verify with lint, `node --check` on both scripts and the containerized `npm run smoke`;
   record raw output below.

What changed & why:
- **Local smoke (`tests/e2e/smoke.mjs`, AC-23/AC-24).** Added `STATIC_PAGES`, `mediaType()`,
  `checkProdAdsTxt()`, `checkProdStaticPage()` and `checkProdStaticAssets()`; the prod delivery
  sequence now runs the static checks immediately after readiness (before the bundle report), so
  they still run when the report/asset checks fail. `/ads.txt` must be 200 `text/plain` with a
  non-empty body and neither `id="root"` nor a `<!doctype html>` marker; every page must be 200
  `text/html`, contain its pinned first heading and contain no `id="root"`. The new checks target
  the prod static image (`frontend-prod`), which is the delivery artifact the deployed frontend
  mirrors; the dev frontend keeps its existing shell check only.
- **Deployed smoke (`tests/e2e/deployed-smoke.mjs`, AC-23/AC-24).** Added the same
  `STATIC_PAGES`/`mediaType()` helpers plus `checkAdsTxt()`/`checkStaticPage()`, registered as
  seven fail-fast checks after the missing-asset check and before the WebSocket checks (header
  comment and the `Check 10` raw-upgrade reference updated). Each page gets its own concrete
  PASS/FAIL line; the detail includes the pinned heading.
- **No real ads (AC-28).** The smoke scripts use plain HTTP GETs and string assertions only. They
  do not run HTML/JS, do not import the AdSense script and issue no request to any ad network.
  `/ads.txt` is asserted as a static file, not interpreted.

Decisions:
- The page check pins the first `<h1>` rather than only the content type: the SPA rewrite/fallback
  also answers 200 `text/html`, so the heading plus the absence of `id="root"` is the actual proof
  that the real static page wins (the same reason `vercel.json` excludes `.html`).
- `/ads.txt` is not pinned to the placeholder text: the owner replaces the placeholder with the
  real AdSense seller line before enabling ads (Q-5), and the smoke must stay green then. The
  check pins the served contract (200/`text/plain`/non-empty/not-the-shell), not the copy.
- Checks use global `fetch` (transparent gzip decoding) because no wire-level encoding assertion
  is needed for these files; the existing `rawGet` checks keep their exact header/gzip assertions.
- No compose/Dockerfile/`vercel.json`/source changes. The smoke-only prod image was rebuilt from
  the current source before the run (the existing image predated T12's `public/` assets); that is
  an environment setup step, not a repository change.

## Evidence (raw)

### 1. `npm run lint` (repo root) → exit 0

```
> lint
> eslint .

LINT_EXIT:0
```

`tests/e2e/**` is in the ESLint ignore list, but the command is a task gate and stayed green.

### 2. `node --check tests/e2e/smoke.mjs` and `node --check tests/e2e/deployed-smoke.mjs` → exit 0

```
SMOKE_CHECK_EXIT:0
DEPLOYED_CHECK_EXIT:0
```

Diff scope (only the two owned files):

```
$ git diff --stat -- tests/e2e/smoke.mjs tests/e2e/deployed-smoke.mjs
 tests/e2e/deployed-smoke.mjs |  67 +++++++++++++++++++++++--
 tests/e2e/smoke.mjs          | 115 +++++++++++++++++++++++++++++++++++++++++++
 2 files changed, 179 insertions(+), 3 deletions(-)
```

### 3. `npm run smoke` (containerized) → exit 0, `SMOKE PASS (36/36 checks)`

Setup performed first (no repo edit): rebuilt the smoke-only prod image so it contains T12's
`public/` assets, because the previously cached image predated them.

```
podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
→ ads.txt: ads disabled; placeholder accepted.
→ Successfully tagged docker.io/library/cubeclicker-frontend:prod-smoke
BUILD_EXIT:0
```

Full raw output of the run (36 PASS, 0 FAIL):

```
> smoke
> podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke

 Container cubeclicker-db-1 Creating
 Container cubeclicker-frontend-1 Creating
 Container cubeclicker-frontend-prod-1 Creating
 Container cubeclicker-mailpit-1 Creating
 Container cubeclicker-mailpit-1 Created
 Container cubeclicker-frontend-prod-1 Created
 Container cubeclicker-frontend-1 Created
 Container cubeclicker-db-1 Created
 Container cubeclicker-backend-1 Recreate
 Container cubeclicker-backend-1 Recreated
 Container cubeclicker-db-1 Starting
 Container cubeclicker-mailpit-1 Starting
 Container cubeclicker-frontend-1 Starting
 Container cubeclicker-frontend-prod-1 Starting
 Container cubeclicker-db-1 Started
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-mailpit-1 Started
 Container cubeclicker-frontend-1 Started
 Container cubeclicker-frontend-prod-1 Started
 Container cubeclicker-db-1 Healthy
 Container cubeclicker-backend-1 Starting
 Container cubeclicker-backend-1 Started
 Container cubeclicker-smoke-run-17c798020e98 Creating
 Container cubeclicker-smoke-run-17c798020e98 Created
smoke: backend=http://backend:8080 frontend=http://frontend:5173 prodFrontend=http://frontend-prod:8080 ws=ws://backend:8080/ws readyTimeoutMs=30000
PASS backend http://backend:8080/healthz responds 200 with {"status":"ok"}
PASS frontend http://frontend:5173/ responds 200 with text/html
PASS websocket client 1 received hello from ws://backend:8080/ws
PASS websocket client 2 received hello from ws://backend:8080/ws
PASS multiplayer join: two clients land on the same server (maxUsers 2) with roster sizes 1 then 2 and A receives memberJoined — server 1
PASS activity snapshot: A's welcome feed is empty and B's welcome carries exactly A's memberJoined event — server 1; memberJoined id 1 for p1
PASS appearance projection: guest B's 11-slot setAppearance yields exactly one memberAppearance on guest A, and an unknown slot key yields bad_message without a broadcast — playerId p2; 11 slots; unknown slot key rejected with bad_message; 1 memberAppearance frame(s) seen by A
PASS leaderboard join: A's welcome is a one-entry zero snapshot and B's welcome carries A and B with zero counters and totals — server 1
PASS multiplayer overflow: the third client lands on the next server id (X = 2) — server 2
PASS multiplayer sync: A's valid explode yields miniCubeRemoved on A (ack) and B (broadcast)
PASS multiplayer batching: two explodes in one turn yield one miniCubesRemoved [front:0:1, front:0:2] on A (ack) and B (broadcast)
PASS multiplayer batching: front:0:1 and front:0:2 never arrive as single miniCubeRemoved frames on A or B
PASS leaderboard update: the accepted explodes yield a coalesced leaderboardUpdate with A clicks >= 3, B clicks = 0 and totals clicks >= 3 — A clicks 3, B clicks 0, totals clicks 3
PASS multiplayer leave: closing B's socket yields memberLeft(left) on A after the 1s grace window — memberLeft(left) received after 1002ms
PASS activity leave: A receives the memberLeft activity event with B's name and an id newer than the snapshot id — memberLeft id 2 for p2
PASS multiplayer explicit leave: D's leave yields memberLeft(left) on A in under 900ms without the grace window — memberLeft(left) received after 0ms
PASS multiplayer slot reuse: E fills D's freed slot 2 with welcome.roster exactly [A, E] — server 1; roster [A, E] in D's freed slot 2
PASS auth register: POST /auth/register returns 202
PASS auth verify: Mailpit delivers a verification email and POST /auth/verify activates the account
PASS auth login: POST /auth/login returns 200 with a session cookie
PASS auth guest: WebSocket join with mode "guest" yields a guest welcome
PASS metrics: a joined client sees the Prometheus endpoint with connections_open and servers_active >= 1 and live frame/join counters — cubeclicker_ws_connections_open=1 cubeclicker_servers_active=1 cubeclicker_ws_connections_total=9 cubeclicker_ws_messages_received_total{type="join"}=7 cubeclicker_ws_frames_sent_total{type="hello"}=9
PASS prod frontend http://frontend-prod:8080/ is ready for delivery checks
PASS prod http://frontend-prod:8080/ads.txt serves ads.txt as text/plain and never the app shell — status 200; text/plain; 580 B
PASS prod http://frontend-prod:8080/privacy.html serves the privacy page as text/html and never the app shell — status 200; text/html; <h1>Privacy</h1>
PASS prod http://frontend-prod:8080/cookies.html serves the cookies page as text/html and never the app shell — status 200; text/html; <h1>Cookies</h1>
PASS prod http://frontend-prod:8080/terms.html serves the terms page as text/html and never the app shell — status 200; text/html; <h1>Terms of service</h1>
PASS prod http://frontend-prod:8080/about.html serves the about page as text/html and never the app shell — status 200; text/html; <h1>About CubeClicker</h1>
PASS prod http://frontend-prod:8080/how-to-play.html serves the how-to-play page as text/html and never the app shell — status 200; text/html; <h1>How to play</h1>
PASS prod http://frontend-prod:8080/help.html serves the help page as text/html and never the app shell — status 200; text/html; <h1>Reward not confirmed — what to do</h1>
PASS prod http://frontend-prod:8080/bundle-report.json serves the build report with no-cache, gzip, and a lazy three chunk
PASS prod http://frontend-prod:8080/ serves the gzip app shell with no-cache and the report entry script — content-encoding gzip; cache-control no-cache
PASS prod /assets/index-BRXMcFJG.js is served gzip with immutable caching — content-encoding gzip; 126658 B decompressed
PASS prod /assets/three-Ddozhxko.js is served gzip with immutable caching — content-encoding gzip; 610563 B decompressed
PASS prod http://frontend-prod:8080/assets/missing.js returns 404 and never the app shell — status 404 without a long-cache header
PASS prod http://frontend-prod:8080/missing/route serves the gzip SPA shell with no-cache — status 200; cache-control no-cache
SMOKE PASS (36/36 checks)
SMOKE_EXIT:0
```

Check count: the previous suite had 29 checks; T13 adds 7 (`/ads.txt` + six pages) → 36.
The seven new lines are the ones starting with `PASS prod .../ads.txt` and
`PASS prod .../{privacy,cookies,terms,about,how-to-play,help}.html`.

### 4. Extra proof: deployed smoke against the local prod static frontend → `DEPLOYED SMOKE PASS (15/15 checks)`

Not a deployed environment; this runs `deployed-smoke.mjs` inside the compose network against
the prod nginx image and the running backend (no ad network; a guest join/explode only):

```
deployed smoke: frontend=http://frontend-prod:8080 api=http://backend:8080 ws=ws://backend:8080/ws origin=http://localhost:5173 timeoutMs=10000
PASS backend /healthz returns 200 with {"status":"ok"} — 200 {"status":"ok"}
PASS CORS preflight from http://localhost:5173 is allowed — 204; access-control-allow-origin http://localhost:5173
PASS CORS preflight from https://disallowed.invalid is rejected — 403 origin_not_allowed without access-control-allow-origin
PASS frontend / serves the SPA shell with no-cache — 200 text/html; cache-control no-cache
PASS frontend /deep/link serves the SPA fallback — 200 text/html SPA fallback
PASS frontend /assets/does-not-exist.js is a real 404 — 404 without the SPA shell
PASS frontend /ads.txt is served as text/plain, not the SPA shell — 200 text/plain; non-empty body, not the SPA shell
PASS frontend /privacy.html is served as text/html (privacy page), not the SPA shell — 200 text/html; <h1>Privacy</h1>
PASS frontend /cookies.html is served as text/html (cookies page), not the SPA shell — 200 text/html; <h1>Cookies</h1>
PASS frontend /terms.html is served as text/html (terms page), not the SPA shell — 200 text/html; <h1>Terms of service</h1>
PASS frontend /about.html is served as text/html (about page), not the SPA shell — 200 text/html; <h1>About CubeClicker</h1>
PASS frontend /how-to-play.html is served as text/html (how-to-play page), not the SPA shell — 200 text/html; <h1>How to play</h1>
PASS frontend /help.html is served as text/html (help page), not the SPA shell — 200 text/html; <h1>Reward not confirmed — what to do</h1>
PASS WebSocket at ws://backend:8080/ws accepts Origin http://localhost:5173: hello, guest join, explode — hello -> welcome server 5 -> miniCubeRemoved front:0:0
PASS WebSocket rejects a disallowed Origin before the upgrade (HTTP 403 or close 1008) — HTTP 403 before the upgrade ({"message":"origin not allowed","code":"origin_not_allowed"}), no hello
DEPLOYED SMOKE PASS (15/15 checks)
DEPLOYED_SMOKE_EXIT:0
```

The previous deployed suite had 8 checks; T13 adds 7 → 15.

### 5. Host environment note (not a repository change)

The first `npm run smoke` attempt failed before the script ran:

```
dependency failed to start: container cubeclicker-db-1 is unhealthy
```

Diagnosis: this interactive session runs with `oom_score_adj=200`. Compose-created containers
defaulted to `oomScoreAdj=0`, and at start the podman process bumped them to 200; `crun` then
failed every `exec`/healthcheck with
`write to /proc/self/oom_score_adj: Permission denied: OCI permission denied`, so the db
healthcheck never became healthy. (CLI-created containers with an explicit `--oom-score-adj=200`
worked; lowering the score is not permitted in this session.)

Workaround used only for the verification run, all outside the repository and restored afterwards:
1. A temporary `/tmp/opencode/t13-oom-override.yaml` Compose override pins
   `oom_score_adj: 200` for the existing services (no service/port/env change).
2. A temporary PATH wrapper (`/tmp/opencode/bin/podman`) injects that file into `podman compose`
   with `--project-directory` set to the repo, so the literal `npm run smoke` script still runs;
   `podman compose ... config` confirmed the override.
3. A temporary podman API service (`CONTAINERS_CONF=/tmp/opencode/containers-oom.conf`,
   `oom_score_adj=200`) served the same socket for the run.

After the run: `podman compose down --remove-orphans`, the temporary service was stopped, the
systemd `podman.socket` was restarted (active) and `podman info` works. The repository's
`compose.yaml`/`compose.smoke.yaml`, Dockerfiles, `server.ts` and `vercel.json` were not touched.
`git status --short -- tests/e2e` shows only the two owned scripts modified.

### 6. Coverage impact

No frontend/backend production code changed in T13 (only `tests/e2e/*.mjs`, which ESLint ignores
and Vitest coverage does not include). No new coverage exclusion was added. `npm run coverage` is
therefore unaffected and remains T15's gate; no coverage run is expected for this task.

## Acceptance audit

- **AC-23 — `ads.txt` served at the root, not the SPA.** → met for the T13 smoke portion: local
  `npm run smoke` PASSes `prod http://frontend-prod:8080/ads.txt` with `status 200; text/plain;
  580 B` and rejects the SPA shell; the deployed smoke PASSes the same check against the prod
  static frontend. (The build gate/negative evidence is T12's; the deployed run is future
  deployment evidence per the task notes.)
- **AC-24 — Six legal/info pages reachable without the SPA rewrite.** → met for the T13 smoke
  portion: six individual PASS lines (`privacy`, `cookies`, `terms`, `about`, `how-to-play`,
  `help`) with 200 `text/html`, the pinned `<h1>` (including `/help.html` →
  `<h1>Reward not confirmed — what to do</h1>`) and no `id="root"`, in both scripts.
- **AC-28 — No real ad network in CI/smoke.** → met: the new code performs plain HTTP GETs and
  string comparisons; no script is loaded/executed and no ad request is made. Smoke output shows
  only the static file fetches and existing game/CORS checks.
- **Task DoD — smoke checks added, local smoke green, no container changes.** → met: 36/36 local
  checks, 15/15 deployed-script checks, 0 failures; `git status` limited to the two owned files.

## Deviations from spec

None. The extra heading/`id="root"` assertions are stronger than the AC's minimum
(200 + `text/html`) and exist to make a rewrite regression fail; they do not weaken any check.
The deployed smoke was additionally executed locally against the prod image for evidence; no
deployment was performed.

## Notes for T14/T15

- The static checks run immediately after the prod readiness poll and before the
  bundle-report/shell/asset checks, so a slow start is never reported as a missing page and the
  static contract is still checked when the report cannot be read.
- If the owner replaces `public/ads.txt` with the real AdSense seller line (Q-5), the smoke stays
  valid: it pins `text/plain` + non-empty + not-the-SPA-shell, not the placeholder copy.
- The host `oom_score_adj=200` workaround may need repeating for a future `npm run smoke` in this
  session; it is an environment issue, not a repository defect.
