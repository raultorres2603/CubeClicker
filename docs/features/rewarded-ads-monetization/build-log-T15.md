# Build log — T15 — Verify and integrate

Task: T15 (2026-11-30)
Spec: revision 3 (AC-1…AC-34), plan revision 3, tasks revision 3. T15 is the final
full gate + feature commit; it changes no production behavior.
Files changed by T15: `docs/features/rewarded-ads-monetization/build-log-T15.md` (this
evidence file) only — the feature commit stages the T1–T14 working-tree work.

Sketch (≤5 lines):
1. Reconcile T1–T14 build logs against `tasks.md`; every task is `[x]` and its own
   verify evidence is green, with no open defect.
2. Run the full gate: lint, typecheck, all-workspace tests, coverage (both
   workspaces), dark build with bundle budget, and the containerized smoke.
3. Record the three negative/positive `ads.txt` checker cases, the five-line
   `compose.yaml` diff, the unchanged container files, and the docs grep matrix.
4. Record the manual owner prerequisites (feature stays dark) and the AC-1…AC-34
   audit, then commit the feature with
   `feat(rewarded-ads): add daily rewarded ad reward and donation link` (no push).

## Evidence reconciliation (T1–T14)

Every task is marked `[x]` in `tasks.md`; the raw evidence below is taken from the
task build logs, which were all re-read in this session:

| Task | Scope | Recorded evidence | T15 status |
| --- | --- | --- | --- |
| T1 | backend constants + `AD_REWARD_ENABLED` | 29 targeted tests; coverage green; 25/1/1/86,400,000/64/5 pinned | reconciled |
| T2 | protocol both mirrors | 606 backend + 727 frontend tests; parity matrix; ISO rejection | reconciled |
| T3 | migration 008 + schema contract | 61 targeted tests incl. live PostgreSQL; coverage green | reconciled |
| T4 | repository claim/replay | 146 tests (in-memory, mocked PG, live PG); exact boundary/concurrency | reconciled |
| T5 | metrics catalog/labels | 98 targeted tests; 31-metric pin; invalid exclusion | reconciled |
| T6 | hub claim/placement/fan-out | 281 targeted tests; coverage 97.07/92.49/99.66/97.07 | reconciled |
| T7 | frontend ads config/provider/consent | 118 tests; coverage 97.34/96.82/98.69/97.34; dark build | reconciled |
| T8 | pending claim + counters | 45 tests; new modules 100%; coverage green | reconciled |
| T9 | free-lootbox UI/links/styles | 291 tests; coverage 97.39/96.72/98.6/97.39; build 104,697/154,647/289,309 | reconciled |
| T10 | session claim lifecycle | 267 targeted tests; coverage 97.34/96.96/98.77/97.34 | reconciled |
| T11 | App/HUD/PerfOverlay wiring | 107 tests; coverage 97.41/96.75/98.61/97.41; panel chunk lazy | reconciled |
| T12 | static assets/legal pages/`ads.txt` gate/compose | 23 tests; dark + negative builds; 5-line compose diff | reconciled |
| T13 | container/deployed smoke checks | local smoke 36/36; deployed script 15/15 | reconciled |
| T14 | documentation + glossary | 16-term grep matrix; links resolve; smoke 36/36; index row proposed | reconciled |

No task reported an unresolved blocker; the only foreign notes are transient
concurrent-edit failures during the parallel build phase (T1/T2/T4/T5 logs), all
superseded by the final green runs and by this T15 full gate.

## Full gate (raw)

Environment: repository root
`/var/home/raultorraco/Documents/Projects/CubeClicker`, Node.js 24 LTS, npm
workspaces, branch `main`, dark defaults (`VITE_ADS_ENABLED`/`AD_REWARD_ENABLED`
unset for the gate).

### 1. `npm run lint` → exit 0

```
> lint
> eslint .

LINT_EXIT:0
```

### 2. `npm run typecheck` → exit 0 (both workspaces)

```
> typecheck
> npm run typecheck --workspaces --if-present


> typecheck
> tsc --noEmit


> typecheck
> tsc --noEmit

TYPECHECK_EXIT:0
```

### 3. `npm test` → exit 0 (both workspaces)

```
> test
> npm run test --workspaces --if-present

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend
 Test Files  54 passed (54)
      Tests  2233 passed (2233)

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
 Test Files  99 passed (99)
      Tests  3260 passed (3260)

TEST_EXIT:0
```

No skipped/failed files. (The PostgreSQL suites ran against a live
`postgres:16-alpine` container because `podman info` is available.)

### 4. `npm run coverage` → exit 0, both workspaces ≥ 80 on all four metrics

```
> coverage
> npm run coverage --workspaces --if-present

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend
      Coverage enabled with v8
 Test Files  54 passed (54)
      Tests  2233 passed (2233)
 All files          |   97.07 |    92.49 |   99.66 |   97.07 |

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
      Coverage enabled with v8
 Test Files  99 passed (99)
      Tests  3260 passed (3260)
 All files          |   97.41 |    96.75 |   98.61 |   97.41 |

COVERAGE_EXIT:0
```

| Workspace | Statements | Branches | Functions | Lines | Threshold |
| --- | ---: | ---: | ---: | ---: | --- |
| `@cubeclicker/backend` | 97.07 | 92.49 | 99.66 | 97.07 | ≥ 80 each |
| `@cubeclicker/frontend` | 97.41 | 96.75 | 98.61 | 97.41 | ≥ 80 each |

No new feature exclusion: `git diff -- src/backend/vitest.config.ts
src/frontend/vitest.config.ts` is empty; the configs still exclude only the test
patterns plus the documented composition roots `src/backend/src/server.ts` and
`src/frontend/src/main.tsx`, with `all: true` all-files semantics and 80/80/80/80
thresholds.

### 5. `npm run build` → exit 0, dark default, bundle budget OK

