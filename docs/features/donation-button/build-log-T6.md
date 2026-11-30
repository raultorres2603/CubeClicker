# Build log — T6 — Verify & integrate

Task: T6 (2026-11-30)
Files changed: `docs/features/donation-button/build-log-T6.md`, `docs/features/donation-button/evidence/*.png` (four screenshots)
Production/test/config/docs changes: **none** (T6 is verification only; no source, config, workflow, test, spec, plan, tasks, status or review edit)

What changed & why:

- Ran the complete T6 gate on the post-T5 tree `1fe1c7d` and recorded raw output below: lint, typecheck, tests, coverage, build, the Mailpit-primed containerized smoke, the pinned actionlint container, the `vercel.json`/`render.yaml` parses and the scope audit.
- Ran the required manual containerized pass against the real dev stack with `VITE_DONATION_URL=https://example.com/`, then restarted the frontend without the variable. Four screenshots were saved under `evidence/`.
- Confirmed AC-1…AC-12 with the matrix at the end; no defect was found and no production change was made.

Decisions / limitations:

- **Smoke host limitation (pre-existing, recorded in T4, reproduced here).** `podman exec` into compose-created containers fails with `crun: write to /proc/self/oom_score_adj: Permission denied`, so the `db` healthcheck never goes healthy and the bare `npm run smoke` aborts at Compose's dependency gate before any smoke assertion. The documented N1 recipe (pre-start Mailpit + build `frontend-prod`) was executed first; the T4 `--no-deps` sequence then ran the same stack and same smoke image to a 29/29 PASS. Both outputs are below.
- **Browser used.** This session exposes no in-app-browser tool and no browser skill (the skill catalog contains only `web-implementation`; a tool search for browser/playwright/navigate/screenshot returned no page-driving tool, and loading a `browser` skill was rejected as unavailable). The manual pass was therefore driven in the host **Google Chrome 158.0.8127.88** headless instance over the Chrome DevTools Protocol from Node 24 (`fetch` + global `WebSocket`, zero dependencies) — real browser rendering, real tab/Window targets, `Page.captureScreenshot` for the evidence PNGs. Everything the brief asks the in-app browser to prove was exercised. This is a tooling substitution, not a skipped step.
- **Manual stack start.** The documented `VITE_DONATION_URL=https://example.com/ podman compose up` was attempted first and aborted on the same `db` health gate (raw output below); the same `--no-deps` service start from T4 was used, then the feature checks ran unchanged.
- The four screenshots are committed; the CDP scripts and JSON result files live in `/tmp/opencode/donation-t6/` (not repository artifacts) and their complete raw output is reproduced below.

## Environment

```
$ node --version
v24.22.3
$ npm --version
11.19.1
$ podman --version
podman version 6.2.0
$ git rev-parse HEAD
1fe1c7d5e7a59736be1d88dd734921f541fcada8
$ git log -1 --format='%h %s'
1fe1c7d docs: document optional donation link configuration
```

## Evidence

### `npm run lint` (exit 0)

```
$ npm run lint
> lint
> eslint .

LINT_EXIT=0
```

### `npm run typecheck` (exit 0)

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

### `npm test` (exit 0)

```
$ npm test
> test
> npm run test --workspaces --if-present

> test
> vitest run

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend
 ...
 Test Files  52 passed (52)
      Tests  2093 passed (2093)
   Start at  14:23:53
   Duration  4.23s (transform 5.83s, setup 0ms, collect 16.26s, tests 27.96s, environment 10ms, prepare 4.67s)

> test
> vitest run
 ...
 Test Files  84 passed (84)
      Tests  2899 passed (2899)
   Start at  14:23:58
   Duration  4.55s (transform 10.56s, setup 0ms, collect 29.23s, tests 18.66s, environment 12.28s, prepare 6.69s)

TEST_EXIT=0
```

The jsdom canvas `getContext()` / `THREE.WebGLRenderer` stderr lines are pre-existing and non-fatal; every file and test passes.

Focused feature-test re-run for the AC matrix (`npm test --workspace @cubeclicker/frontend -- --reporter=verbose src/donation.test.ts src/ui/UserPanel.test.tsx src/ui/game-view.css.test.ts src/App.test.tsx`, exit 0):

