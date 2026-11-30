# Build log — T14 — Documentation and glossary

Task: T14 (2026-11-30)
Spec: revision 3 (AC-1…AC-34), acceptance AC-31. Plan revision 3, T14.
Files changed (all within `files_owned`, plus this log):
- `README.md`
- `docs/architecture/realtime.md`
- `docs/architecture/observability.md`
- `docs/architecture/frontend-rendering.md`
- `docs/architecture/vercel-render-neon.md`
- `docs/architecture/deployment.md`
- `docs/architecture/containerization.md`
- `docs/product/glossary.md`
- `docs/features/rewarded-ads-monetization/build-log-T14.md` (this evidence file)

Sketch (≤5 lines):
1. README: five config rows, dark default, `AD_REWARD_ENABLED` missing/empty→false and
   invalid→startup error, dashboard/Blueprint consequence, `ads.txt` gate and owner line,
   consent gate, six static pages/`/help.html`, manual real-ad verification.
2. `realtime.md`: add the account-private claim path (`adReward` placement, frames, precedence,
   direct + other-tab fan-out, cooldown/authority, latest-only replay, pending replay,
   interruption, metric directions).
3. `observability.md`: 30→31 catalog pin, the new claim counter/labels, received/encoded/frames
   allow-list additions, claim metric directions, and the sixth `Ads` PerfOverlay row with the
   pure frontend counters.
4. `frontend-rendering.md`: lazy `FreeLootboxPanel` chunk, 50-row/27-page 1,340-part disclosure,
   countdown/guest/flag states, consent and confirmation, `setAdInterruption`, donation vs help
   links, accessibility; `containerization.md`/`deployment.md`/`vercel-render-neon.md` record the
   five compose/Vercel/Render values, static assets and owner prerequisites; glossary gains the
   five terms.
5. Docs only: no code/source/UI/backend/compose edit, no commit/push, no tasks/status/index edit;
   verify with lint, the term greps, a relative-link check and the containerized smoke; propose
   the feature-index row in this log for the orchestrator.

What changed & why:
- **`README.md` (AC-31).** Added `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER`,
  `VITE_SUPPORT_URL` and `AD_REWARD_ENABLED` to the configuration table with defaults and exact
  semantics. Added § Rewarded ads and donations (dark by default): the reward and 24 h cap, the
  guest gate, server authority, dark defaults and the fake dev/test provider, the five values
  split into Vercel build-time (`VITE_*`, public) and Render-dashboard runtime
  (`AD_REWARD_ENABLED`), the missing/empty→false rule and non-empty-invalid startup error, the
  Blueprint-recreation consequence, `ads.txt` serving/build gate and the owner seller line, the
  `__tcfapi` consent gate, the six static pages including `/help.html` and its distinct
  `Get help` route, local compose override example, owner prerequisites and the manual real-ad
  verification recipe. Updated the `npm run smoke` row (ads/legal static checks) and the
  `VITE_PERF_OVERLAY` description (ad counters row).
- **`docs/architecture/realtime.md` (AC-31).** New § Rewarded ads claim path: private-to-account
  statement, `AdRewardState`/`Placement.adReward` (account-only, flag-gated, canonical ISO,
  24 h `nextAvailableAt`), `claimAdReward`/`adRewardClaimed` codecs and bounds, pinned error
  precedence, direct-to-claimer plus every-other-account-tab encode-once fan-out (replay
  direct-only), rolling 24 h cooldown and atomic revision-bumping grant, latest-only replay,
  account-scoped pending-claim persistence/replay with `1,2,4,8,16,30 s` backoff and 23 h expiry,
  monotonic merge, `setAdInterruption` and the metric directions.
- **`docs/architecture/observability.md` (AC-31).** Corrected both "exactly 30" pins to **31**;
  added the `cubeclicker_ad_claims_total` catalog row with the exact eight `result` values;
  added `claimAdReward` to the received allow-list and `adRewardClaimed` to the encoded and
  frames-sent allow-lists; documented the claim/encoded/frames count directions, the
  codec-invalid exclusion (existing `type="invalid"` counter) and the no-PII label rule; changed
  the dev overlay to six rows and described the `Ads` row plus the pure frontend counters
  (`menuOpen`, `adRequest`, `breakDone` per status, viewed/dismissed, claim attempt/success/
  cooldown/error).
