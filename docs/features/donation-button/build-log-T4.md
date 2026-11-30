# Build log — T4 — Local/container/deploy configuration

Task: T4 (2026-11-30)
Files changed: `compose.yaml`, `src/frontend/Dockerfile`, `.github/workflows/deploy.yml`, `docs/features/donation-button/build-log-T4.md`

What changed & why:

- `compose.yaml`: the existing `frontend` dev service passes `VITE_DONATION_URL: "${VITE_DONATION_URL:-}"` (empty default) so `podman compose up` exposes the build-time variable to Vite.
- `src/frontend/Dockerfile`: the `build` stage accepts `ARG VITE_DONATION_URL=""` and exports `ENV VITE_DONATION_URL=${VITE_DONATION_URL}` immediately before `RUN npm run build -w @cubeclicker/frontend`, so the provider-neutral `prod` image bakes the operator's URL.
- `.github/workflows/deploy.yml`: the `Build Vercel frontend` step passes `VITE_DONATION_URL: ${{ vars.VITE_DONATION_URL }}` (one additive line; the eleven-name Brevo guard and nine-name Render sync are untouched).
- No new service, image, port, volume, healthcheck or route; `compose.smoke.yaml`, `src/frontend/vercel.json`, `render.yaml`, `src/backend/**`, package files and source code are unchanged.

Decisions:

- Provider-agnostic: no Ko-fi (or any) URL is hardcoded; every layer defaults to empty, so the resolver fails closed to "no link". The provider remains user-owned.
- `--build-arg` vs `ENV`: the Dockerfile uses the same ARG → ENV pattern as the existing `VITE_WS_URL`, so `ARG` is usable by the shell and Vite's `loadEnv` sees the value.
- Test tier exception (documented): T4 is build/deploy configuration with no application module and no behavior branch, so it has no unit-test surface. The integration/container proof is the required tier here: `podman compose config`, the `prod` image build-arg grep, the containerized smoke, and the pinned actionlint run.

## Evidence

### `podman compose config` — variable present with empty default (exit 0)

```
$ podman compose config > /tmp/opencode/donation-t4/compose-config.txt; echo "exit=$?"
exit=0
$ sed -n '/  frontend:/,/  volumes:/p' /tmp/opencode/donation-t4/compose-config.txt
  frontend:
    build:
      context: /var/home/raultorraco/Documents/Projects/CubeClicker
      dockerfile: src/frontend/Dockerfile
      target: dev
    image: cubeclicker-frontend:dev
    ports:
      - mode: ingress
        host_ip: 127.0.0.1
        target: 5173
        published: "5173"
        protocol: tcp
    environment:
      NODE_ENV: development
      VITE_DONATION_URL: ""
      VITE_PERF_OVERLAY: "false"
      VITE_WS_URL: ws://localhost:8080/ws
    ...
```

Host-value passthrough (same command with the variable exported):

```
$ VITE_DONATION_URL=https://example.com/ podman compose config | grep -n "VITE_DONATION_URL"
94:      VITE_DONATION_URL: https://example.com/
exit=0
```

### `npm run lint` (exit 0)

```
> lint
> eslint .

exit=0
```

### `npm run typecheck` (exit 0)

```
> typecheck
> npm run typecheck --workspaces --if-present

> typecheck
> tsc --noEmit

> typecheck
> tsc --noEmit

exit=0
```

### `podman run --rm -v "$PWD:/repo:z" -w /repo docker.io/rhysd/actionlint:1.7.12 .github/workflows/*.yml` (exit 0)

```
(no output)
exit=0
```

The same pinned image/tag is used by `ci.yml` § `verify-workflows`, so the workflow parses under the repository's pinned linter.

### `npm run build` (exit 0)

```
> build
> vite build && node scripts/check-bundle-budget.mjs

vite v7.3.7 building client environment for production...
✓ 118 modules transformed.
...
entry index assets/index-BiYH6XhJ.js raw=111833 gzip=33889
initial files=2 raw=333532 gzip=102845 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1027665 gzip=287456 budget=300000
...
Bundle budget OK.
exit=0
```