```
 Test Files  4 passed (4)
      Tests  211 passed (211)
   Start at  14:33:38
   Duration  2.30s (transform 535ms, setup 0ms, collect 861ms, tests 1.75s, environment 1.05s, prepare 216ms)
FOCUSED_TEST_EXIT=0

✓ src/donation.test.ts > DONATION_URL_ENV_VAR > pins the public build-time variable name
✓ src/donation.test.ts > resolveDonationUrl — accepted values > keeps the path and query unchanged
✓ src/donation.test.ts > resolveDonationUrl — accepted values > normalizes a bare host to a trailing slash
✓ src/donation.test.ts > resolveDonationUrl — accepted values > trims surrounding whitespace before parsing
✓ src/donation.test.ts > resolveDonationUrl — default environment > reads the Vite environment when no record is passed
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a data: URL
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a javascript: URL
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a missing key
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for an empty string
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for an http:// URL (mixed content)
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a non-string value
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a protocol-relative URL
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a relative URL
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a scheme-only URL
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a URL carrying a password with an empty username
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a URL carrying a username
✓ src/donation.test.ts > resolveDonationUrl — rejected values render no link > returns null for a whitespace-only string
✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > exposes a native link with the announced new-tab name and no handler or override
✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > keeps the exact panel markup when supportUrl is omitted, null or empty
✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > moves document.activeElement to the support link on focus
✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > renders the exact pinned anchor after the toggle when supportUrl is set
✓ src/ui/UserPanel.test.tsx > UserPanel support link (donation-button AC-1, AC-2, AC-4, AC-6) > stacks the support link after Users on Server and the optional return, before the open crew list
✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > cascades the pill metrics onto real markup
✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > declares no position, layer, motion or transform and no hiding rule at 720 px
✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > declares the exact raised pill with the 44 px target and wrap safeguards
✓ src/ui/game-view.css.test.ts > support link chrome (donation-button AC-2, AC-4, AC-6, AC-7, AC-8) > renders the decorative heart glyph and the pinned hover/focus states
✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > calls no session command while rendering the link
✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > keeps the golden welcomed shell unchanged when the variable is unset
✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > renders exactly one support link with the resolved href and new-tab semantics
✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > renders no support link for an empty value
✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > renders no support link for a non-https value
✓ src/App.test.tsx > App — donation support link (donation-button AC-1, AC-5, AC-11) > serializes the exact anchor once and appends no query in SSR markup
```

### `npm run coverage` (exit 0, thresholds ≥ 80 in both workspaces)

Thresholds are pinned identically in `src/backend/vitest.config.ts` and `src/frontend/vitest.config.ts`:

```
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
```

Raw per-workspace tables:

```
$ npm run coverage
> coverage
> npm run coverage --workspaces --if-present

> coverage
> vitest run --coverage

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend
 ...
 Test Files  52 passed (52)
      Tests  2093 passed (2093)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.09 |    92.24 |   99.65 |   97.09 |

> coverage
> vitest run --coverage

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
 ...
 Test Files  84 passed (84)
      Tests  2899 passed (2899)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.79 |   98.6 |   97.22 |
 src               |   88.75 |    86.53 |   95.74 |   88.75 |
  App.tsx          |   86.79 |    83.33 |   96.42 |   86.79 | ...41-443,465-466
  donation.ts      |     100 |    93.33 |     100 |     100 | 52
  ...
  UserPanel.tsx    |     100 |      100 |     100 |     100 |
COVERAGE_EXIT=0
```

Per-workspace gate: **backend 97.09 / 92.24 / 99.65 / 97.09**, **frontend 97.22 / 96.79 / 98.6 / 97.22** (statements / branches / functions / lines) — all ≥ 80. No coverage exclusion, threshold or configuration change exists in the feature diff; the new `donation.ts` is included at 100 % statements/lines and the changed `UserPanel.tsx` at 100 % across all four metrics.

### `npm run build` (exit 0)

```
$ npm run build
> build
> npm run build --workspaces --if-present

> build
> tsc

> build
> vite build && node scripts/check-bundle-budget.mjs

vite v7.3.7 building client environment for production...
✓ 118 modules transformed.
dist/index.html                                        0.49 kB │ gzip:   0.30 kB
dist/assets/index-DfJSGpi3.css                        46.21 kB │ gzip:   8.31 kB
dist/assets/index-BiYH6XhJ.js                        111.83 kB │ gzip:  33.89 kB
dist/assets/react-BYqCGoBQ.js                        221.70 kB │ gzip:  68.96 kB
dist/assets/three-Ddozhxko.js                        610.56 kB │ gzip: 154.65 kB
✓ built in 1.50s
entry index assets/index-BiYH6XhJ.js raw=111833 gzip=33889
initial files=2 raw=333532 gzip=102845 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1027665 gzip=287456 budget=300000
...
Bundle budget OK.
BUILD_EXIT=0
```

### Containerized smoke — Mailpit-primed recipe (N1), documented attempt and workaround

Documented recipe pre-start (taken from CI/README and T4):

```
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit
 Container cubeclicker-mailpit-1 Started
MAILPIT_UP_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
 ...
 Image cubeclicker-frontend:prod-smoke Built
FRONTEND_PROD_BUILD_EXIT=0
```

Bare `npm run smoke` (the T6 verify command) on this host:

```
$ npm run smoke
> smoke
> podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke
 ...
 Container cubeclicker-db-1 Starting
 Container cubeclicker-frontend-prod-1 Started
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose -f compose.yaml -f compose.smoke.yaml run --rm smoke: exit status 1
SMOKE_EXIT=1
```

Host diagnosis (not caused by the feature; the same limitation was recorded in T4):

```
$ podman exec cubeclicker-db-1 true
Error: crun: write to `/proc/self/oom_score_adj`: Permission denied: OCI permission denied
EXEC_EXIT=126

$ podman inspect cubeclicker-db-1 --format "{{.State.Health.Status}}"
unhealthy
INSPECT_EXIT=0

$ podman inspect cubeclicker-db-1 --format '{{range .State.Health.Log}}exit={{.ExitCode}} output={{printf "%q" .Output}}{{"\n"}}{{end}}'
exit=1 output=""
exit=1 output=""
exit=1 output=""
exit=1 output=""
exit=1 output=""
INSPECT_LOG_EXIT=0

$ podman logs --tail 3 cubeclicker-db-1
2026-11-30 13:25:35.001 UTC [1] LOG:  listening on Unix socket "/var/run/postgresql/.s.PGSQL.5432"
2026-11-30 13:25:35.004 UTC [52] LOG:  database system was shut down at 2026-11-30 13:25:34 UTC
2026-11-30 13:25:35.012 UTC [1] LOG:  database system is ready to accept connections
LOGS_EXIT=0
```

The `db` process is ready; only Podman's healthcheck exec path fails, so Compose's own dependency gate aborts the one-shot run before any smoke assertion. The T4-recorded workaround starts the same services with `--no-deps` and runs the same smoke image/assertions:

```
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps db mailpit
 Container cubeclicker-mailpit-1 Running
 Container cubeclicker-db-1 Running
UP_DB_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
BUILD_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps backend frontend frontend-prod
 Container cubeclicker-frontend-prod-1 Running
 Container cubeclicker-frontend-1 Running
 Container cubeclicker-backend-1 Starting
 Container cubeclicker-backend-1 Started
UP_REST_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml run --rm --no-deps smoke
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
PASS multiplayer leave: closing B's socket yields memberLeft(left) on A after the 1s grace window — memberLeft(left) received after 1005ms
PASS activity leave: A receives the memberLeft activity event with B's name and an id newer than the snapshot id — memberLeft id 2 for p2
PASS multiplayer explicit leave: D's leave yields memberLeft(left) on A in under 900ms without the grace window — memberLeft(left) received after 0ms
PASS multiplayer slot reuse: E fills D's freed slot 2 with welcome.roster exactly [A, E] — server 1; roster [A, E] in D's freed slot 2
PASS auth register: POST /auth/register returns 202
PASS auth verify: Mailpit delivers a verification email and POST /auth/verify activates the account
PASS auth login: POST /auth/login returns 200 with a session cookie
PASS auth guest: WebSocket join with mode "guest" yields a guest welcome
PASS metrics: a joined client sees the Prometheus endpoint with connections_open and servers_active >= 1 and live frame/join counters — cubeclicker_ws_connections_open=1 cubeclicker_servers_active=1 cubeclicker_ws_connections_total=9 cubeclicker_ws_messages_received_total{type="join"}=7 cubeclicker_ws_frames_sent_total{type="hello"}=9
PASS prod frontend http://frontend-prod:8080/ is ready for delivery checks
PASS prod http://frontend-prod:8080/bundle-report.json serves the build report with no-cache, gzip, and a lazy three chunk
PASS prod http://frontend-prod:8080/ serves the gzip app shell with no-cache and the report entry script — content-encoding gzip; cache-control no-cache
PASS prod /assets/index-BeGUgxo1.js is served gzip with immutable caching — content-encoding gzip; 111963 B decompressed
PASS prod /assets/three-Ddozhxko.js is served gzip with immutable caching — content-encoding gzip; 610563 B decompressed
PASS prod http://frontend-prod:8080/assets/missing.js returns 404 and never the app shell — status 404 without a long-cache header
PASS prod http://frontend-prod:8080/missing/route serves the gzip SPA shell with no-cache — status 200; cache-control no-cache
SMOKE PASS (29/29 checks)
SMOKE_WORKAROUND_EXIT=0
```

This smoke built the `prod` frontend with **no** `--build-arg VITE_DONATION_URL` (default empty), so the "hidden by default" production path stays green; the smoke itself is unchanged (no new service). Cleanup:

```
$ podman compose -f compose.yaml -f compose.smoke.yaml down -v
 ...
 Volume cubeclicker_db-data Removed
SMOKE_DOWN_EXIT=0
```

### Pinned workflow/lint and manifest parses (all exit 0)