- **`docs/architecture/frontend-rendering.md` (AC-31).** New § Free-lootbox panel (rewarded ads):
  native toggle and lazy `DeferredFreeLootboxPanel` with `Loading free lootbox…` /
  `Free lootbox could not be loaded.` + `Try again`, the exact disclosure and derived v3 odds,
  the accessible 50-row pagination (27 pages, 1,340 unique ids, last page 40, 11 standard parts
  never looted), countdown semantics (`role="timer"`/`aria-live="off"`, `Math.ceil`), guest
  sign-in and flag-mismatch states, consent→init→confirmation flow with the pinned unavailable
  copies, `setAdInterruption`, one `Support CubeClicker` link per component vs the distinct
  `Get help` → `/help.html` link, static-page delivery, and accessibility. Added the
  `FreeLootboxPanel-<hash>.js` lazy chunk to the expected chunk graph and the deferred-panel
  paragraph.
- **`docs/architecture/vercel-render-neon.md` (AC-31).** New § Rewarded ads and donations (dark
  by default) under Runbook: dashboard-owned `AD_REWARD_ENABLED` (not in `render.yaml`, not in
  the eleven-name guard/nine-name sync, missing/empty→false, invalid→startup error, Blueprint
  recreation defaults off), Vercel-project build-time public values, static `ads.txt`/six-page
  delivery and SPA rewrite exclusion, the build checker, the TCF consent gate, owner
  prerequisites (AdSense/H5, domain, real `ads.txt`, certified CMP, legal review, Vercel
  commercial-plan note) and manual real-ad verification. Recorded that ads add no GitHub
  Environment names, noted `AD_REWARD_ENABLED` under the Render service table, added the static
  checks to the deployed-smoke description/verification commands, and marked the recorded
  `8/8` proof as the historical run that predates the seven new checks (current script: 15).
- **`docs/architecture/deployment.md` (AC-31).** Added the static ads/legal assets bullet
  (`public/` files, `vercel.json` `/ads.txt` + `*.html` rewrite exclusion, nginx `location /`,
  deployed-smoke fetches, placeholder not live configuration) and the rewarded-ads configuration
  bullet (four public build-time Vercel values; dashboard-owned `AD_REWARD_ENABLED` outside the
  guard/sync; missing/empty false; invalid startup error; Blueprint consequence; owner gates;
  compose pass-through; no new service/image/port/secret).
- **`docs/architecture/containerization.md` (AC-31).** Added the five compose pass-through names
  with safe defaults (`AD_REWARD_ENABLED=false`; `VITE_ADS_ENABLED=false`;
  `VITE_ADSENSE_CLIENT=`; `VITE_AD_PROVIDER=fake`; `VITE_SUPPORT_URL=`) and the no-new-service/
  image/port/healthcheck/WebSocket statement with the static assets and smoke checks; added
  `/ads.txt` and the six `.html` pages to the frontend static-delivery table (gzip/cache facts
  from `nginx.conf`).
- **`docs/product/glossary.md` (AC-31).** Added `ad claim`, `ad cooldown`, `ad reward`,
  `free lootbox` and `donation link` in alphabetical order, each with a concrete definition and
  example consistent with the spec (1/1/25 grant, 24 h server cooldown, latest-only replay,
  pending retry, guest gate, HTTPS-only outbound link distinct from `/help.html`).

Decisions:
- No spec-vs-doc conflict required a spec change. The docs state the shipped r3 behavior and the
  v3 catalog figures (1,351 rows / 1,340 lootable / 11 standard; 75/25; 0.1119%/0.0373%); the
  stale 12-part catalog and the old absolute "no coverage exclusions" claim were not propagated.
