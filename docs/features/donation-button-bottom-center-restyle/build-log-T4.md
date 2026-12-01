# Build log — T4 — Verify & integrate

Task: T4 (2026-11-30 / run finished 2026-12-01)
Branch: `feat/donation-button-bottom-center-restyle` @ `404b6e0` (base commit; local commits only, not pushed)
Files changed: `docs/features/donation-button-bottom-center-restyle/build-log-T4.md` (new; verification only)
Acceptance: AC-1 … AC-12

## What changed & why

- Ran the full repository gate on the feature tip and recorded the raw output: `npm run lint`,
  `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`.
- Ran the repository's Mailpit-primed containerized smoke (pre-start Mailpit, then the smoke run) and
  the host-specific `--no-deps` workaround that the prior feature's build log documents; the same
  stack and smoke image pass `SMOKE PASS (29/29 checks)` with the default-empty `VITE_DONATION_URL`.
- Ran the manual containerized visual pass at 1280×720, 768×1024 and 375×667 with
  `VITE_DONATION_URL=https://ko-fi.com/raultorres26` (guest joins, two guests for presence) and
  repeated it with an empty value. Screenshots and measurement/JSON transcripts are under
  `/tmp/opencode/donation-t4/` (not repository artifacts).
- Confirmed the AC-11 scope containment and the T3 documentation greps.
- No source, test, doc, config, compose, Docker, workflow or package file was changed by T4; this log
  is the only new file.

## Environment

```text
$ node --version
v24.22.3
$ npm --version
11.19.1
$ podman --version
podman version 6.2.0
$ podman compose version
Docker Compose version v5.6.0   (podman compose provider: /usr/local/bin/docker-compose)
$ git rev-parse --short HEAD
404b6e0
$ git log -1 --format='%h %s'
404b6e0 docs: record T3 commit hash in build log
```

Browser for the manual pass: Google Chrome **158.0.8127.88** (Flatpak), headless over the Chrome
DevTools Protocol (`--headless=new --remote-debugging-port=9223 --remote-allow-origins='*'`), driven
from Node 24 with the built-in `fetch`/global `WebSocket` (no new dependency). Real page, real WebGL
scene and real screenshots; no in-app browser tool exists in this session.

## Evidence

### `npm run lint` → exit 0

```text
> lint
> eslint .

LINT_EXIT=0
```

### `npm run typecheck` → exit 0

```text
> typecheck
> npm run typecheck --workspaces --if-present


> typecheck
> tsc --noEmit


> typecheck
> tsc --noEmit

TYPECHECK_EXIT=0
```

### `npm test` → exit 0 (all workspaces)

Backend workspace (`src/backend`):

```text
 Test Files  52 passed (52)
      Tests  2093 passed (2093)
   Start at  20:09:49
   Duration  3.92s (transform 6.45s, setup 0ms, collect 16.87s, tests 25.50s, environment 9ms, prepare 3.97s)
```

Frontend workspace (`src/frontend`):

```text
 Test Files  84 passed (84)
      Tests  2908 passed (2908)
   Start at  20:09:53
   Duration  4.49s (transform 10.07s, setup 0ms, collect 29.55s, tests 18.07s, environment 12.05s, prepare 6.30s)
```

Total: **5001 tests passed**. The run still prints the pre-existing jsdom/three
`HTMLCanvasElement's getContext()` / `WebGL context` warnings from
`SpaceshipCustomizationPanel.test.tsx`; there are no failures. The frontend suite includes the T2
`game-view.css.test.ts` (118 tests) and the T1 `App.test.tsx` (71 tests) evidence.

### `npm run coverage` → exit 0 (all workspaces, thresholds ≥ 80 each)

Neither `src/backend/vitest.config.ts` nor `src/frontend/vitest.config.ts` was changed; both pin
`thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 }`.

Backend:

```text
 Test Files  52 passed (52)
      Tests  2093 passed (2093)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.09 |    92.24 |   99.65 |   97.09 |
```

Frontend:

```text
 Test Files  84 passed (84)
      Tests  2908 passed (2908)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.22 |    96.79 |   98.6 |   97.22 |
 src               |   88.92 |    86.84 |   95.74 |   88.92 |
  App.tsx          |   87.03 |     83.8 |   96.42 |   87.03 | ...41-443,465-466
  donation.ts      |     100 |    93.33 |     100 |     100 | 53
...
  UserPanel.tsx    |     100 |      100 |     100 |     100 |
```

Per-workspace gate: backend **97.09 / 92.24 / 99.65 / 97.09**, frontend
**97.22 / 96.79 / 98.6 / 97.22** — every metric ≥ 80 in both workspaces. No coverage exclusion or
threshold change exists, and `donation.test.ts` is unchanged.

### `npm run build` → exit 0, bundle budget OK