```
> build
> npm run build --workspaces --if-present

> build
> tsc

> build
> vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs

vite v7.3.7 building client environment for production...
transforming...
✓ 128 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                        0.49 kB │ gzip:   0.30 kB
dist/.vite/manifest.json                               1.67 kB │ gzip:   0.42 kB
dist/assets/index-B2ixAf8L.css                        50.85 kB │ gzip:   8.99 kB
dist/assets/cursor-ship-Cm4YrbCy.js                    8.41 kB │ gzip:   2.74 kB
dist/assets/FreeLootboxPanel-C3khJMvP.js               9.83 kB │ gzip:   3.65 kB
dist/assets/SpaceshipCustomizationPanel-BoKFuxGA.js   17.90 kB │ gzip:   6.39 kB
dist/assets/browser-env-BXKbWGLY.js                   57.26 kB │ gzip:  20.84 kB
dist/assets/index-BUEApE-x.js                        126.57 kB │ gzip:  38.34 kB
dist/assets/react-BYqCGoBQ.js                        221.70 kB │ gzip:  68.96 kB
dist/assets/three-Ddozhxko.js                        610.56 kB │ gzip: 154.65 kB
✓ built in 1.66s
entry index assets/index-BUEApE-x.js raw=126570 gzip=38335
initial files=2 raw=348269 gzip=107291 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=7 raw=1052233 gzip=295550 budget=300000
chunk FreeLootboxPanel assets/FreeLootboxPanel-C3khJMvP.js raw=9831 gzip=3646 initial=false
chunk SpaceshipCustomizationPanel assets/SpaceshipCustomizationPanel-BoKFuxGA.js raw=17903 gzip=6386 initial=false
chunk browser-env assets/browser-env-BXKbWGLY.js raw=57261 gzip=20844 initial=false
chunk cursor-ship assets/cursor-ship-Cm4YrbCy.js raw=8406 gzip=2736 initial=false
chunk index assets/index-BUEApE-x.js raw=126570 gzip=38335 initial=true
chunk react assets/react-BYqCGoBQ.js raw=221699 gzip=68956 initial=true
chunk three assets/three-Ddozhxko.js raw=610563 gzip=154647 initial=false

Bundle budget OK.
ads.txt: ads disabled; placeholder accepted.

BUILD_EXIT:0
```

Bundle numbers (gzip bytes):

| Measure | Measured | Budget | Headroom |
| --- | ---: | ---: | ---: |
| Initial closure | 107,291 | 150,000 | 42,709 |
| Three vendor chunk | 154,647 | 165,000 | 10,353 |
| Total (all JS chunks) | 295,550 | 300,000 | 4,450 |
| `FreeLootboxPanel` lazy chunk | 3,646 | (inside total) | `initial=false` |

The panel is absent from the initial closure (initial files are `index` and
`react` only); the build is the dark default (`ads.txt: ads disabled; placeholder
accepted.`), and no budget file/ceiling was changed.

### 6. `npm run smoke` → exit 0, `SMOKE PASS (36/36 checks)`

Host note (environment, not a repository change): this interactive session runs
with `oom_score_adj=200`; compose-created containers otherwise default to `0`, and
`crun` cannot lower them, so every healthcheck/exec fails (documented in T13 § 5
and T14 § 4). The T13 temporary workaround was reused verbatim, entirely outside
the repository:

1. `/tmp/opencode/t13-oom-override.yaml` pins `oom_score_adj: 200` for the
   existing services (no service/port/env/image change).
2. `/tmp/opencode/bin/podman` injects that file into `podman compose` only, so
   the literal `npm run smoke` script still runs.
3. The host's API service was already at `oom_score_adj=200`; no separate service
   was needed (the T13 temporary `CONTAINERS_CONF` service is not running).