- The four `VITE_*` ads values are documented as Vercel-project/public build-time configuration
  (or a local shell export), not as GitHub Environment names, because this feature adds no
  deploy-workflow catalog entry; `AD_REWARD_ENABLED` is documented as dashboard-owned on each
  Render service. This matches AC-1/AC-29 and avoids claiming a workflow wiring that does not
  exist.
- The recorded `DEPLOYED SMOKE PASS (8/8 checks)` remains as historical production evidence; the
  new text states the current script prints 15 checks (8 original + `/ads.txt` + six pages) so
  the two are not conflated.
- The build log is the only place the orchestrator-owned `docs/features/README.md` row is
  proposed; the index file itself was not edited.

## Evidence (raw)

### 1. `npm run lint` (repo root) → exit 0

```
> lint
> eslint .

LINT_EXIT:0
```

### 2. Required-term grep matrix over the eight named docs → all 16 terms present

Command (files = number of named docs containing the literal; matches = total literal
occurrences):

```bash
DOCS="README.md docs/architecture/realtime.md docs/architecture/observability.md \
docs/architecture/frontend-rendering.md docs/architecture/vercel-render-neon.md \
docs/architecture/deployment.md docs/architecture/containerization.md docs/product/glossary.md"
for term in VITE_ADS_ENABLED VITE_ADSENSE_CLIENT VITE_AD_PROVIDER VITE_SUPPORT_URL \
AD_REWARD_ENABLED ads.txt /help.html __tcfapi adRewardClaimed claimAdReward \
cubeclicker_ad_claims_total 'free lootbox' 'ad reward' 'ad cooldown' 'ad claim' 'donation link'; do
  printf '%-32s ' "$term"
  printf 'files=%s matches=%s\n' "$(grep -lF -- "$term" $DOCS | wc -l)" "$(grep -oF -- "$term" $DOCS | wc -l)"
done
```

Raw output:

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

### 3. Relative-link check over the eight named docs → all links resolve (exit 0)

An inline Node script collected every relative markdown link (skipping `http(s):`, `mailto:` and
anchors), resolved it against the containing doc's directory and asserted the target exists:

```
CHECKED 8 docs
ALL_RELATIVE_LINKS_RESOLVE
LINKCHECK_EXIT:0
```

### 4. `npm run smoke` (containerized) → `SMOKE PASS (36/36 checks)`

First attempt failed before the script ran with the already-documented host issue:

```
 Container cubeclicker-db-1 Started
 Container cubeclicker-db-1 Waiting
 Container cubeclicker-db-1 Error dependency db failed to start
dependency failed to start: container cubeclicker-db-1 is unhealthy
Error: executing /usr/local/bin/docker-compose ...: exit status 1
SMOKE_EXIT:1
```

This session runs with `oom_score_adj=200`; compose-created containers otherwise default to `0`
and `crun` cannot lower them, so every healthcheck/exec fails (see T13 § Host environment note).
The T13 temporary workaround was reused verbatim and lives entirely outside the repository:
`/tmp/opencode/t13-oom-override.yaml` pins `oom_score_adj: 200` for the existing services,
`/tmp/opencode/bin/podman` injects that file into `podman compose` only, and a temporary podman
API service (`CONTAINERS_CONF=/tmp/opencode/containers-oom.conf`, `oom_score_adj=200`) served the
same socket. The literal `npm run smoke` script was then re-run with that PATH wrapper:

```
> smoke
> podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke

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

Restoration after the run (host only, outside the repository): `podman compose ... down
--remove-orphans` removed the run containers, the temporary API service was stopped, and
`systemctl --user start podman.socket` restored the systemd socket (`podman.socket` active,
`podman info` works). The repository's `compose.yaml`, `compose.smoke.yaml`, both Dockerfiles,
`src/backend/src/server.ts`, `src/frontend/vercel.json` and every source file were not touched by
this task.

### 5. Docs-only scope

No source, UI, backend, compose, Dockerfile, workflow or static-asset edit was made in T14. The
only tracked changes attributable to this task are the eight documentation files above and this
build log. `docs/features/README.md`, `tasks.md` and `status.md` were not edited. No commit and
no push were made (per the T14 constraint).

## Proposed `docs/features/README.md` row (orchestrator-owned — proposal only)

Insert one row after the `production-build-selection` row and before the blank
`States: …` line. The index's columns are `Slug | Title | State | Last updated`.

```diff
 | production-build-selection | Production Build Selection (optional `build_sha`: empty = latest successful `main` build, set = exact SHA) | accepted | 2026-11-27 |