```text
> build
> npm run build --workspaces --if-present


> build
> tsc


> build
> vite build && node scripts/check-bundle-budget.mjs

vite v7.3.7 building client environment for production...
✓ 118 modules transformed.
dist/assets/index-GioF4-IU.css                        48.16 kB │ gzip:   8.52 kB
dist/assets/index-CkedWmt5.js                        111.85 kB │ gzip:  33.89 kB
dist/assets/react-BYqCGoBQ.js                        221.70 kB │ gzip:  68.96 kB
dist/assets/three-Ddozhxko.js                        610.56 kB │ gzip: 154.65 kB
✓ built in 1.48s
entry index assets/index-CkedWmt5.js raw=111845 gzip=33890
initial files=2 raw=333544 gzip=102846 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1027677 gzip=287455 budget=300000

Bundle budget OK.
BUILD_EXIT=0
```

### Containerized smoke — Mailpit-primed repository recipe

The repository recipe (README § What the pipelines run / `ci.yml` `smoke-e2e`) pre-starts Mailpit
before the one-shot smoke run:

```text
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit
 Container cubeclicker-mailpit-1 Running
MAILPIT_UP_EXIT=0

$ npm run smoke
> smoke
> podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke

 Container cubeclicker-db-1 Running
 Container cubeclicker-mailpit-1 Running
 Container cubeclicker-frontend-prod-1 Creating
 Container cubeclicker-backend-1 Recreate
 Container cubeclicker-frontend-1 Recreate
 Container cubeclicker-frontend-prod-1 Created
 Container cubeclicker-backend-1 Recreated
 Container cubeclicker-frontend-1 Recreated
 Container cubeclicker-frontend-prod-1 Starting
 Container cubeclicker-frontend-1 Starting
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-frontend-prod-1 Started
 Container cubeclicker-frontend-1 Started
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose -f compose.yaml -f compose.smoke.yaml run --rm smoke: exit status 1
SMOKE_DOCUMENTED_EXIT=1
```

**Host limitation (pre-existing, reproduced, not caused by this feature).** `podman exec` into any
container created by the default compose provider fails with
`crun: write to /proc/self/oom_score_adj: Permission denied: OCI permission denied`; Podman
healthchecks use that exec path, so the `db` healthcheck never turns healthy. The failure happens at
Compose's dependency gate **before any smoke assertion**. Diagnostic on the freshly recreated
container:

```text
$ podman exec cubeclicker-db-1 true
Error: crun: write to `/proc/self/oom_score_adj`: Permission denied: OCI permission denied
EXEC_EXIT=126
$ podman inspect cubeclicker-db-1 --format '{{.State.Health.Status}}'
unhealthy
$ podman inspect cubeclicker-db-1 --format '{{.State.Health.Log}}'
[{2026-11-30T20:10:59… 1 } {2026-11-30T20:11:10… 1 } …]   # exit 1, empty output
```

This is the same host `crun` 1.31 regression recorded in the accepted `donation-button` feature's
T4/T6 build logs (and in earlier feature logs). No repository file was changed for it; the smoke test
content is untouched.

Same stack, same `frontend-prod` image and same smoke image via the recorded `--no-deps` workaround:

```text
$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps db mailpit
 Container cubeclicker-mailpit-1 Running
 Container cubeclicker-db-1 Running
UP_DEPS_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml build frontend-prod
 Image cubeclicker-frontend:prod-smoke Building
 [2/3] STEP 10/12: ARG VITE_DONATION_URL=""
 [2/3] STEP 11/12: ENV VITE_DONATION_URL=${VITE_DONATION_URL}
 [2/3] STEP 12/12: RUN npm run build -w @cubeclicker/frontend
 ✓ built in 1.57s
 Bundle budget OK.
 [3/3] COMMIT docker.io/library/cubeclicker-frontend:prod-smoke
 Successfully tagged docker.io/library/cubeclicker-frontend:prod-smoke
BUILD_PROD_EXIT=0

$ podman compose -f compose.yaml -f compose.smoke.yaml up -d --no-deps backend frontend frontend-prod
 Container cubeclicker-frontend-1 Running
 Container cubeclicker-frontend-prod-1 Recreated
 Container cubeclicker-backend-1 Started
 Container cubeclicker-frontend-prod-1 Started
UP_SERVICES_EXIT=0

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
PASS prod /assets/index-B0f39I25.js is served gzip with immutable caching — content-encoding gzip; 111975 B decompressed
PASS prod /assets/three-Ddozhxko.js is served gzip with immutable caching — content-encoding gzip; 610563 B decompressed
PASS prod http://frontend-prod:8080/assets/missing.js returns 404 and never the app shell — status 404 without a long-cache header
PASS prod http://frontend-prod:8080/missing/route serves the gzip SPA shell with no-cache — status 200; cache-control no-cache
SMOKE PASS (29/29 checks)
SMOKE_WORKAROUND_EXIT=0
```