### `npm run coverage --workspace @cubeclicker/frontend` (exit 0)

```
> coverage
> vitest run --coverage

 Test Files  84 passed (84)
      Tests  2899 passed (2899)

 % Coverage report from v8
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.79 |    98.6 |   97.22 |
-------------------|---------|----------|---------|---------|-------------------
exit=0
```

Thresholds ≥ 80 statements/branches/functions/lines stay green; no coverage exclusion or config change was made.

### Docker `prod` build-arg proof (fresh `--no-cache` build, exit 0)

```
$ podman build --no-cache --format docker --build-arg VITE_DONATION_URL=https://example.com/ --target prod -t cubeclicker-frontend:donation-proof -f src/frontend/Dockerfile .
[2/3] STEP 10/12: ARG VITE_DONATION_URL=""
[2/3] STEP 11/12: ENV VITE_DONATION_URL=${VITE_DONATION_URL}
[2/3] STEP 12/12: RUN npm run build -w @cubeclicker/frontend
...
[3/3] COMMIT cubeclicker-frontend:donation-proof
--> 5636037fb819
Successfully tagged localhost/cubeclicker-frontend:donation-proof
build exit=0
```

```
$ podman run --rm cubeclicker-frontend:donation-proof sh -c "grep -rl 'example.com' /usr/share/nginx/html/assets/*.js"
/usr/share/nginx/html/assets/index-BMqjB0rh.js
grep exit=0
```

The build-arg value is baked into the served static bundle (at least one asset path contains it).

Default-empty `prod` image (the smoke image built with no `--build-arg`, i.e. `VITE_DONATION_URL=""`):

```
$ podman run --rm cubeclicker-frontend:prod-smoke sh -c 'grep -rl "example.com" /usr/share/nginx/html/assets/*.js; echo "grep exit=$?"'
grep exit=1
```

No asset contains the URL when the variable is left at its default — the "hidden by default" path stays green.

### Containerized smoke — Mailpit-primed recipe (N1)

The documented N1 recipe (README § What the pipelines run / `ci.yml` § `smoke-e2e`) pre-starts Mailpit because the one-shot run never starts it:

```
podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit
podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke
podman compose -f compose.yaml -f compose.smoke.yaml down -v
```

`npm run smoke` is exactly `podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke`
(root `package.json`), so the steps above are the documented recipe plus the Mailpit pre-start.

**Host-environment limitation observed during this task (not caused by T4):** on this host session,
`podman exec` into any container created by the `podman compose` provider fails with
`crun: write to /proc/self/oom_score_adj: Permission denied: OCI permission denied`. Podman runs
healthchecks through the same exec path, so the pre-existing `db` healthcheck stays `unhealthy`
(`ExitCode: 1`, empty output) even though Postgres logs `database system is ready to accept
connections`. The exact documented `run --rm smoke` therefore aborted before the test started:

```
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit   # exit 0
$ podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod   # exit 0
$ npm run smoke
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose -f compose.yaml -f compose.smoke.yaml run --rm smoke: exit status 1
exit=1
```

Diagnostic reproduction on the freshly created `db` container (no file changes involved):

```
$ podman exec cubeclicker-db-1 true
Error: crun: write to `/proc/self/oom_score_adj`: Permission denied: OCI permission denied
exec exit=126
$ podman inspect cubeclicker-db-1 --format '{{.State.Health.Status}}'
starting
```

This affects every compose-created container in this session, not only `db`, and predates the task
(T4 adds no service, healthcheck or `db` change; the same stack's healthchecks were green in earlier
feature logs). `compose.smoke.yaml`'s `smoke.depends_on` uses `condition: service_started`, so the
gate that fails is Compose's own `db` health gate, not a smoke assertion.

To keep the container proof reproducible on this host without touching repository files, the same
stack and the same smoke image were started/run with `--no-deps` (which skips the health gate; the
smoke still waits for every endpoint it needs):