+| rewarded-ads-monetization | Rewarded Ads & Donations (free lootbox ad once per account per 24 h, 1 lootbox + 1 key + 25 coins, donation link, legal/help pages, dark launch) | building | 2026-11-30 |
 
 States: `planning` · `spec_review` · `awaiting_approval` · `building` · `code_review` · `accepted` · `blocked` · `escalated`
```

The state is `building` at T14 (T15 is still open); on acceptance the orchestrator may apply the
row with `accepted` and the acceptance date.

## Acceptance audit

- **AC-31 — Documentation and glossary impact** → **met**:
  - `README.md` documents the five configuration values, the dark default, the
    `AD_REWARD_ENABLED` missing/empty→false rule with the non-empty-invalid startup error, the
    dashboard-owned consequence (including Blueprint recreation defaulting off), the `ads.txt`
    owner action and build gate, and the manual real-ad verification; it also records the six
    static pages and `/help.html`.
  - `docs/architecture/realtime.md` records `Placement.adReward`, `claimAdReward`,
    `adRewardClaimed`, the direct-plus-other-tab fan-out, pending-claim replay and the
    cooldown/authority rules.
  - `docs/architecture/observability.md` records `cubeclicker_ad_claims_total` with its labels,
    the `claimAdReward`/`adRewardClaimed` metric directions, the frontend counters, the
    PerfOverlay `Ads` row and the corrected 31-metric catalog pin.
  - `docs/architecture/frontend-rendering.md` records the lazy free-lootbox panel, the paginated
    1,340-part disclosure, the donation/help links, the consent gate and `setAdInterruption`.
  - `docs/architecture/vercel-render-neon.md` and `deployment.md` record the static
    assets/`ads.txt`/six pages, the Vercel rewrite exclusion, the dashboard-owned
    `AD_REWARD_ENABLED`, the compose env pass-through, the dark launch and the owner
    prerequisites.
  - `docs/architecture/containerization.md` records the five compose env names and the no-new-
    service/port rule.
  - `docs/product/glossary.md` gains `free lootbox`, `ad reward`, `ad cooldown`, `ad claim` and
    `donation link`.
  - The `docs/features/README.md` row is proposed in this build log (diff above) and the index is
    untouched, as required because it is orchestrator-owned.
  - Evidence: `LINT_EXIT:0`; the 16-term grep matrix (all present); the relative-link check
    (`ALL_RELATIVE_LINKS_RESOLVE`, exit 0); `SMOKE PASS (36/36 checks)` including `/ads.txt` and
    all six pages.

- **Task DoD — docs/glossary complete, proposal recorded, smoke still green** → **met**: all
  eight docs updated, the glossary terms are present, the index row is proposed above, and the
  containerized smoke is green 36/36 after the docs pass (no source changed, so the run exercises
  the same build as T13).

## Deviations from spec

None. Documentation-only task; no behavior, config, container or test change. The `VITE_*` ads
values are described as Vercel-project build-time values rather than GitHub Environment names
because AC-29/AC-31 add no deploy-workflow catalog entry; `AD_REWARD_ENABLED` is described as
dashboard-owned on each Render service. The historical 8/8 deployed-smoke proof is retained and
explicitly marked as predating the seven new static checks (current script: 15 checks).

## Notes for T15

- Reuse this log's grep matrix and link check as the docs-pass evidence; no further doc edit is
  needed unless the orchestrator applies the proposed index row.
- T15's full gate still needs `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`
  and (optionally) a final `npm run smoke`; the latter needs the `oom_score_adj=200` workaround in
  this session, exactly as recorded in T13 and above.
- No new coverage exclusion and no container/workflow change were introduced by T14.