Cleanup after the manual pass:

```text
$ podman compose -f compose.yaml -f compose.smoke.yaml down -v
 … all six containers removed, Volume cubeclicker_db-data Removed
DOWN_EXIT=0
$ podman ps -a --format '{{.Names}} {{.Status}}'
(no containers)
$ podman volume ls --format '{{.Name}}' | grep cubeclicker
no cubeclicker volumes
```

CI's `smoke-e2e` runs under Docker on GitHub runners, where the healthcheck exec path works; the
Mailpit pre-start above is the repository recipe, and the `--no-deps` sequence only skips the broken
host gate (the smoke still waits for every endpoint it uses).

## Manual containerized visual proof

Stack start with the feature's configured value (the documented command first, then the local
override required by the same host health-gate limitation):

```text
$ VITE_DONATION_URL=https://ko-fi.com/raultorres26 podman compose up -d
 Container cubeclicker-db-1 Running
 …
 Container cubeclicker-backend-1 Recreated
 Container cubeclicker-frontend-1 Recreated
 Container cubeclicker-frontend-1 Started
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose up -d: exit status 1
MANUAL_DOCUMENTED_UP_EXIT=1

$ VITE_DONATION_URL=https://ko-fi.com/raultorres26 podman compose up -d --no-deps backend frontend
 Container cubeclicker-frontend-1 Running
 Container cubeclicker-backend-1 Starting
 Container cubeclicker-backend-1 Started
MANUAL_WORKAROUND_UP_EXIT=0

$ podman inspect cubeclicker-frontend-1 --format '{{.Config.Env}}' | tr ' ' '\n' | grep VITE
VITE_PERF_OVERLAY=false
VITE_DONATION_URL=https://ko-fi.com/raultorres26
VITE_WS_URL=ws://localhost:8080/ws

$ node -e "fetch('http://localhost:5173/src/donation.ts')…"
{"BASE_URL": "/", "DEV": true, …, "VITE_DONATION_URL": "https://ko-fi.com/raultorres26", …}
```

The browser driver joined **two guests** on the same server (presence count 2), then drove page A:
skip intro, keyboard Tab to the link, trusted click on the link, and a real spectate travel plus a
real cube completion. Full transcripts:
`/tmp/opencode/donation-t4/manual-with-url.out`, `reveal-proof.out`, `manual-empty-url.out`;
screenshots: `/tmp/opencode/donation-t4/*.png`.

### 1280×720 (desktop band)

Raw measurement (page A, intro, `manual-with-url.out`):

```text
viewport {"width":1280,"height":720,"dpr":1}
mainSupport "true", linkCount 1, tagName "A", text "Support CubeClicker",
href "https://ko-fi.com/raultorres26", target "_blank", rel "noopener noreferrer",
ariaLabel "Support CubeClicker (opens in a new tab)", childElementCount 0
rects.link        {"x":506.578125,"y":660,"top":660,"right":773.421875,"bottom":704,
                   "left":506.578125,"width":266.84375,"height":44}
rects.announcement{"x":499,"y":611,"top":611,"right":781,"bottom":648,
                   "left":499,"width":282,"height":37}   text "Click or press any key to skip"
rects.toggle      {"x":16,"y":660,"top":660,"right":240.59375,"bottom":704,
                   "left":16,"width":224.59375,"height":44}
rects.upgrades    {"x":878,"y":262.484375,"top":262.484375,"right":1264,"bottom":704,
                   "left":878,"width":386,"height":441.515625}
overlaps.linkAnnouncement false, linkToggle false, linkUpgrades false
linkStyle position "absolute", bottom "16px", left "16px", right "16px", zIndex "4",
          display "flex", minHeight "44px", borderRadius "999px",
          backgroundImage "linear-gradient(rgb(255, 179, 92), rgb(255, 122, 26))",
          color "rgb(26, 18, 6)", fontSize "13.12px", fontWeight "800",
          letterSpacing "1.312px", textTransform "uppercase", whiteSpace "nowrap",
          marginLeft "490.578px", marginRight "490.578px", width "266.844px",
          maxWidth "1248px", transition "filter 0.09s"
before content "\"♥\"", width "21.5938px", height "21.5938px", borderRadius "50%",
       backgroundColor "rgba(26, 18, 6, 0.16)", color "rgb(26, 18, 6)",
       fontSize "13.6px", pointerEvents "none", display "flex"
sockets [{"url":"ws://localhost:5173/?token=…","readyState":1},
         {"url":"ws://localhost:8080/ws","readyState":1}]
usersCount "2"
```

Screenshot: `/tmp/opencode/donation-t4/1280x720-intro.png` (amber bottom-centre pill with the dark
circular heart badge, the intro announcement above it with a 12 px gap, the untouched bottom-left
hangar toggle and bottom-right upgrades panel).

Travel (spectate) raw summary:

```text
1280x720-travel summary {"announcement":"Traveling to Player 13's cube…",
 "announcementBottom":"72px","linkBottom":"16px",
 "rects":{"link":{"top":660,"bottom":704,…},"announcement":{"top":611,"bottom":648,…},…},
 "overlaps":{"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false}}
```

Screenshot: `/tmp/opencode/donation-t4/1280x720-travel.png`.

Keyboard focus and accessible name:

```text
tab reached support link after 5 presses
1280-focus-summary {"activeElement":{"tag":"A","className":"support-link"},
 "outline":{"style":"solid","width":"2px","color":"rgb(124, 246, 255)","offset":"2px"}}
```

Screenshot: `/tmp/opencode/donation-t4/1280x720-focus-ring.png` (cyan 2 px ring with a 2 px offset).

New-tab navigation and live socket/presence:

```text
new page targets: [{"targetId":"1574AFAEE27385AA332CC90915078393","url":"https://ko-fi.com/raultorres26"}]
sockets after link activation: [{"url":"ws://localhost:5173/?token=…","readyState":1},
                                {"url":"ws://localhost:8080/ws","readyState":1}]
users count after link activation: 2
```

The link opened a second page target at the exact configured URL; the game tab kept its WebSocket
(`readyState: 1`) and its presence (roster count 2) alive.

Reveal spotlight (earned with a real guest cube completion: 6 faces cleared, 1 lootbox, Cube 2):

```text
1280-reveal-summary {"reveal":"true","hangarZ":"20","linkZ":"4",
 "rects":{"link":{"top":660,"bottom":704},"hangar":{"x":368,"y":162.9765625,"right":912,
 "bottom":557.0234375,"width":544,"height":394.046875},…},
 "overlaps":{"linkHangar":false,"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false}}
```

Screenshot: `/tmp/opencode/donation-t4/1280x720-reveal.png` (centred spotlight, layer 20 above the
layer-4 link).

### 768×1024 (clearance band)

```text
768-playing-summary {"linkBottom":"80px","announcementBottom":"24px","toggleBottom":"16px",
 "upgradesBottom":"136px","upgradesMaxHeight":"494.4px",
 "rects":{"link":{"y":900,"top":900,"bottom":944,"height":44},
          "announcement":{"y":1000,"top":1000,"bottom":1000,"height":0},
          "toggle":{"y":964,"top":964,"bottom":1008,"height":44},
          "upgrades":{"y":446.484375,"top":446.484375,"bottom":888,"height":441.515625}},
 "overlaps":{"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false}}
```

The link sits at `5rem` (80 px; top 900, bottom 944), 20 px above the 44 px hangar toggle
(top 964), and the upgrades panel bottom is lifted to `8.5rem` (136 px; its bottom 888 is 12 px above
the link top 900) with `max-height: calc(60vh - 7.5rem)` computed `494.4px`.

Travel at 768 (the announcement returns below the link at the accepted `1.5rem`):

```text
768x1024-travel summary {"announcement":"Traveling to Player 13's cube…",
 "announcementBottom":"24px","linkBottom":"80px",
 "rects":{"link":{"top":900,"bottom":944},"announcement":{"top":963,"bottom":1000}}}
```

Screenshot: `/tmp/opencode/donation-t4/768x1024-travel.png`.

Normal hangar at 768 (lifted, scroll container, every row reachable):

```text
768-hangar-summary {"hangarBottom":"136px","hangarMaxHeight":"542.4px",
 "panelScroll":{"scrollTop":0,"scrollHeight":1048,"clientHeight":540,"overflowY":"auto"},
 "rects":{"hangar":{"x":16,"y":345.609375,"right":368,"bottom":888}},
 "overlaps":{"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false}}
768-hangar-reachability {"scrollTop":508,"scrollHeight":1048,"clientHeight":540,
 "lastTop":649.546875,"lastBottom":693.546875,"panelTop":345.609375,
 "panelBottom":888,"reachable":true}
```

Screenshots: `/tmp/opencode/donation-t4/768x1024-playing.png`,
`768x1024-hangar.png`, `768x1024-hangar-scrolled.png`.

Reveal at 768 (the band contains no reveal-state rule; the spotlight stays the accepted centred
overlay):

```text
768-reveal-summary {"reveal":"true","hangarZ":"20","linkZ":"4",
 "hangarBottom":"117.953px","hangarMaxHeight":"672px","position":"absolute","left":"384px",
 "transform":"matrix(1, 0, 0, 1, -272, -197.023)",
 "rects":{"hangar":{"x":112,"y":314.9765625,"right":656,"bottom":709.0234375,
 "width":544,"height":394.046875},"link":{"top":900,"bottom":944}},
 "overlaps":{"linkHangar":false,"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false}}
```

Screenshot: `/tmp/opencode/donation-t4/768x1024-reveal.png`.