```
podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps db mailpit
podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps backend frontend frontend-prod
podman compose -f compose.yaml -f compose.smoke.yaml run --rm --no-deps smoke
podman compose -f compose.yaml -f compose.smoke.yaml down -v
```

Result (default-empty `VITE_DONATION_URL`, so this is the hidden-link path):

```
 Container cubeclicker-db-1 Started
 Container cubeclicker-mailpit-1 Started
 Image cubeclicker-frontend:prod-smoke Built
 Container cubeclicker-backend-1 Started
 Container cubeclicker-frontend-1 Started
 Container cubeclicker-frontend-prod-1 Started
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
PASS prod /assets/index-BeGUgxo1.js is served gzip with immutable caching — content-encoding gzip; 111963 B decompressed
PASS prod /assets/three-Ddozhxko.js is served gzip with immutable caching — content-encoding gzip; 610563 B decompressed
PASS prod http://frontend-prod:8080/assets/missing.js returns 404 and never the app shell — status 404 without a long-cache header
PASS prod http://frontend-prod:8080/missing/route serves the gzip SPA shell with no-cache — status 200; cache-control no-cache
SMOKE PASS (29/29 checks)
smoke exit=0
```

Cleanup: `podman compose -f compose.yaml -f compose.smoke.yaml down -v` → exit 0 (containers and the `cubeclicker_db-data` volume removed).

CI's `smoke-e2e` runs under Docker on GitHub runners, where the healthcheck exec path is unaffected; the N1 recipe recorded above is what CI and the README pin.

## Scope audit

```
$ git diff --name-only
.github/workflows/deploy.yml
compose.yaml
docs/features/README.md
src/frontend/Dockerfile
```

- The two changed config files plus the workflow are exactly T4's `files_owned`; this build log is added.
- `docs/features/README.md` is a pre-existing orchestrator-owned modification (present before this task; not touched here and not committed by T4).
- No `src/backend/**`, `package.json`, `package-lock.json`, `src/frontend/vite.config.ts`, `src/frontend/nginx.conf`, `src/frontend/vercel.json`, `render.yaml` or `compose.smoke.yaml` change.
- `git diff -- .github/workflows/deploy.yml` is a single added environment line inside the `Build Vercel frontend` env block; the Brevo guard and Render sync are untouched.

## Acceptance audit

- **AC-9 — Configuration plumbing: met.**
  - `compose.yaml` passes `VITE_DONATION_URL: "${VITE_DONATION_URL:-}"` to the `frontend` service (config output above).
  - `src/frontend/Dockerfile` `build` stage declares `ARG VITE_DONATION_URL=""` + `ENV VITE_DONATION_URL=${VITE_DONATION_URL}` immediately before `RUN npm run build`; the fresh `--no-cache` `prod` build shows both steps and the grep proves the URL is baked in.
  - `.github/workflows/deploy.yml` `Build Vercel frontend` passes `VITE_DONATION_URL: ${{ vars.VITE_DONATION_URL }}`; actionlint 1.7.12 exits 0.
  - No new service, image, port, volume, healthcheck or route.
- **AC-11 — Scope containment (T4 portion): met.** The diff is limited to the three owned config files (plus this build log); no backend/package/vite/nginx/vercel/render/compose.smoke changes.
- **N1 (proof reproducibility): met.** The Mailpit pre-start is recorded and the smoke is green; the host `crun`/`oom_score_adj` workaround is documented above and no repository file was altered for it.

Deviations from spec: none in the deliverable. The smoke run needed the host-specific `--no-deps` sequence because this session's `podman exec` (healthcheck path) fails before any feature assertion; the same stack, smoke image and assertions pass 29/29. T6 should rerun the documented recipe; if the host still blocks it, the recorded `--no-deps` sequence reproduces this proof.

F6 acceptance-report line (provider remains user-owned): "link hidden until the user sets `VITE_DONATION_URL` in the target environment; the provider remains user-owned."