```
$ podman run --rm -v "$PWD:/repo:z" -w /repo docker.io/rhysd/actionlint:1.7.12 .github/workflows/*.yml
(no output)
ACTIONLINT_EXIT=0

$ node -e "JSON.parse(require('node:fs').readFileSync('src/frontend/vercel.json','utf8'));console.log('vercel.json: valid JSON')"
vercel.json: valid JSON
VERCEL_PARSE_EXIT=0

$ node -e "const yaml=require('js-yaml');yaml.load(require('node:fs').readFileSync('render.yaml','utf8'));console.log('render.yaml: valid YAML')"
render.yaml: valid YAML
RENDER_PARSE_EXIT=0
```

### Scope audit — AC-11 (`git diff --name-only`, feature commits `origin/main..HEAD`)

```
$ git diff --name-only origin/main...HEAD
.github/workflows/deploy.yml
README.md
compose.yaml
docs/architecture/containerization.md
docs/architecture/deployment.md
docs/architecture/vercel-render-neon.md
docs/features/donation-button/build-log-T1.md
docs/features/donation-button/build-log-T2.md
docs/features/donation-button/build-log-T3.md
docs/features/donation-button/build-log-T4.md
docs/features/donation-button/build-log-T5.md
docs/product/glossary.md
docs/product/vision.md
src/frontend/Dockerfile
src/frontend/src/App.test.tsx
src/frontend/src/App.tsx
src/frontend/src/donation.test.ts
src/frontend/src/donation.ts
src/frontend/src/ui/UserPanel.test.tsx
src/frontend/src/ui/UserPanel.tsx
src/frontend/src/ui/game-view.css
src/frontend/src/ui/game-view.css.test.ts

$ git diff --name-only origin/main...HEAD | grep -E '^(src/backend/|package\.json$|package-lock\.json$|src/frontend/vite\.config\.ts$|src/frontend/nginx\.conf$|src/frontend/vercel\.json$|render\.yaml$|compose\.smoke\.yaml$|docs/architecture/frontend-rendering\.md$)'
(no matches)
no forbidden paths in feature commits

$ git log origin/main..HEAD --name-only --format='%h %s' -- docs/features/README.md
(no output)
```