Command actually executed: `PATH=/tmp/opencode/bin:$PATH npm run smoke`
(the wrapper only prepends the override to the script's `podman compose ... run`).

```
> smoke
> podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke

 Container cubeclicker-mailpit-1 Creating
 Container cubeclicker-frontend-1 Creating
 Container cubeclicker-db-1 Creating
 Container cubeclicker-frontend-prod-1 Creating
 Container cubeclicker-mailpit-1 Created
 Container cubeclicker-frontend-1 Created
 Container cubeclicker-frontend-prod-1 Created
 Container cubeclicker-db-1 Created
 Container cubeclicker-backend-1 Creating
 Container cubeclicker-backend-1 Created
 Container cubeclicker-db-1 Starting
 Container cubeclicker-frontend-1 Starting
 Container cubeclicker-mailpit-1 Starting
 Container cubeclicker-frontend-prod-1 Starting
 Container cubeclicker-db-1 Started
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-frontend-1 Started
 Container cubeclicker-mailpit-1 Started
 Container cubeclicker-frontend-prod-1 Started
 Container cubeclicker-db-1 Healthy
 Container cubeclicker-backend-1 Starting
 Container cubeclicker-backend-1 Started
 Container cubeclicker-smoke-run-4e105b4c6e7d Creating
 Container cubeclicker-smoke-run-4e105b4c6e7d Created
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
PASS multiplayer leave: closing B's socket yields memberLeft(left) on A after the 1s grace window — memberLeft(left) received after 1001ms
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

No real ad script/request (AC-28): the smoke performs plain HTTP GETs and string
assertions only; it executes no page JS and makes no request to an ad network.
`grep -inE "adsbygoogle|googlesyndication|doubleclick|adservice|pagead"` over the
full smoke log → `NONE`. The dark `dist/index.html` contains exactly one module
script (`/assets/index-BUEApE-x.js`); the AdSense URL exists only as an unexecuted
string inside the dark bundle's owner-opt-in adapter (the T7/T11 tests construct
the adapter only for `VITE_AD_PROVIDER=adsense` with an injected loader; the
panel/App tests use `FakeAdProvider`).

Restoration after the run (host only): `podman compose ... down --remove-orphans`
removed all smoke containers, `systemctl --user is-active podman.socket` → active,
`podman info` works. The repository's `compose.yaml`/`compose.smoke.yaml`,
Dockerfiles, `server.ts` and `render.yaml` were not touched by the run.

### 7. `ads.txt` checker — three recorded builds

**(a) Enabled + placeholder → exit 1, pinned stderr.**

```
$ VITE_ADS_ENABLED=true VITE_ADSENSE_CLIENT=ca-pub-1234567890123456 npm run build -w @cubeclicker/frontend

Bundle budget OK.
ads.txt: missing matching seller line for ca-pub-1234567890123456
npm error Lifecycle script `build` failed with error:
npm error code 1
...
ENABLED_BUILD_EXIT:1
```

**(b) Disabled + malformed client → exit 1, naming `VITE_ADSENSE_CLIENT`.**

```
$ VITE_ADS_ENABLED=false VITE_ADSENSE_CLIENT=bad npm run build -w @cubeclicker/frontend

Bundle budget OK.
ads.txt: VITE_ADSENSE_CLIENT must match ^ca-pub-\d{16}$; received "bad"
npm error Lifecycle script `build` failed with error:
npm error code 1
...
INVALID_CLIENT_BUILD_EXIT:1
```

**(c) Dark build restored → exit 0.**

```
$ npm run build -w @cubeclicker/frontend

initial files=2 raw=348269 gzip=107291 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=7 raw=1052233 gzip=295550 budget=300000
chunk FreeLootboxPanel assets/FreeLootboxPanel-C3khJMvP.js raw=9831 gzip=3646 initial=false
Bundle budget OK.
ads.txt: ads disabled; placeholder accepted.

DARK_BUILD_EXIT:0
```

### 8. Container diff and unchanged files

`git diff --stat -- compose.yaml` → only five added environment lines:

```
 compose.yaml | 5 +++++
 1 file changed, 5 insertions(+)
```

```
diff --git a/compose.yaml b/compose.yaml
@@ -51,6 +51,7 @@ services:
       LOG_LEVEL: "${LOG_LEVEL:-debug}"
       METRICS_ENABLED: "${METRICS_ENABLED:-true}"
       MAX_USERS_PER_SERVER: "${MAX_USERS_PER_SERVER:-10}"
+      AD_REWARD_ENABLED: "${AD_REWARD_ENABLED:-false}"
       DATABASE_URL: "${DATABASE_URL:-postgres://cubeclicker:cubeclicker@db:5432/cubeclicker}"
@@ -85,6 +86,10 @@ services:
       NODE_ENV: development
       VITE_WS_URL: "${VITE_WS_URL:-ws://localhost:8080/ws}"
       VITE_PERF_OVERLAY: "${VITE_PERF_OVERLAY:-false}"
+      VITE_ADS_ENABLED: "${VITE_ADS_ENABLED:-false}"
+      VITE_ADSENSE_CLIENT: "${VITE_ADSENSE_CLIENT:-}"
+      VITE_AD_PROVIDER: "${VITE_AD_PROVIDER:-fake}"
+      VITE_SUPPORT_URL: "${VITE_SUPPORT_URL:-}"
     volumes:
```

`git status --porcelain -- compose.smoke.yaml src/backend/Dockerfile
src/frontend/Dockerfile src/backend/src/server.ts render.yaml` → empty (unchanged).
No new service, port, volume, image, healthcheck, WebSocket endpoint or secret.
`package-lock.json` is unchanged; no dependency was added.

### 9. Docs grep and index proposal

Command (the eight T14 docs; files = number of docs containing the literal,
matches = total occurrences):

```bash
DOCS="README.md docs/architecture/realtime.md docs/architecture/observability.md \
docs/architecture/frontend-rendering.md docs/architecture/vercel-render-neon.md \
docs/architecture/deployment.md docs/architecture/containerization.md docs/product/glossary.md"
for term in VITE_ADS_ENABLED VITE_ADSENSE_CLIENT VITE_AD_PROVIDER VITE_SUPPORT_URL \
AD_REWARD_ENABLED ads.txt /help.html __tcfapi adRewardClaimed claimAdReward \
cubeclicker_ad_claims_total 'free lootbox' 'ad reward' 'ad cooldown' 'ad claim' 'donation link'; do
  printf '%-32s files=%s matches=%s\n' "$term" "$(grep -lF -- "$term" $DOCS | wc -l)" "$(grep -oF -- "$term" $DOCS | wc -l)"
done
```

Raw output — all 16 terms present:

```
VITE_ADS_ENABLED                 files=4 matches=10
VITE_ADSENSE_CLIENT              files=4 matches=9
VITE_AD_PROVIDER                 files=4 matches=9
VITE_SUPPORT_URL                 files=6 matches=8
AD_REWARD_ENABLED                files=6 matches=15
ads.txt                          files=5 matches=26
/help.html                       files=5 matches=6
__tcfapi                         files=3 matches=6
adRewardClaimed                  files=3 matches=10
claimAdReward                    files=5 matches=9
cubeclicker_ad_claims_total      files=2 matches=3
free lootbox                     files=4 matches=13
ad reward                        files=2 matches=5
ad cooldown                      files=1 matches=3
ad claim                         files=3 matches=5
donation link                    files=4 matches=5
```

`AD_REWARD_ENABLED` empty/missing rule is documented in `README.md`:
line 99 (config table — “exactly `true`/`false`/`1`/`0`; missing/undefined and the
empty string read `false`; any other non-empty value fails startup naming
`AD_REWARD_ENABLED`”) and line 120 (narrative + Blueprint-recreation consequence).
The `docs/features/README.md` row remains a proposal in `build-log-T14.md`
(§ Proposed `docs/features/README.md` row, exact diff; state `building`); the
index is unmodified (`git status --porcelain -- docs/features/README.md` empty and
`grep rewarded-ads docs/features/README.md` finds nothing), as required: the
orchestrator applies the row at acceptance.

### 10. Manual owner evidence (NOT performed; feature remains dark)

These are owner/external prerequisites and are recorded, not assumed:

- **AdSense account + H5 Games Ads approval** (Q-5) and the publisher ID
  `ca-pub-…` matching the approved account.
- **Custom domain** attached/verified for the frontend host (the real `ads.txt`
  is served at `https://<domain>/ads.txt`).
- **Real `ads.txt` seller line** replacing the comment placeholder:
  `google.com, pub-<16 digits>, DIRECT, f08c47fec0942fa0` (the build gate then
  passes with `VITE_ADS_ENABLED=true`).
- **Google-certified CMP** selected/configured for EEA/UK/CH and its
  `__tcfapi` behavior verified (consent accepted/denied/change; personalized
  purposes 1–4 or the CMP-decided non-personalized path).
- **Legal review** of `privacy.html`, `cookies.html`, `terms.html`, `about.html`,
  `how-to-play.html`, `help.html` and the general-audience/COPPA/GDPR-K posture
  (Q-6); the shipped copy is a product draft.
- **Owner-configured enablement**: `VITE_ADS_ENABLED=true`,
  `VITE_ADSENSE_CLIENT=<approved id>`, `VITE_AD_PROVIDER=adsense` and a valid
  HTTPS `VITE_SUPPORT_URL` on the frontend project; `AD_REWARD_ENABLED=true` in
  the Render dashboard (runtime; absent/empty stays false).
- **Real-ad manual verification**: an actual fill/view on desktop and mobile,
  the server grant (`+1` lootbox, `+1` key, `+25` coins), the 24 h cooldown, the
  dismissal/no-fill/error paths (no cooldown consumed), the consent-denied copy,
  the pending-claim retry/`Get help` route, and a policy-copy review.
- **Donation URL** owner-supplied (Q-2); the link is hidden until a valid
  absolute HTTPS URL is set.
- **Q-1**: `AD_REWARD_COINS = 25` is the checkpoint-approved value; do not change
  without owner approval.
- **Q-4**: the measured total headroom is **4,450 B** (295,550 / 300,000) and the
  three-vendor headroom **10,353 B**; the budget was not raised. The budget is
  user-owned — the orchestrator must confirm this measured headroom is accepted
  before claiming full acceptance.

## Acceptance audit (AC-1…AC-34)

All criteria are met by the reconciled task evidence plus this gate. Emphasis:
AC-27/AC-28/AC-29 carry the T15 measurements.

- **AC-1 — dark default, config-only enablement** → met: `game/config.test.ts`,
  `ads/config.test.ts`, `ads/provider-selection.test.ts`, README config table;
  the dark build above uses the shipped defaults; missing/empty
  `AD_REWARD_ENABLED` → false and invalid → startup error pinned by T1.
- **AC-2 — ads off means no ad UX/traffic** → met: `App.test.tsx` dark default
  (no toggle/panel/script/consent/init/adBreak/claim), `provider.test.ts`,
  `Hud.test.tsx`; T15 dark build/dark smoke.
- **AC-3 — server flag gates the feature** → met: `hub.test.ts`, `app.test.ts`,
  `protocol.test.ts` (placement omission, `ad_unavailable`, no DB write).
- **AC-4 — dedicated entry + lazy panel** → met: `FreeLootboxToggle.test.tsx`,
  `DeferredFreeLootboxPanel.test.tsx`, `App.test.tsx`; T15 build shows the panel
  chunk `initial=false` and a 2-file initial closure.
- **AC-5 — exact reward and full disclosure** → met: `parts-v3.test.ts`
  (75/25, 0.1119%/0.0373%, 1,340/670/670/11), `FreeLootboxPanel.test.tsx`
  (50-row × 27-page list, 1,340 unique ids, 11 standard parts never looted).
- **AC-6 — cooldown/countdown** → met: `FreeLootboxPanel.test.tsx` fake-timer
  `24:00:00`/`23:59:59`, disabled `Watch ad`, no ad request.
- **AC-7 — opening loads no ad** → met: panel mount performs no consent/init/
  script/`adBreak`; `provider.test.ts`.
- **AC-8 — guests gated before any ad** → met: panel guest copy + `Sign in`;
  `App.test.tsx` calls `AuthGate.backToLogin`, keeps the panel open, no
  `Watch ad`, no claim.
- **AC-9 — provider contract/status union/callback matrix** → met:
  `provider.test.ts`, `callback-matrix.test.ts`, `fake-provider.test.ts`
  (exact order; only `onViewed` claims; every terminal once).
- **AC-10 — lazy owner-opt-in AdSense adapter** → met: `adsense.test.ts`
  (one script only from `init`, exact URL, dev-only test attribute, one
  `adConfig`, exact `adBreak` shape, `showAdFn` only from confirmation,
  injected loader → no network); no dependency.
- **AC-11 — consent before script/request** → met: `consent.test.ts` (TCF
  `__tcfapi` absent/denied/accepted/`gdprApplies:false`/change/timeout),
  `FreeLootboxPanel.test.tsx`, `adsense.test.ts`.
- **AC-12 — interruption and rewarded outcomes** → met: `session.test.ts`
  (`setAdInterruption` freezes advance/input/sends while the claim send is
  allowed), `FreeLootboxPanel.test.tsx` (prompt/confirm/viewed/dismissed/no-fill/
  error/script copies), `adsense.test.ts`, `App.test.tsx`.
- **AC-13 — only the matching tab shows success** → met: `session.test.ts`
  (matching `claimId` success once, other-tab silent merge), panel success from
  `adClaim.status`, `Hud.test.tsx` authoritative economy.
- **AC-14 — protocol messages/codecs/bounds** → met: backend + frontend
  `protocol.test.ts` (1–64 claim id, reward bounds, canonical ISO round-trip,
  non-ISO rejection, `ad_cooldown`/`ad_unavailable`, mirrored fixtures).
- **AC-15 — placement state/reconnect** → met: `hub.test.ts` (account placement,
  null timestamps, persisted state after claim, reconnect), `session.test.ts`
  (adoption incl. `worldEntered`), protocol mirrors.
- **AC-16 — one atomic grant + direct/other-tab fan-out** → met:
  `economy-repository.test.ts` (one conditional upsert, revision bump, no
  partial write), `hub.test.ts` (exact +1/+1/+25, one direct + other-tab frame,
  repository failure → `ad_unavailable`), `app.test.ts`.
- **AC-17 — precedence and side-effect-free errors** → met: `hub.test.ts`
  precedence matrix (codec → join → auth → flag → rate → replay → cooldown →
  grant) and unchanged state on every rejection.
- **AC-18 — latest-only replay** → met: repository in-memory/mocked-PG/live-PG
  tests (same-id replay, after-later-claim, after-cooldown, restart,
  concurrent different ids = one grant) and hub replay direct-only.
- **AC-19 — multi-tab/reconnect/authoritative state** → met: `hub.test.ts`
  fan-out/reconnect, `session.test.ts` monotonic `lastClaimedAt` merge and
  pending replay, `server-state.test.ts` absolute economy adoption with no
  client revision guard.
- **AC-20 — rolling 24 h** → met: repository pinned at `86_399_999` →
  `ad_cooldown` and `86_400_000` → success; rejected attempts write nothing.
- **AC-21 — 5/s per-account claim rate limit** → met: `hub.test.ts` sixth
  frame `rate_limited`, no grant/cooldown change, per-account and trailing
  second; the window reopens.
- **AC-22 — donation destination** → met: `config.test.ts` URL validation,
  `SupportLink.test.tsx` one anchor with `target`/`rel` and no unsafe schemes,
  `Hud.test.tsx`, `FreeLootboxPanel.test.tsx`, `App.test.tsx` (visible dark).
- **AC-23 — `ads.txt` served + build-gated** → met: `check-ads-txt.test.ts`
  (subprocess, `ADS_TXT_PATH`, pinned stderr/exit), `vercel-config.test.ts`,
  T15's three builds above, T13/T15 smoke (`200`, `text/plain`, 580 B, not the
  shell).