### 375×667 (phone band)

```text
375-playing-summary {"linkBottom":"80px","announcementBottom":"24px","toggleBottom":"16px",
 "upgradesBottom":"136px","upgradesMaxHeight":"177.45px",
 "rects":{"link":{"x":54.078125,"y":543,"right":320.921875,"bottom":587,"height":44},
          "announcement":{"y":643,"bottom":643,"height":0},
          "toggle":{"y":607,"right":240.59375,"bottom":651,"height":44},
          "upgrades":{"x":16,"y":335.5625,"right":359,"bottom":531,"height":195.4375}},
 "overlaps":{"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false},
 "documentScrollWidth":375}
```

Pill bottom 587, toggle top 607 (20 px gap), upgrades panel bottom 531 (12 px above the pill top
543), `max-height: calc(35vh - 3.5rem)` computed `177.45px`, no horizontal overflow
(`documentScrollWidth` 375). The upgrades rows are reachable:

```text
375-upgrades-reachability {"scrollTop":222,"scrollHeight":415,"clientHeight":193,
 "lastTop":455.796875,"lastBottom":499.796875,"panelTop":335.5625,
 "panelBottom":531,"reachable":true}
```

Travel at 375 (announcement below the pill):

```text
375x667-travel summary {"announcement":"Traveling to Player 13's cube…",
 "announcementBottom":"24px","linkBottom":"80px",
 "rects":{"link":{"top":543,"bottom":587},"announcement":{"top":606,"bottom":643}}}
```

Screenshot: `/tmp/opencode/donation-t4/375x667-travel.png`.

Normal hangar at 375 (panel above the pill, every row reachable by scrolling):

```text
375-hangar-summary {"hangarBottom":"136px","hangarMaxHeight":"244.15px",
 "panelScroll":{"scrollTop":0,"scrollHeight":993,"clientHeight":242,"overflowY":"auto"},
 "rects":{"hangar":{"x":16,"y":286.859375,"right":359,"bottom":531}},
 "overlaps":{"linkAnnouncement":false,"linkToggle":false,"linkUpgrades":false},
 "documentScrollWidth":375}
375-hangar-reachability {"scrollTop":751,"scrollHeight":993,"clientHeight":242,
 "lastTop":320.828125,"lastBottom":364.828125,"panelTop":286.859375,
 "panelBottom":531,"reachable":true}
```

Screenshots: `/tmp/opencode/donation-t4/375x667-playing.png`,
`375x667-hangar.png`, `375x667-hangar-scrolled.png`.

Reveal at 375 (phone-band reveal surface above the pill):

```text
375-reveal-summary {"reveal":"true","hangarZ":"20","linkZ":"4",
 "hangarBottom":"136px","hangarMaxHeight":"344.2px",
 "rects":{"hangar":{"x":16,"y":186.8125,"right":359,"bottom":531},
          "link":{"top":543,"bottom":587}},
 "overlaps":{"linkHangar":false,"linkAnnouncement":false,"linkToggle":false},
 "scrollWidth":375}
```

Screenshot: `/tmp/opencode/donation-t4/375x667-reveal.png` (the REVEAL panel ends 12 px above the
pill; the pill remains fully visible above the toggle).

### Empty `VITE_DONATION_URL` — no pill, accepted layout

Documented command first, then the same host workaround:

```text
$ VITE_DONATION_URL= podman compose up -d
 … Container cubeclicker-frontend-1 Recreated / Started
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
EMPTY_DOCUMENTED_UP_EXIT=1

$ podman inspect cubeclicker-frontend-1 --format '{{.Config.Env}}' | tr ' ' '\n' | grep VITE
VITE_WS_URL=ws://localhost:8080/ws
VITE_PERF_OVERLAY=false
VITE_DONATION_URL=

$ node -e "fetch('http://localhost:5173/src/donation.ts')…"
{"BASE_URL": "/", "DEV": true, …, "VITE_DONATION_URL": "", …}
```

1280×720:

```text
1280-empty-playing-summary {"linkCount":0,"mainSupport":"false",
 "announcementBottom":"24px","toggleBottom":"16px","upgradesBottom":"16px",
 "rects":{"announcement":{"top":696,"bottom":696},"toggle":{"top":660,"bottom":704},
          "upgrades":{"y":262.484375,"bottom":704,"height":441.515625}}}
```

768×1024:

```text
768-empty-summary {"linkCount":0,"mainSupport":"false","announcementBottom":"24px",
 "toggleBottom":"16px","upgradesBottom":"16px","upgradesMaxHeight":"614.4px",
 "rects":{"upgrades":{"y":566.484375,"bottom":1008,"height":441.515625}},
 "documentScrollWidth":768}
768-empty-hangar-summary {"hangarBottom":"64px","hangarMaxHeight":"614.4px",
 "rects":{"hangar":{"x":16,"y":345.609375,"right":368,"bottom":960}}}
```