- Application/config production changes are exactly the AC-11 allow-list: `src/frontend/src/donation.ts`, `src/frontend/src/ui/UserPanel.tsx`, `src/frontend/src/ui/game-view.css`, `src/frontend/src/App.tsx`, `compose.yaml`, `src/frontend/Dockerfile`, `.github/workflows/deploy.yml` — plus their tests and the T5 docs.
- No `src/backend/**`, `package.json`, `package-lock.json`, `src/frontend/vite.config.ts`, `src/frontend/nginx.conf`, `src/frontend/vercel.json`, `render.yaml`, `compose.smoke.yaml` or `docs/architecture/frontend-rendering.md` change.
- `docs/features/README.md` is the orchestrator-owned pre-existing working-tree edit (the donation-button row at state `planning`); it is **not** in any feature commit (audit above) and was not touched by T6. Working tree at verification time: `git diff --name-only` → `docs/features/README.md` only (plus the untracked planner/orchestrator artifacts `spec.md`, `plan.md`, `tasks.md`, `status.md`, `reviews/` and this task's `evidence/`).

### AC-9 configuration evidence (re-run)

```
$ podman compose config 2>/dev/null | grep -n "VITE_DONATION_URL"
94:      VITE_DONATION_URL: ""
CONFIG_DEFAULT_EXIT=0

$ VITE_DONATION_URL=https://example.com/ podman compose config 2>/dev/null | grep -n "VITE_DONATION_URL"
94:      VITE_DONATION_URL: https://example.com/
CONFIG_SET_EXIT=0
```

The `prod` build-arg proof (fresh `--no-cache` image + asset grep, both directions) and the single additive `deploy.yml` line are recorded in `build-log-T4.md` and re-linted by the actionlint run above.

### AC-10 documentation evidence (re-run on the post-T5 tree)

```
$ grep -nF 'The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).' README.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md
README.md:353:...
docs/architecture/deployment.md:38:...
docs/architecture/deployment.md:48:...
docs/architecture/vercel-render-neon.md:38:...
docs/architecture/vercel-render-neon.md:48:...
FULL_SENTENCE_GREP_EXIT=0

$ grep -n "VITE_DONATION_URL" README.md docs/architecture/containerization.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md | wc -l
17

$ grep -n "no runtime environment variable" docs/architecture/containerization.md
64:- **Unchanged health, WebSocket, and environment conventions.** ... no runtime environment variable is added to the frontend image — the optional public `VITE_DONATION_URL` build arg is accepted ...
CONTAINERIZATION_GREP_EXIT=0

$ grep -n "### support link" docs/product/glossary.md
178:### support link
GLOSSARY_GREP_EXIT=0

$ grep -n "Free and ad-free" docs/product/vision.md
18:- **Free and ad-free:** no ads and no paid gameplay advantage; donations are voluntary and never gate play, grant advantage or introduce a purchase flow.
VISION_GREP_EXIT=0
```

The exact full qualifier sentence matches five lines across the three required files (README once, deployment twice, vercel-render-neon twice). The complete T5 positive/count/negative grep record and the README Configuration/Operations changes are in `build-log-T5.md`.

## Manual containerized pass

### Stack start

Documented command attempted first (with the accepted feature variable):

```
$ VITE_DONATION_URL=https://example.com/ podman compose up
 ...
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose up: exit status 1
COMPOSE_UP_DOCUMENTED_EXIT=1
```

The same host `crun`/healthcheck limitation documented above; services were then started with the T4 `--no-deps` form (fresh volume, migrations/bootstrap ran through the backend's own DB connection):

```
$ VITE_DONATION_URL=https://example.com/ podman compose up -d --no-deps db mailpit
 Container cubeclicker-mailpit-1 Running
 Container cubeclicker-db-1 Running
UP_DB_EXIT=0

$ VITE_DONATION_URL=https://example.com/ podman compose up -d --no-deps backend frontend
 Container cubeclicker-frontend-1 Running
 Container cubeclicker-backend-1 Starting
 Container cubeclicker-backend-1 Started
UP_APP_EXIT=0
```

Readiness and the actual value served by Vite (dev server reads the container environment; this also proves the compose passthrough end to end):

```
$ node -e "fetch('http://127.0.0.1:5173/').then(r=>console.log(r.status))"  → 200
$ node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>console.log(r.status, r.text()))"
200 {"status":"ok"}

$ podman inspect cubeclicker-frontend-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E "VITE_DONATION_URL|VITE_WS_URL"
VITE_DONATION_URL=https://example.com/
VITE_WS_URL=ws://localhost:8080/ws

$ fetch('http://127.0.0.1:5173/src/donation.ts') (transformed Vite module)
import.meta.env = {"BASE_URL": "/", "DEV": true, "MODE": "development", "PROD": false, "SSR": false, "VITE_API_URL": "", "VITE_CLOUD_DEPLOY": "false", "VITE_DONATION_URL": "https://example.com/", "VITE_PERF_OVERLAY": "false", "VITE_WS_URL": "ws://localhost:8080/ws"};
export const DONATION_URL_ENV_VAR = "VITE_DONATION_URL";
export function resolveDonationUrl(env = import.meta.env) { ... }
```

### Browser drive

Google Chrome 158.0.8127.88 (Flatpak) was launched headless with CDP (`--headless=new --remote-debugging-port=9222 --remote-allow-origins='*'`; the app page loaded with the real WebGL scene). The driver created a page target, set 1280×720, navigated to `http://localhost:5173/`, clicked the rendered `Play as guest` button and waited for the welcomed shell. Full driver output:

```
browser: Chrome/158.0.8127.88 protocol: 1.3
app shell loaded; menu present
guest joined; support link present
measurements: {
  "viewport": { "width": 1280, "height": 720 },
  "linkCount": 1,
  "panelChildCount": 2,
  "panelChildren": [
    { "tag": "BUTTON", "className": "users-badge", "text": "Users on Server1" },
    { "tag": "A", "className": "support-link", "text": "Support CubeClicker" }
  ],
  "tagName": "A",
  "text": "Support CubeClicker",
  "childNodeCount": 1,
  "hrefAttribute": "https://example.com/",
  "hrefProperty": "https://example.com/",
  "targetAttribute": "_blank",
  "relAttribute": "noopener noreferrer",
  "ariaLabel": "Support CubeClicker (opens in a new tab)",
  "onclickAttribute": null,
  "roleAttribute": null,
  "typeAttribute": null,
  "usersCountText": "1",
  "usersCountData": "1",
  "panelRect": { "x": 1008.625, "y": 16, "width": 255.375, "height": 96, "top": 16, "right": 1264, "bottom": 112, "left": 1008.625 },
  "badgeRect": { "x": 1008.625, "y": 16, "width": 255.375, "height": 44, "top": 16, "right": 1264, "bottom": 60, "left": 1008.625 },
  "linkRect": { "x": 1064.15625, "y": 68, "width": 199.84375, "height": 44, "top": 68, "right": 1264, "bottom": 112, "left": 1064.15625 },
  "styles": {
    "boxSizing": "border-box", "display": "block", "maxWidth": "100%", "minHeight": "44px",
    "whiteSpace": "normal", "textDecorationLine": "none", "position": "static",
    "outlineStyle": "none", "outlineWidth": "3px", "outlineOffset": "0px", "outlineColor": "rgb(232, 246, 255)"
  },
  "beforeContent": "\"♥\"",
  "beforeColor": "rgb(255, 179, 92)",
  "documentScrollWidth": 1280,
  "documentScrollHeight": 720
}
tab trace: [
  { "tag": "CANVAS", "className": "", "text": "", "isSupportLink": false },
  { "tag": "BUTTON", "className": "", "text": "", "isSupportLink": false },
  { "tag": "BUTTON", "className": "users-badge", "text": "Users on Server1", "isSupportLink": false },
  { "tag": "A", "className": "support-link", "text": "Support CubeClicker", "isSupportLink": true }
]
focus state: {
  "activeIsLink": true,
  "focusVisible": true,
  "outlineStyle": "solid",
  "outlineWidth": "2px",
  "outlineColor": "rgb(124, 246, 255)",
  "outlineOffset": "2px",
  "boxShadow": "none"
}
metrics before activation: {"connectionsOpen":"1","connectionsTotal":"1","joins":"1"}
targets before activation: [{"type":"page","url":"http://localhost:5173/"},{"type":"page","url":"about:blank"},{"type":"browser_ui","url":"chrome://omnibox-popup.top-chrome/"}]
new tab target: {"id":"592FCB716A477DD856455CE62717478F","type":"page","url":"https://example.com/","title":""}
metrics after activation: {"connectionsOpen":"1","connectionsTotal":"1","joins":"1"}
game tab after activation: {
  "readyState": "complete",
  "linkCount": 1,
  "linkHref": "https://example.com/",
  "usersCountText": "1",
  "panelPresent": true
}
targets after activation: [
  {"type":"page","url":"https://example.com/"},
  {"type":"page","url":"http://localhost:5173/"},
  {"type":"page","url":"about:blank"},
  {"type":"browser_ui","url":"chrome://omnibox-popup.top-chrome/"}
]
screenshot: docs/features/donation-button/evidence/focus-ring-1280x720.png
screenshot: docs/features/donation-button/evidence/donation-link-1280x720.png
375x667 measurements: {
  "viewport": { "width": 375, "height": 667 },
  "linkCount": 1,
  "linkText": "Support CubeClicker",
  "linkRect": { "x": 223, "y": 87, "width": 136, "height": 50, "top": 87, "right": 359, "bottom": 137, "left": 223 },
  "panelRect": { "x": 223, "y": 16, "width": 136, "height": 121, "top": 16, "right": 359, "bottom": 137, "left": 223 },
  "badgeRect": { "x": 207.8125, "y": 16, "width": 151.1875, "height": 63, "top": 16, "right": 359, "bottom": 79, "left": 207.8125 },
  "panelMaxWidth": "136px",
  "linkStyles": {
    "boxSizing": "border-box", "maxWidth": "100%", "whiteSpace": "normal", "minHeight": "44px",
    "fontSize": "14.4px", "lineHeight": "normal"
  },
  "insidePanel": true,
  "insideViewport": true,
  "overlapsBadge": false,
  "horizontalOverflow": false,
  "documentScrollWidth": 375,
  "documentScrollHeight": 667
}
screenshot: docs/features/donation-button/evidence/donation-link-375x667.png
1280x720 overlap: {
  "viewport": { "width": 1280, "height": 720 },
  "linkRect": { "right": 1264, "left": 1064.15625, "top": 68, "bottom": 112, "width": 199.84375, "height": 44 },
  "badgeRect": { "right": 1264, "left": 1008.625, "top": 16, "bottom": 60, "width": 255.375, "height": 44 },
  "overlapsBadge": false,
  "insideViewport": true,
  "horizontalOverflow": false
}
RESULT_JSON_WRITTEN
MANUAL_PASS_EXIT=0
```

What the run proves, in the brief's terms:

- **Exactly one link under `Users on Server`:** the panel children are the `users-badge` button and the single `A.support-link`, in that order (the link is the third stack position when the spectate return exists; the crew list is closed); `linkCount: 1`.
- **Markup:** native `A`, exact text `Support CubeClicker`, `href=https://example.com/` (the resolver's output; no appended query), `target=_blank`, `rel="noopener noreferrer"`, `aria-label="Support CubeClicker (opens in a new tab)"`, no `onclick`/`role`/`type`, and a single text child (no nested interactive content). The heart is CSS `::before` content (`"♥"`, amber), not markup text.
- **Keyboard + visible focus ring:** four Tab presses move focus canvas → a shell button → `Users on Server` → the support link; `:focus-visible` is true and the computed ring is `outline: solid 2px rgb(124, 246, 255)` at `outline-offset: 2px`, visible in `focus-ring-1280x720.png`.
- **New tab without losing the game session:** pressing Enter on the focused link creates a second page target at exactly `https://example.com/` while the original `http://localhost:5173/` page stays complete. Server-authoritative metrics are unchanged across the activation (`cubeclicker_ws_connections_open` 1 → 1, `cubeclicker_ws_connections_total` 1 → 1, guest joins 1 → 1), and the game tab still shows `Users on Server` count 1 with the leaderboard entry "Player 1" — the socket never closed or reconnected and presence was kept.
- **375×667:** the link is 136 px wide inside the 136 px `max-width: 8.5rem` panel band, 50 px tall (the label wraps; screenshots show `Support` / `CubeClicker` over two lines), fully inside the panel and the viewport, no overlap with the `Users on Server` badge, `document.scrollWidth` = 375 (no horizontal overflow).
- **1280×720:** 199.84×44 px, inside the viewport, no overlap with the badge, no overflow.

Screenshots (committed):

| File | Content |
| --- | --- |
| `evidence/donation-link-1280x720.png` | 1280×720 welcomed shell, one heart-prefixed `Support CubeClicker` pill under `Users on Server` (focus ring visible) |
| `evidence/focus-ring-1280x720.png` | same shell after Tab reaches the link; cyan `:focus-visible` ring |
| `evidence/donation-link-375x667.png` | 375×667 phone viewport; label wraps inside the panel, no overlap/overflow |
| `evidence/no-link-default-1280x720.png` | after restart without `VITE_DONATION_URL`; only the `Users on Server` pill, no link |

### Restart without the variable (hidden default)

The frontend was removed and recreated from the same compose file with the variable unset on the host; the Vite module then served an empty value, proving the restart path and the fail-closed default:

```
$ echo "host VITE_DONATION_URL=${VITE_DONATION_URL:-<unset>}"
host VITE_DONATION_URL=<unset>
$ podman compose stop frontend && podman compose rm -f frontend && podman compose up -d --no-deps frontend
STOP_EXIT=0 / RM_EXIT=0 / RECREATE_EXIT=0
$ podman inspect cubeclicker-frontend-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E "VITE_DONATION_URL|VITE_WS_URL"
VITE_WS_URL=ws://localhost:8080/ws
VITE_DONATION_URL=

$ fetch('http://127.0.0.1:5173/src/donation.ts') (transformed Vite module)
import.meta.env = {"BASE_URL": "/", "DEV": true, "MODE": "development", "PROD": false, "SSR": false, "VITE_API_URL": "", "VITE_CLOUD_DEPLOY": "false", "VITE_DONATION_URL": "", "VITE_PERF_OVERLAY": "false", "VITE_WS_URL": "ws://localhost:8080/ws"};
```

Fresh page target, guest join, 2.5 s settle (so a delayed render would be caught):

```
{
  "viewport": { "width": 1280, "height": 720 },
  "linkCount": 0,
  "panelChildCount": 1,
  "panelChildren": [
    { "tag": "BUTTON", "className": "users-badge", "text": "Users on Server2" }
  ],
  "usersCountText": "2",
  "welcomed": true,
  "pageTitle": "CubeClicker"
}
screenshot: docs/features/donation-button/evidence/no-link-default-1280x720.png
HIDDEN_RESULT_JSON_WRITTEN
HIDDEN_EXIT=0
```

### Cleanup

```
$ kill <chrome pids>                # CDP Chrome stopped; 0 processes remain
$ podman compose down -v
 ...
 Volume cubeclicker_db-data Removed
DOWN_EXIT=0
$ podman ps -a --format '{{.Names}} {{.Status}}'
(no containers)
$ podman volume ls --format '{{.Name}}' | grep cubeclicker
no cubeclicker volumes
```

## Acceptance audit

| AC | Verdict | Concrete evidence |
| --- | --- | --- |
| AC-1 — Conditional rendering | **met** | `App.test.tsx` donation cases (1 link for the valid URL; 0 for unset/empty/non-https) and `UserPanel.test.tsx` omitted/null/empty exact markup, all green in the focused run. Manual: `linkCount: 1` with `https://example.com/`, `linkCount: 0` after restarting without the variable. |
| AC-2 — Link markup contract | **met** | `UserPanel.test.tsx` exact pinned anchor and no-handler test; `App.test.tsx` exact SSR anchor test. Live DOM: `A`, `childNodeCount: 1`, exact text/href/target/rel/aria-label, `onclickAttribute: null`, `roleAttribute: null`, `typeAttribute: null`. |
| AC-3 — Strict URL resolution | **met** | `donation.test.ts` 17 exact-value cases (valid trim/path/bare-host; missing, non-string, empty, whitespace, http, javascript, data, protocol-relative, relative, scheme-only, username, password-only) all pass; `DONATION_URL_ENV_VAR` pinned. `donation.ts` coverage 100/93.33/100/100. |
| AC-4 — Placement, no new layer | **met** | `UserPanel.test.tsx` order test (`users-badge` < optional return < support-link < crew list) and `game-view.css.test.ts` no-`position`/`inset`/`z-index` guard, green. Live: panel children `[BUTTON.users-badge, A.support-link]`, computed `position: static`. |
| AC-5 — No gameplay/economy/identity coupling | **met** | `App.test.tsx` "calls no session command while rendering the link", green. Live `href` equals the resolver output `https://example.com/` with no query. Scope audit shows no backend/protocol/economy/identity file in the feature diff. |
| AC-6 — Accessibility | **met** | `UserPanel.test.tsx` `getByRole('link', { name: 'Support CubeClicker (opens in a new tab)' })` + `focus()` test; `game-view.css.test.ts` 44 px/focus-ring guards. Live Tab trace reaches the link in 4 presses; `focusVisible: true`, outline solid 2px `rgb(124, 246, 255)` offset 2px; `minHeight: "44px"`; heart is `::before` content. |
| AC-7 — Responsive fit | **met** | `game-view.css.test.ts` box-sizing/max-width/white-space/no-hide guards. Manual 375×667: link 136×50 px inside the 136 px panel, inside the viewport, no badge overlap, no horizontal overflow (wrapped label visible); 1280×720: 199.84×44 px, no overlap/overflow. |
| AC-8 — Reduced motion | **met** | `game-view.css.test.ts` absence guard for `transition`/`animation`/`transform` across `.support-link`, `:hover`, `:focus-visible`, `::before`, green; no motion rule exists to opt out. |
| AC-9 — Configuration plumbing | **met** | `podman compose config` shows `VITE_DONATION_URL: ""` by default and `https://example.com/` when set (exit 0); `src/frontend/Dockerfile` `ARG`/`ENV` before the build; `deploy.yml` single additive env line; actionlint exit 0; `npm run build` exit 0; smoke built/served the default-empty prod image (29/29); T4's fresh `--build-arg` grep proves the baked bundle. |
| AC-10 — Documentation | **met** | Re-run full-sentence grep matches README:353, deployment.md:38,48, vercel-render-neon.md:38,48; 17 `VITE_DONATION_URL` lines across the four docs; `no runtime environment variable` corrected line; `### support link` at glossary:178; `Free and ad-free` at vision:18; T5's complete positive/count/negative record in `build-log-T5.md`. |
| AC-11 — Scope containment | **met** | `git diff --name-only origin/main...HEAD` limited to the AC-11 allow-list + tests + T1–T5 build logs + T5 docs; forbidden-path grep has no matches; `docs/features/README.md` is the pre-existing orchestrator edit, absent from every feature commit. |
| AC-12 — Verification gate | **met** | lint 0, typecheck 0, `npm test` 52+84 files / 2093+2899 tests, coverage backend 97.09/92.24/99.65/97.09 and frontend 97.22/96.79/98.6/97.22 (all ≥ 80, no exclusions), build 0 with bundle budget OK, smoke 29/29 with the documented host `--no-deps` workaround (bare `npm run smoke` abort recorded with diagnosis), actionlint/vercel/render parses 0. |

No weakened assertions, snapshot-only tests or coverage exclusions were added in the feature; the focused run shows concrete-value tests for every AC.

## F6 acceptance-report line

"link hidden until the user sets `VITE_DONATION_URL` in the target environment; the provider remains user-owned."

## Proposed `docs/features/README.md` row diff (orchestrator-applied; not edited by T6)

The working-tree row currently reads `planning` (the orchestrator-owned pre-existing edit). After this verification commit the feature is built and verified; the orchestrator applies:

```diff
-| donation-button | Donation Button (optional external contributions; no ads, no pay features) | planning | 2026-11-30 |
+| donation-button | Donation Button (optional external contributions; no ads, no pay features) | building | 2026-11-30 |
```

On acceptance the same row becomes `accepted` with the acceptance date (title column unchanged). No other feature row is touched.

## Deviations / host limitations

- **Smoke:** the bare `npm run smoke` aborts on the host's `podman exec`/`crun: oom_score_adj` permission failure before any assertion (Compose's `db` health gate). The Mailpit pre-start plus the T4 `--no-deps` sequence runs the identical stack/smoke image to 29/29 PASS; no repository file was changed for this. The same limitation forces the `--no-deps` manual stack start after the documented `podman compose up` abort. Both raw outputs are above.
- **Browser:** the in-app browser tool/skill is not present in this session, so the manual pass used host Chrome 158 headless over CDP as the browser (real page, real targets, real screenshots). No in-app-browser alternative existed to invoke.
- **`example.com` reachability:** the new tab opened at the exact URL; the external page's own content load depends on the host network and is not part of the acceptance criterion. The game tab's socket/presence was verified server-side and stayed intact.
- No production, source, test, config, workflow, spec, plan, tasks, status or review file was modified by T6; only this build log and the four screenshots are added.