- **AC-24 — legal/info pages** → met: `legal-pages.test.ts` (headings, links,
  help guidance, no scripts/PII), T15 smoke fetches all six pages with the
  pinned `<h1>`.
- **AC-25 — backend metric/labels** → met: `metrics.test.ts` (31-metric pin,
  eight `result` values, received/encoded/frames allow-lists, `claimId` label
  rejected, invalid exclusion) and `hub.test.ts` increment branches.
- **AC-26 — frontend counters/PerfOverlay** → met: `ads/metrics.test.ts`
  (pure counters, all break statuses), `PerfOverlay.test.tsx` (sixth `Ads` row
  only with counters/flag), `App.test.tsx`.
- **AC-27 — bundle budget** → met: T15 build records initial **107,291** /
  150,000, three **154,647** / 165,000, total **295,550** / 300,000 B gzip;
  `FreeLootboxPanel` is a **3,646 B** lazy chunk (`initial=false`), absent from
  the 2-file initial closure; the ceilings were unchanged.
- **AC-28 — coverage/fake-provider/manual real ads** → met: both workspaces
  ≥80 on all four metrics (97.07/92.49/99.66/97.07 and
  97.41/96.75/98.61/97.41), no new exclusion (config diff empty; only
  `server.ts`/`main.tsx`), tests use `FakeAdProvider`/injected loaders, the
  smoke log has no ad-network reference, and the manual owner items are listed
  above as not performed.