375×667:

```text
375-empty-summary {"linkCount":0,"mainSupport":"false","announcementBottom":"24px",
 "toggleBottom":"16px","upgradesBottom":"80px","upgradesMaxHeight":"233.45px",
 "rects":{"upgrades":{"x":16,"y":335.5625,"right":359,"bottom":587}},
 "documentScrollWidth":375}
375-empty-hangar-summary {"hangarBottom":"80px","hangarMaxHeight":"300.15px",
 "rects":{"hangar":{"x":16,"y":286.859375,"right":359,"bottom":587}},
 "documentScrollWidth":375}
```

The empty value renders **zero** `.support-link` elements, keeps
`<main data-support-link="false">`, restores the accepted bases (`1.5rem` announcement, `1rem`
upgrades, `4rem` hangar at 768, `5rem` phone panels with `35vh`/`45vh` max-heights) and keeps the
hangar live socket open. Screenshots:

- `/tmp/opencode/donation-t4/empty-1280x720-intro.png`
- `/tmp/opencode/donation-t4/empty-1280x720-playing.png`
- `/tmp/opencode/donation-t4/empty-768x1024.png`
- `/tmp/opencode/donation-t4/empty-768x1024-hangar.png`
- `/tmp/opencode/donation-t4/empty-375x667.png`
- `/tmp/opencode/donation-t4/empty-375x667-hangar.png`

### T3 documentation greps (re-run in T4)

```text
$ grep -nF '| Support link | 4 |' docs/architecture/frontend-rendering.md
166:| Support link | 4 | .support-link (bottom-centre; above the panel layer, below the level banner) |

$ grep -nF 'bottom: calc(1rem + env(safe-area-inset-bottom, 0px))' docs/architecture/frontend-rendering.md
174:**Bottom-centre support link (layer 4).** … bottom: calc(1rem + env(safe-area-inset-bottom, 0px)) …

$ grep -nF '4.5rem' docs/architecture/frontend-rendering.md         → 174 (match)
$ grep -nF '8.5rem' docs/architecture/frontend-rendering.md         → 174 (match)
$ grep -nF '3.5rem' docs/architecture/frontend-rendering.md         → 174 (match)
$ grep -nF '(min-width: 721px) and (max-width: 1024px)' docs/architecture/frontend-rendering.md → 174 (match)
$ grep -nF '7.5rem' docs/architecture/frontend-rendering.md         → 174 (match)

$ grep -nF 'bottom centre of the game shell' docs/product/glossary.md
180:**Definition:** The optional, single in-game link at the bottom centre of the game shell …

$ ! grep -nF 'top-right chrome' docs/product/glossary.md
(no output; NO_MATCH)
```

All greps exit 0 (the negated grep succeeds because the inner grep finds no match).

## Scope audit (AC-11)

```text
$ git diff --name-only main...HEAD
docs/architecture/frontend-rendering.md
docs/features/donation-button-bottom-center-restyle/build-log-T1.md
docs/features/donation-button-bottom-center-restyle/build-log-T2.md
docs/features/donation-button-bottom-center-restyle/build-log-T3.md
docs/product/glossary.md
src/frontend/src/App.test.tsx
src/frontend/src/App.tsx
src/frontend/src/donation.ts
src/frontend/src/ui/UserPanel.test.tsx
src/frontend/src/ui/UserPanel.tsx
src/frontend/src/ui/game-view.css
src/frontend/src/ui/game-view.css.test.ts

$ git status --short
?? docs/features/donation-button-bottom-center-restyle/plan.md
?? docs/features/donation-button-bottom-center-restyle/reviews/
?? docs/features/donation-button-bottom-center-restyle/spec.md
?? docs/features/donation-button-bottom-center-restyle/status.md
?? docs/features/donation-button-bottom-center-restyle/tasks.md
```

The only changed application files are the AC-11 allow-list (`App.tsx/.test.tsx`,
`UserPanel.tsx/.test.tsx`, `game-view.css/.test.ts`, and the comment-only `donation.ts`), plus the T3
docs and the feature build logs. `donation.test.ts` is not in the diff. The `donation.ts` diff is
comment-only:

```diff
@@ -3,8 +3,9 @@
  * Layer: `src/**` — the pure, build-time resolver for the optional external support link.
  * The module is dependency-free: no DOM, no session/transport import, no timers, no
- * storage. `App` resolves the URL once per mount and hands it to `UserPanel` as a prop, so
- * `null` means "render no link": an unset, empty, malformed or unsafe value fails closed.
+ * storage. `App` resolves the URL once per mount and renders the anchor as a direct `<main>`
+ * child when welcomed, so `null` means "render no link": an unset, empty, malformed or
+ * unsafe value fails closed.
```

The unchanged-by-contract guard produced no paths:

```text
$ git diff --name-only main...HEAD -- compose.yaml compose.smoke.yaml src/frontend/Dockerfile \
    src/backend .github/workflows/deploy.yml package.json package-lock.json \
    src/frontend/vite.config.ts src/frontend/nginx.conf src/frontend/vercel.json render.yaml \
    README.md docs/architecture/containerization.md docs/architecture/deployment.md \
    docs/product/vision.md docs/features/README.md \
    docs/features/donation-button-bottom-center-restyle/status.md
(no output)

$ git diff --check
DIFF_CHECK_EXIT=0
```

The five untracked `spec.md`, `plan.md`, `tasks.md`, `status.md` and `reviews/` are
orchestrator-owned artifacts that predate T4; they were not edited, staged or committed by T4.
`docs/features/README.md` is untouched (the row is proposed below only).

## Acceptance audit

- **AC-1 — Conditional rendering and shell location → met.** `App.test.tsx` pins exactly one
  `.support-link` as a direct `<main>` child immediately before `.phase-announcement` with
  `data-support-link="true"`; unset/empty/invalid values render zero links with the `false` marker;
  pre-welcome renders zero links; the verify route has no marker. Manual run: one anchor, tagName
  `A`, `mainSupport "true"` at 1280/768/375; empty run: `linkCount 0`, `mainSupport "false"` at all
  three viewports; `UserPanel.test.tsx` keeps the exact panel markup with the prop removed.
- **AC-2 — Markup contract → met.** `App.test.tsx` SSR asserts the byte-identical anchor
  `<a class="support-link" href="https://donate.example.test/give" target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`,
  one occurrence, no appended query, and the DOM checks for no `onclick`/`role`/`type`/nested
  element. Manual DOM: `text "Support CubeClicker"`, `target "_blank"`,
  `rel "noopener noreferrer"`, exact `aria-label`, `childElementCount 0`.
- **AC-3 — Bottom-centre placement mechanics → met.** `game-view.css.test.ts` pins the exact base
  declaration list (`position: absolute`, the three safe-area insets, `z-index: 4`,
  `width: fit-content`, the `100vw` clamp, `margin-inline: auto`) and the layer ordering
  (`4 > 3`, `4 < 5`, `4 < 20/21/100`), plus the `5rem` band/phone `bottom` overrides. Manual computed
  style: `position: absolute`, `bottom: 16px` (80 px at 768/375), `z-index: 4`,
  `margin-left/right: 490.578px` / `234.578px` / `38.0781px` (auto-centred), no transform.
- **AC-4 — Support-button visual contract → met.** The CSS guard pins the capsule
  (`border-radius: 999px`), `min-height: 44px`, padding, warm border, amber gradient, glow, dark
  `--gf-cta-text` ink, 0.82 rem/800/0.1em uppercase label, nowrap, inline-flex row, the `'♥'`
  `::before` badge and the hover/active/focus states. Manual computed: amber gradient
  `rgb(255, 179, 92) → rgb(255, 122, 26)`, radius `999px`, min-height `44px`, colour
  `rgb(26, 18, 6)`, 13.12 px/800/1.312 px uppercase, `filter 0.09s` transition; `::before` content
  `"♥"`, 21.59×21.59 px, 50% radius, `rgba(26,18,6,0.16)`, pointer-events none.
- **AC-5 — Phase-announcement and bottom-chrome clearance (three bands) → met.** Automated exact
  declaration lists for the 721 px announcement lift (`4.5rem`), the single
  `(min-width: 721px) and (max-width: 1024px)` band (link `5rem`, announcement `1.5rem`, upgrades
  `8.5rem`/`calc(60vh - 7.5rem)`, normal hangar `8.5rem`/`calc(60vh - 4.5rem)`, no reveal rule,
  block order after the 721 block) and the phone rules (`5rem` link, `8.5rem` panels, `3.5rem`
  reductions); arithmetic and 1024/1025 px boundary identities are green. Manual: 1280 intro/travel
  announcement bottom 648 vs link top 660 (12 px gap); 768 link 900–944, announcement 963–1000,
  toggle 964–1008, upgrades bottom 888; 375 link 543–587, announcement 606–643, toggle 607–651,
  upgrades bottom 531; no link overlap with announcement/toggle/upgrades at any viewport; the reveal
  spotlight is z-index 20 above the link 4 and centred at 768 (x 112–656) and at 1280 (x 368–912),
  and is lifted in the phone band (bottom 531, 12 px above the pill).
- **AC-6 — Accessibility → met.** `App.test.tsx` resolves the link by its full accessible name and
  moves `document.activeElement` with `link.focus()`. Manual keyboard pass: Tab reached the link
  after 5 presses; the computed `:focus-visible` ring is `solid 2px rgb(124, 246, 255)` with a
  `2px` offset (screenshot `1280x720-focus-ring.png`); the target is 44 px tall; the heart is CSS
  `::before` content with no markup text.
- **AC-7 — Responsive fit and safe areas → met.** The CSS guard pins the safe-area offsets, the
  viewport clamp, `white-space: nowrap`, the no-hiding absence guard and the kept accepted
  `main[data-customization-open='true'] .upgrades-panel { display: none; }`. Manual at 375: the pill
  is 266.84 px wide inside a 343 px clamp, fully visible, `documentScrollWidth` 375 (no horizontal
  overflow); 768: link 5rem, panels 8.5rem, every hangar row reachable; 1280: link at 1rem, hangar
  toggle/upgrades untouched.
- **AC-8 — Reduced motion → met.** `game-view.css.test.ts` pins `.support-link` in both the OS
  `prefers-reduced-motion: reduce` list and the `main[data-reduced-motion='true']` list with
  `animation: none; transition: none`, plus the absence guard for `animation` on `.support-link` and
  `::before`. Manual computed transition is only `filter 0.09s` in the normal state.
- **AC-9 — No gameplay, economy or identity coupling → met.** `App.test.tsx` records zero calls on
  `join`, `retryConnection`, `purchaseUpgrade`, `openLootbox`, `spectateMember` while the link
  renders (framework store reads are not asserted zero). Manual new-tab activation opened
  `https://ko-fi.com/raultorres26` and left both sockets `readyState: 1` and the roster count 2; the
  scope diff contains no backend, protocol, economy or persistence file.
- **AC-10 — Documentation → met.** The T3 greps above pass (layer-4 row at line 166, all pinned
  values in the line-174 paragraph, `bottom centre of the game shell` at line 180, no
  `top-right chrome`). The `docs/features/README.md` row is proposed below; the file is not edited.
- **AC-11 — Scope containment → met.** The diff is exactly the allow-list plus the T3 docs and the
  feature build logs; `donation.test.ts` and the comment-only `donation.ts` rule are confirmed; the
  compose/Docker/workflow/backend/package/vite/nginx/vercel/render/README/architecture guards are
  empty.
- **AC-12 — Verification gate → met.** lint, typecheck, both test workspaces, both coverage
  workspaces (all ≥ 80), build (bundle budget OK) and the Mailpit-primed smoke (`SMOKE PASS (29/29
  checks)`) all exit 0; the documented `npm run smoke` attempt hits only the pre-existing host
  `crun`/`oom_score_adj` gate before any assertion, and the identical stack/image passes 29/29 under
  the recorded `--no-deps` sequence. No coverage exclusion and no assertion was weakened.

## Testing-bar note

T4 adds no production or test code; it runs the existing unit/integration/SSR suites, the CSS
static/computed guards, the containerized smoke and the manual browser proof. The suite remains at
5001 passing tests with the same concrete assertions; no wildcard matcher, snapshot, coverage
exclusion or threshold change was introduced. The only added artifact is this build log.

## Deviations from spec

- **None in the deliverable.** No source, test, doc, package, compose, Docker, deploy or README change
  is part of T4.
- **Host-local smoke limitation (pre-existing).** The documented Mailpit-pre-start + `npm run smoke`
  path aborts at Compose's `db` health gate because this host's `crun` 1.31 refuses
  `podman exec` with `write to /proc/self/oom_score_adj: Permission denied`; the identical stack,
  `frontend-prod` image and smoke image pass `SMOKE PASS (29/29 checks)` with the recorded
  `--no-deps` invocation. CI runs the documented recipe under Docker on GitHub runners.
- **Headless-render note.** At 768×1024 the screenshot was taken after an emulated viewport resize;
  the UI layout (pill, toggle, lifted panels) is exact in the DOM measurements and screenshot, while
  the Three.js canvas shows a black repaint region from the headless resize. This is a browser-driver
  artifact (the 1280×720 direct load and the 375×667 screenshot render the scene normally), not an
  application or CSS change.
- **Reveal proof.** The reveal spotlight was reached by actually completing a cube as a guest (six
  faces, 294 clicks, one lootbox) and opening it in the hangar; it was not simulated.

## Proposed `docs/features/README.md` row (orchestrator-applied; file not edited)

```diff
+| donation-button-bottom-center-restyle | Donation Button Reposition & Restyle (bottom-centre support button) | <state> | 2026-11-30 |
```

`<state>` is the orchestrator's feature state when the row is applied (e.g. `building` until
acceptance, then `accepted`).

## Acceptance-report line (final report to the user)

> the existing `VITE_DONATION_URL` value renders the restyled bottom-centre button; no configuration or provider change was made.

## Commit

Commit: `ed0ec85` — `docs: verify donation button feature end to end` on
`feat/donation-button-bottom-center-restyle` (local only, not pushed). A commit cannot embed its own
hash, so `ed0ec85` is the build-log commit and this line is recorded by the immediate `docs:`
follow-up commit on the same branch.