- **AC-29 — no new container/service; compose only five env names** → met:
  `git diff --stat compose.yaml` = 5 insertions; the five lines are
  `AD_REWARD_ENABLED=false`, `VITE_ADS_ENABLED=false`, `VITE_ADSENSE_CLIENT=`,
  `VITE_AD_PROVIDER=fake`, `VITE_SUPPORT_URL=`; `compose.smoke.yaml`, both
  Dockerfiles, `server.ts` and `render.yaml` are unchanged; no new
  service/port/image/secret; `podman compose up`/`npm run smoke` remain the
  local path.
- **AC-30 — accessibility/policy copy** → met: `FreeLootboxToggle.test.tsx`
  (native/Enter/Space/`aria-expanded`), `FreeLootboxPanel.test.tsx`
  (non-modal section, Escape/focus return, `role="timer"`/`aria-live="off"`,
  reduced motion, exact reward/no-reward/`Ad` copy), CSS tests.
- **AC-31 — docs/glossary** → met: T14's eight-doc updates and this T15 grep
  matrix (all 16 terms present); `docs/features/README.md` row proposed in
  `build-log-T14.md` and not edited.
- **AC-32 — pending claim persists/survives** → met: `pending-claim.test.ts`
  (synchronous write, reload, account scoping, storage fallback),
  `session.test.ts` (`['persist','send']`, reload/reconnect replay),
  `App.test.tsx`.
- **AC-33 — bounded retry/definitive/expiry** → met: `pending-claim.test.ts`
  (1/2/4/8/16/30 s, 23 h boundary, definitive vs retryable),
  `session.test.ts` (same-id retries, `online` replay, expiry/`Get help`),
  `economy-repository.test.ts`/`hub.test.ts` (server replay after commit).
- **AC-34 — flag mismatch fail-closed** → met: `App.test.tsx` (no account
  entry without `adReward`, open panel `Ad rewards are unavailable right now`,
  guest gate retained) and `FreeLootboxPanel.test.tsx` (no `Watch ad`).

No acceptance criterion is unmet. The only pending items are the external
owner actions above; the feature remains dark until they complete.

## Deviations from spec

None. T15 made no production change: the only file it authors is this build log,
and the full gate above is green on the reconciled T1–T14 working tree. One
trivial integration observation, not a defect: the T13 `oom_score_adj=200` host
workaround was required again for the smoke and was applied entirely outside the
repository, then the host was restored.

## Commit proof

`git status --short` immediately before staging (only feature files; the feature
directory, `README.md`, the seven architecture docs, the glossary, the backend
ads/protocol/migration/schema/repository/metrics/hub/app files, the frontend
ads/session/parts-v3/protocol/UI/App/HUD/PerfOverlay/CSS files, `public/*`,
scripts/build tests, `vercel.json`, `package.json`, `compose.yaml` and
`tests/e2e/*`):

```
 M README.md
 M compose.yaml
 M docs/architecture/containerization.md
 M docs/architecture/deployment.md
 M docs/architecture/frontend-rendering.md
 M docs/architecture/observability.md
 M docs/architecture/realtime.md
 M docs/architecture/vercel-render-neon.md
 M docs/product/glossary.md
 M src/backend/src/app.test.ts
 M src/backend/src/auth/economy-repository.test.ts
 M src/backend/src/auth/economy-repository.ts
 M src/backend/src/db/migrate-cli.test.ts
 M src/backend/src/db/migrate-runner.test.ts
 M src/backend/src/db/migration-007.test.ts
 M src/backend/src/db/schema-bootstrap-postgres.test.ts
 M src/backend/src/db/schema-contract-postgres.test.ts
 M src/backend/src/db/schema-contract.test.ts
 M src/backend/src/db/schema-contract.ts
 M src/backend/src/db/schema.sql
 M src/backend/src/game/config.test.ts
 M src/backend/src/game/config.ts
 M src/backend/src/game/hub.test.ts
 M src/backend/src/game/hub.ts
 M src/backend/src/game/protocol.test.ts
 M src/backend/src/game/protocol.ts
 M src/backend/src/observability/metrics.test.ts
 M src/backend/src/observability/metrics.ts
 M src/frontend/package.json
 M src/frontend/src/App.test.tsx
 M src/frontend/src/App.tsx
 M src/frontend/src/game/parts-v3.test.ts
 M src/frontend/src/game/parts-v3.ts
 M src/frontend/src/game/session.test.ts
 M src/frontend/src/game/session.ts
 M src/frontend/src/multiplayer/protocol.test.ts
 M src/frontend/src/multiplayer/protocol.ts
 M src/frontend/src/multiplayer/server-state.test.ts
 M src/frontend/src/ui/Hud.test.tsx
 M src/frontend/src/ui/Hud.tsx
 M src/frontend/src/ui/PerfOverlay.test.tsx
 M src/frontend/src/ui/PerfOverlay.tsx
 M src/frontend/src/ui/app.css
 M src/frontend/src/ui/app.css.test.ts
 M src/frontend/src/ui/game-view.css
 M src/frontend/src/ui/game-view.css.test.ts
 M src/frontend/vercel.json
 M tests/e2e/deployed-smoke.mjs
 M tests/e2e/smoke.mjs
?? docs/features/rewarded-ads-monetization/
?? src/backend/src/db/migration-008.test.ts
?? src/backend/src/db/migrations/008_rewarded_ads.sql
?? src/backend/src/game/ads.test.ts
?? src/backend/src/game/ads.ts
?? src/frontend/public/about.html
?? src/frontend/public/ads.txt
?? src/frontend/public/cookies.html
?? src/frontend/public/help.html
?? src/frontend/public/how-to-play.html
?? src/frontend/public/privacy.html
?? src/frontend/public/terms.html
?? src/frontend/scripts/check-ads-txt.mjs
?? src/frontend/src/ads/
?? src/frontend/src/build/check-ads-txt.test.ts
?? src/frontend/src/build/vercel-config.test.ts
?? src/frontend/src/docs/legal-pages.test.ts
?? src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx
?? src/frontend/src/ui/DeferredFreeLootboxPanel.tsx
?? src/frontend/src/ui/FreeLootboxPanel.test.tsx
?? src/frontend/src/ui/FreeLootboxPanel.tsx
?? src/frontend/src/ui/FreeLootboxToggle.test.tsx
?? src/frontend/src/ui/FreeLootboxToggle.tsx
?? src/frontend/src/ui/SupportLink.test.tsx
?? src/frontend/src/ui/SupportLink.tsx
```

No unrelated path is present (no `.env*`, no lockfile change, no coverage
artifact, no workflow, no `render.yaml`, no Dockerfile, no `compose.smoke.yaml`,
no `src/backend/src/server.ts`, no `docs/features/README.md`). `git add -A` was
therefore safe; the staged file list is captured below.

### Commit proof — `git show --stat --oneline HEAD` (raw)

Captured immediately after the feature commit (`ceadaf5`), before the evidence-only amend that added this section:

```
ceadaf5 feat(rewarded-ads): add daily rewarded ad reward and donation link
 README.md                                          |  38 +-
 compose.yaml                                       |   5 +
 docs/architecture/containerization.md              |   3 +
 docs/architecture/deployment.md                    |   2 +
 docs/architecture/frontend-rendering.md            |  77 ++
 docs/architecture/observability.md                 |  16 +-
 docs/architecture/realtime.md                      | 120 +++
 docs/architecture/vercel-render-neon.md            |  21 +-
 .../rewarded-ads-monetization/build-log-T1.md      |  98 +++
 .../rewarded-ads-monetization/build-log-T10.md     | 120 +++
 .../rewarded-ads-monetization/build-log-T11.md     | 194 +++++
 .../rewarded-ads-monetization/build-log-T12.md     | 190 +++++
 .../rewarded-ads-monetization/build-log-T13.md     | 264 +++++++
 .../rewarded-ads-monetization/build-log-T14.md     | 319 ++++++++
 .../rewarded-ads-monetization/build-log-T15.md     | 669 +++++++++++++++++
 .../rewarded-ads-monetization/build-log-T2.md      | 108 +++
 .../rewarded-ads-monetization/build-log-T3.md      | 134 ++++
 .../rewarded-ads-monetization/build-log-T4.md      |  93 +++
 .../rewarded-ads-monetization/build-log-T5.md      | 165 +++++
 .../rewarded-ads-monetization/build-log-T6.md      | 115 +++
 .../rewarded-ads-monetization/build-log-T7.md      | 162 ++++
 .../rewarded-ads-monetization/build-log-T8.md      | 117 +++
 .../rewarded-ads-monetization/build-log-T9.md      | 221 ++++++
 docs/features/rewarded-ads-monetization/plan.md    | 516 +++++++++++++
 .../features/rewarded-ads-monetization/research.md | 459 ++++++++++++
 .../rewarded-ads-monetization/reviews/spec-r1.md   |  93 +++
 .../rewarded-ads-monetization/reviews/spec-r2.md   | 110 +++
 .../rewarded-ads-monetization/reviews/spec-r3.md   | 104 +++
 docs/features/rewarded-ads-monetization/spec.md    | 218 ++++++
 docs/features/rewarded-ads-monetization/status.md  |  39 +
 docs/features/rewarded-ads-monetization/tasks.md   | 302 ++++++++
 docs/product/glossary.md                           |  25 +
 src/backend/src/app.test.ts                        | 163 ++++-
 src/backend/src/auth/economy-repository.test.ts    | 697 ++++++++++++++++++
 src/backend/src/auth/economy-repository.ts         | 341 ++++++++-
 src/backend/src/db/migrate-cli.test.ts             |   1 +
 src/backend/src/db/migrate-runner.test.ts          |   1 +
 src/backend/src/db/migration-007.test.ts           |  19 +-
 src/backend/src/db/migration-008.test.ts           | 398 ++++++++++
 src/backend/src/db/migrations/008_rewarded_ads.sql |  10 +
 .../src/db/schema-bootstrap-postgres.test.ts       |  10 +-
 .../src/db/schema-contract-postgres.test.ts        |  31 +-
 src/backend/src/db/schema-contract.test.ts         |  22 +-
 src/backend/src/db/schema-contract.ts              |   9 +-
 src/backend/src/db/schema.sql                      |   4 +-
 src/backend/src/game/ads.test.ts                   |  64 ++
 src/backend/src/game/ads.ts                        |  38 +
 src/backend/src/game/config.test.ts                |  50 ++
 src/backend/src/game/config.ts                     |  35 +-
 src/backend/src/game/hub.test.ts                   | 667 +++++++++++++++++
 src/backend/src/game/hub.ts                        | 235 ++++++
 src/backend/src/game/protocol.test.ts              | 484 ++++++++++++
 src/backend/src/game/protocol.ts                   | 178 ++++-
 src/backend/src/observability/metrics.test.ts      | 171 ++++-
 src/backend/src/observability/metrics.ts           |  34 +-
 src/frontend/package.json                          |   2 +-
 src/frontend/public/about.html                     |  65 ++
 src/frontend/public/ads.txt                        |  13 +
 src/frontend/public/cookies.html                   |  70 ++
 src/frontend/public/help.html                      |  71 ++
 src/frontend/public/how-to-play.html               |  80 ++
 src/frontend/public/privacy.html                   | 107 +++
 src/frontend/public/terms.html                     | 102 +++
 src/frontend/scripts/check-ads-txt.mjs             | 116 +++
 src/frontend/src/App.test.tsx                      | 271 ++++++-
 src/frontend/src/App.tsx                           |  98 ++-
 src/frontend/src/ads/adsense.test.ts               | 521 +++++++++++++
 src/frontend/src/ads/adsense.ts                    | 265 +++++++
 src/frontend/src/ads/callback-matrix.test.ts       | 168 +++++
 src/frontend/src/ads/config.test.ts                | 312 ++++++++
 src/frontend/src/ads/config.ts                     | 152 ++++
 src/frontend/src/ads/consent.test.ts               | 382 ++++++++++
 src/frontend/src/ads/consent.ts                    | 230 ++++++
 src/frontend/src/ads/fake-provider.test.ts         | 196 +++++
 src/frontend/src/ads/fake-provider.ts              | 157 ++++
 src/frontend/src/ads/metrics.test.ts               | 253 +++++++
 src/frontend/src/ads/metrics.ts                    | 127 ++++
 src/frontend/src/ads/pending-claim.test.ts         | 565 ++++++++++++++
 src/frontend/src/ads/pending-claim.ts              | 400 ++++++++++
 src/frontend/src/ads/provider-selection.test.ts    | 109 +++
 src/frontend/src/ads/provider.test.ts              | 216 ++++++
 src/frontend/src/ads/provider.ts                   | 140 ++++
 src/frontend/src/build/check-ads-txt.test.ts       | 200 +++++
 src/frontend/src/build/vercel-config.test.ts       |  95 +++
 src/frontend/src/docs/legal-pages.test.ts          | 198 +++++
 src/frontend/src/game/parts-v3.test.ts             |  71 ++
 src/frontend/src/game/parts-v3.ts                  |  71 +-
 src/frontend/src/game/session.test.ts              | 753 ++++++++++++++++++-
 src/frontend/src/game/session.ts                   | 472 +++++++++++-
 src/frontend/src/multiplayer/protocol.test.ts      | 519 +++++++++++++
 src/frontend/src/multiplayer/protocol.ts           | 222 +++++-
 src/frontend/src/multiplayer/server-state.test.ts  |  42 +-
 .../src/ui/DeferredFreeLootboxPanel.test.tsx       | 246 +++++++
 src/frontend/src/ui/DeferredFreeLootboxPanel.tsx   | 102 +++
 src/frontend/src/ui/FreeLootboxPanel.test.tsx      | 813 +++++++++++++++++++++
 src/frontend/src/ui/FreeLootboxPanel.tsx           | 557 ++++++++++++++
 src/frontend/src/ui/FreeLootboxToggle.test.tsx     |  89 +++
 src/frontend/src/ui/FreeLootboxToggle.tsx          |  30 +
 src/frontend/src/ui/Hud.test.tsx                   |  81 ++
 src/frontend/src/ui/Hud.tsx                        |   8 +
 src/frontend/src/ui/PerfOverlay.test.tsx           |  85 ++-
 src/frontend/src/ui/PerfOverlay.tsx                |  32 +-
 src/frontend/src/ui/SupportLink.test.tsx           |  87 +++
 src/frontend/src/ui/SupportLink.tsx                |  45 ++
 src/frontend/src/ui/app.css                        | 322 +++++++-
 src/frontend/src/ui/app.css.test.ts                |  65 +-
 src/frontend/src/ui/game-view.css                  |   9 +
 src/frontend/src/ui/game-view.css.test.ts          |  35 +-
 src/frontend/vercel.json                           |   2 +-
 tests/e2e/deployed-smoke.mjs                       |  67 +-
 tests/e2e/smoke.mjs                                | 115 +++
 111 files changed, 19320 insertions(+), 80 deletions(-)
```

Staged file list (`git diff --cached --name-status` captured immediately before the commit; 111 files):

```
M	README.md
M	compose.yaml
M	docs/architecture/containerization.md
M	docs/architecture/deployment.md
M	docs/architecture/frontend-rendering.md
M	docs/architecture/observability.md
M	docs/architecture/realtime.md
M	docs/architecture/vercel-render-neon.md
A	docs/features/rewarded-ads-monetization/build-log-T1.md
A	docs/features/rewarded-ads-monetization/build-log-T10.md
A	docs/features/rewarded-ads-monetization/build-log-T11.md
A	docs/features/rewarded-ads-monetization/build-log-T12.md
A	docs/features/rewarded-ads-monetization/build-log-T13.md
A	docs/features/rewarded-ads-monetization/build-log-T14.md
A	docs/features/rewarded-ads-monetization/build-log-T15.md
A	docs/features/rewarded-ads-monetization/build-log-T2.md
A	docs/features/rewarded-ads-monetization/build-log-T3.md
A	docs/features/rewarded-ads-monetization/build-log-T4.md
A	docs/features/rewarded-ads-monetization/build-log-T5.md
A	docs/features/rewarded-ads-monetization/build-log-T6.md
A	docs/features/rewarded-ads-monetization/build-log-T7.md
A	docs/features/rewarded-ads-monetization/build-log-T8.md
A	docs/features/rewarded-ads-monetization/build-log-T9.md
A	docs/features/rewarded-ads-monetization/plan.md
A	docs/features/rewarded-ads-monetization/research.md
A	docs/features/rewarded-ads-monetization/reviews/spec-r1.md
A	docs/features/rewarded-ads-monetization/reviews/spec-r2.md
A	docs/features/rewarded-ads-monetization/reviews/spec-r3.md
A	docs/features/rewarded-ads-monetization/spec.md
A	docs/features/rewarded-ads-monetization/status.md
A	docs/features/rewarded-ads-monetization/tasks.md
M	docs/product/glossary.md
M	src/backend/src/app.test.ts
M	src/backend/src/auth/economy-repository.test.ts
M	src/backend/src/auth/economy-repository.ts
M	src/backend/src/db/migrate-cli.test.ts
M	src/backend/src/db/migrate-runner.test.ts
M	src/backend/src/db/migration-007.test.ts
A	src/backend/src/db/migration-008.test.ts
A	src/backend/src/db/migrations/008_rewarded_ads.sql
M	src/backend/src/db/schema-bootstrap-postgres.test.ts
M	src/backend/src/db/schema-contract-postgres.test.ts
M	src/backend/src/db/schema-contract.test.ts
M	src/backend/src/db/schema-contract.ts
M	src/backend/src/db/schema.sql
A	src/backend/src/game/ads.test.ts
A	src/backend/src/game/ads.ts
M	src/backend/src/game/config.test.ts
M	src/backend/src/game/config.ts
M	src/backend/src/game/hub.test.ts
M	src/backend/src/game/hub.ts
M	src/backend/src/game/protocol.test.ts
M	src/backend/src/game/protocol.ts
M	src/backend/src/observability/metrics.test.ts
M	src/backend/src/observability/metrics.ts
M	src/frontend/package.json
A	src/frontend/public/about.html
A	src/frontend/public/ads.txt
A	src/frontend/public/cookies.html
A	src/frontend/public/help.html
A	src/frontend/public/how-to-play.html
A	src/frontend/public/privacy.html
A	src/frontend/public/terms.html
A	src/frontend/scripts/check-ads-txt.mjs
M	src/frontend/src/App.test.tsx
M	src/frontend/src/App.tsx
A	src/frontend/src/ads/adsense.test.ts
A	src/frontend/src/ads/adsense.ts
A	src/frontend/src/ads/callback-matrix.test.ts
A	src/frontend/src/ads/config.test.ts
A	src/frontend/src/ads/config.ts
A	src/frontend/src/ads/consent.test.ts
A	src/frontend/src/ads/consent.ts
A	src/frontend/src/ads/fake-provider.test.ts
A	src/frontend/src/ads/fake-provider.ts
A	src/frontend/src/ads/metrics.test.ts
A	src/frontend/src/ads/metrics.ts
A	src/frontend/src/ads/pending-claim.test.ts
A	src/frontend/src/ads/pending-claim.ts
A	src/frontend/src/ads/provider-selection.test.ts
A	src/frontend/src/ads/provider.test.ts
A	src/frontend/src/ads/provider.ts
A	src/frontend/src/build/check-ads-txt.test.ts
A	src/frontend/src/build/vercel-config.test.ts
A	src/frontend/src/docs/legal-pages.test.ts
M	src/frontend/src/game/parts-v3.test.ts
M	src/frontend/src/game/parts-v3.ts
M	src/frontend/src/game/session.test.ts
M	src/frontend/src/game/session.ts
M	src/frontend/src/multiplayer/protocol.test.ts
M	src/frontend/src/multiplayer/protocol.ts
M	src/frontend/src/multiplayer/server-state.test.ts
A	src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx
A	src/frontend/src/ui/DeferredFreeLootboxPanel.tsx
A	src/frontend/src/ui/FreeLootboxPanel.test.tsx
A	src/frontend/src/ui/FreeLootboxPanel.tsx
A	src/frontend/src/ui/FreeLootboxToggle.test.tsx
A	src/frontend/src/ui/FreeLootboxToggle.tsx
M	src/frontend/src/ui/Hud.test.tsx
M	src/frontend/src/ui/Hud.tsx
M	src/frontend/src/ui/PerfOverlay.test.tsx
M	src/frontend/src/ui/PerfOverlay.tsx
A	src/frontend/src/ui/SupportLink.test.tsx
A	src/frontend/src/ui/SupportLink.tsx
M	src/frontend/src/ui/app.css
M	src/frontend/src/ui/app.css.test.ts
M	src/frontend/src/ui/game-view.css
M	src/frontend/src/ui/game-view.css.test.ts
M	src/frontend/vercel.json
M	tests/e2e/deployed-smoke.mjs
M	tests/e2e/smoke.mjs
```

Commit message: `feat(rewarded-ads): add daily rewarded ad reward and donation link`.
The first commit object is `ceadaf5ec73071dd7114b324f64a27fd1cf640fb` (111 files, 19,320 insertions, 80 deletions).
This proof section was added with an evidence-only `git commit --amend --no-edit` so the feature stays one
commit; the amend changes only this build log, so the staged file list and final tree are identical apart from
this section. The final amended HEAD hash is recorded in the Subagent Report and reproducible with
`git rev-parse HEAD`. No push was performed.
