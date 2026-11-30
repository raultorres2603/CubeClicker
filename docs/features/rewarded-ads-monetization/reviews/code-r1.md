---
feature: rewarded-ads-monetization
review: code
iteration: 1
verdict: approved
blocking: 0
nonblocking: 5
reviewed: 2026-11-30
---
# Code Review — r1

## Summary

✅ **approved — 0 blocking, 5 non-blocking.** Every acceptance criterion AC-1…AC-34 is met by
committed implementation plus inspected tests/source and the independently reproduced lint,
typecheck, targeted-test, coverage, build and `ads.txt`-checker evidence. The server claim is a
single atomic conditional write with a persisted rolling 24 h cooldown, latest-only replay,
per-account limiter and direct-plus-other-tab delivery; the frontend persists a claim before
sending, replays the same id on reload/reconnect/online, and never grants optimistically. The
feature is dark by default and no real ad network is contacted in tests or smoke.

Two MINOR findings are backlog: the session attributes *any* error frame to a pending ad claim
(uncorrelated protocol errors), and the observability doc describes repository-failure counter
semantics slightly differently from the implementation. Three INFO notes cover post-commit
orchestrator bookkeeping, success-copy persistence across panel reopen, and owner-only real-ad
manual evidence. None is a spec violation or a core-path gap.

## Acceptance verification

Evidence conventions: backend = `src/backend`, frontend = `src/frontend`; commands were run by
the reviewer unless marked “recorded”. “Recorded” evidence is from the build logs and was
spot-checked against source/tests but not independently re-executed.

| AC | Met? | Evidence |
| --- | --- | --- |
| AC-1 | ✅ | `src/backend/src/game/config.ts:101-116` (missing/empty→false, exact `true/false/1/0`, invalid throws naming the variable); `src/frontend/src/ads/config.ts:76-105,141-152` (dark default, strict `'true'`, client pattern, provider rule, HTTPS-only support URL). `game/config.test.ts` (19 tests) and `ads/config.test.ts` / `provider-selection.test.ts` pass; README config table lines 95-99. |
| AC-2 | ✅ | `src/frontend/src/App.tsx:447-463,698-721` creates no provider and renders no toggle/panel when disabled; `App.test.tsx` dark default asserts no script/consent/init/adBreak/claim; `Hud.test.tsx` keeps the donation link while dark. Reproduced dark build (`ads.txt: ads disabled; placeholder accepted.`). |
| AC-3 | ✅ | Hub gate order `hub.ts:1835-1849`; placement only when `adRewardEnabled === true` (`hub.ts:846-851`); join reads ad state only behind the flag (`hub.ts:1134-1142`). `hub.test.ts:8038-8122` (enabled placement, guest omission, disabled `findAdRewardState` not called, `ad_unavailable`, no state change); `app.test.ts:3055-3182` integration. |
| AC-4 | ✅ | `FreeLootboxToggle.tsx` native button with `aria-expanded`; `DeferredFreeLootboxPanel.tsx:51-101` dynamic import, pinned loading/error copy and retry; `App.tsx:698-721` opens only when eligible. Tests pass; reproduced build shows `FreeLootboxPanel … gzip=3646 initial=false` and a two-file initial closure. |
| AC-5 | ✅ | `parts-v3.ts:427-500` exports `LOOT_WEIGHT`/`deriveLootOdds()`; panel derives 75/25, `0.1119%`/`0.0373%`, `1,340 lootable parts`, 50-row pages, 27 pages/40 last, 11 standard note, exact reward and `No reward if you do not complete the ad.` (`FreeLootboxPanel.tsx:417-430,499-545`). `parts-v3.test.ts` and `FreeLootboxPanel.test.tsx:89-123,629-699` pass. |
| AC-6 | ✅ | `serverRemainingMs`/`formatLootboxCountdown` use `nextAvailableAt − serverTime` and `Math.ceil` (`FreeLootboxPanel.tsx:135-160`); countdown in `role="timer" aria-live="off"`; `FreeLootboxPanel.test.tsx:189-258` pins `24:00:00`, `23:59:59`, disabled `Watch ad`, local decrement. |
| AC-7 | ✅ | Panel mount only records `menuOpen`; consent/init begin inside `startPlacement` (`FreeLootboxPanel.tsx:215-220,300-361`). `FreeLootboxPanel.test.tsx:260-273` and `provider.test.ts` assert no consent/init/script/adBreak on open. |
| AC-8 | ✅ | Guest branch shows `Sign in to claim your free lootbox` + `Sign in`, no `Watch ad` (`FreeLootboxPanel.tsx:397-404`); `App.tsx:718` wires `gate.backToLogin` and keeps the panel open. `FreeLootboxPanel.test.tsx:153-188`; `App.test.tsx` login/guest tests pass. |
| AC-9 | ✅ | Closed union and guarded placement in `ads/provider.ts:29-139`; exact mapping in `fake-provider.ts:90-129`; only `onViewed` claims. `provider.test.ts`, `callback-matrix.test.ts`, `fake-provider.test.ts` pass (callback order and terminal-once). |
| AC-10 | ✅ | `ads/adsense.ts:99-124,160-257`: script only in `init`, exact URL, dev-only `data-adbreak-test`, one `adConfig`, exact `adBreak` shape, `showAdFn` only from confirmation, no npm dependency, no network with injected loader. `adsense.test.ts` passes; build shows the adapter is a runtime string only. |
| AC-11 | ✅ | TCF v2 adapter `ads/consent.ts:132-218` (absent false, `gdprApplies:false` true, non-empty `tcString` + purposes 1/2, timeout/error false, change subscription); panel awaits consent before init (`FreeLootboxPanel.tsx:308-327`) and shows `Ads need your consent to load.` with privacy link. `consent.test.ts`, `FreeLootboxPanel.test.tsx:411-428`, `adsense.test.ts` pass. |
| AC-12 | ✅ | `session.setAdInterruption` freezes `canRun` (`session.ts:764-766,1096-1103`); engine/input/sends gate on `canRun` while `sendAdFrame` ignores it (`session.ts:898-900,1019-1038`); real adapter toggles before/after/done. `session.test.ts:5388-5429`; panel outcome tests:278-410; `adsense.test.ts`. |
| AC-13 | ✅ | Server sends the same encoded `adRewardClaimed` direct + other tabs (`hub.ts:1593-1619,1895-1916`); session clears only a matching id and merges state silently otherwise (`session.ts:1144-1158`); HUD adopts authoritative `economyUpdate`/`customizationUpdate` (`session.ts:1563-1596`). `session.test.ts:5496-5556`, `hub.test.ts:8124-8176`, `Hud.test.tsx`, panel success tests pass. |
| AC-14 | ✅ | Backend/frontend protocol mirrors add `claimAdReward` (1–64), `adRewardClaimed`, `Placement.adReward`, `ad_cooldown`/`ad_unavailable`; canonical ISO round-trip validation (`backend protocol.ts:886-1002`; frontend mirror 890-989); reward bounds. Both `protocol.test.ts` suites (606 + parity) pass; invalid/non-ISO fixtures covered. |
| AC-15 | ✅ | `welcome`/`worldEntered` carry `adReward` for enabled accounts and omit it for guests/disabled (`hub.ts:846-851`); rejoin rebuilds persisted state (`hub.test.ts:8488+`); client adopts on join/reconnect/move (`session.ts:987-1003,1381,1461`); `session.test.ts:5806-5833`. |
| AC-16 | ✅ | One conditional upsert grants `+1/+1/+25`, sets `last_ad_reward_at`/`last_ad_claim_id`, bumps `economy_revision` (`economy-repository.ts:734-752`); hub updates all members, flushes `economyUpdate`, broadcasts `customizationUpdate`, sends `adRewardClaimed` direct + other tabs once (`hub.ts:1895-1916`); failure → `ad_unavailable` (`hub.ts:1867-1883`). Repository tests 1842-2275 (in-memory/mocked PG/live PG) and `hub.test.ts:8124,8355` pass. |
| AC-17 | ✅ | Codec → join → account → flag → rate → repository replay/cooldown/grant order (`hub.ts:2176-2186,1835-1867`); repository classifies replay before cooldown (`economy-repository.ts:257-274`). Precedence matrix `hub.test.ts:8066-8122,8283-8400` asserts exact codes and unchanged state. |
| AC-18 | ✅ | Latest-claim-only classification (`economy-repository.ts:257-274`); conditional upsert refuses same-id/cooldown races (`734-752`); replay direct-only in hub (`1902-1905`); restart/after-later-claim/after-cooldown/concurrent tests `economy-repository.test.ts:1891-1994,2152-2275`, live PG at 2631-2800; `hub.test.ts:8178-8216,8402-8436` (one winner in concurrent different-id claims). |
| AC-19 | ✅ | Fresh success fans out to every joined account connection; replay is direct-only; reconnect reconciles `adReward` then replays the durable claim (`session.ts:1439-1441,1067-1089`); monotonic merge by `lastClaimedAt` (`session.ts:951-980`). `hub.test.ts:8124,8438,8488`; `session.test.ts:5530,5650-5714,5806`; `server-state.test.ts` absolute adoption. |
| AC-20 | ✅ | Cooldown `86_400_000`; PG predicate `last_ad_reward_at <= now − cooldown` (`economy-repository.ts:745-750`), in-memory `nowMs < last + cooldown` (`269`). Exact boundary `economy-repository.test.ts:1955-1975,2701-2760` (86,399,999 reject / 86,400,000 accept); rejected attempts write nothing. |
| AC-21 | ✅ | Per-account true trailing-second limiter before replay/cooldown (`hub.ts:1851-1865`), dropped with the last member (`hub.ts:919-922`); `hub.test.ts:8283-8353` pins the sixth frame `rate_limited`, per-account scope, window reopen, no state change. |
| AC-22 | ✅ | `readSupportUrl` accepts only absolute HTTPS with host (`ads/config.ts:118-129`); `SupportLink.tsx:24-44` re-validates and renders one anchor with `target="_blank" rel="noopener noreferrer"`; HUD and panel each render one. `config.test.ts`, `SupportLink.test.tsx`, `Hud.test.tsx`, `FreeLootboxPanel.test.tsx:123-152`, `App.test.tsx`; link visible while ads are disabled. |
| AC-23 | ✅ | `src/frontend/public/ads.txt` placeholder; `scripts/check-ads-txt.mjs` wired after Vite + bundle budget (`package.json`); Vercel rewrite excludes `/ads.txt` and `*.html` (`vercel.json`). Reproduced three builds: dark pass; enabled+placeholder exit 1 with exact `ads.txt: missing matching seller line for ca-pub-1234567890123456`; disabled+invalid client exit 1 naming `VITE_ADSENSE_CLIENT`. Subprocess/rewrite tests `check-ads-txt.test.ts`, `vercel-config.test.ts` pass. |
| AC-24 | ✅ | All six pages exist under `src/frontend/public` with required headings/links, no `<script>`, help guidance (email/username, approximate time, never password, GitHub Issues contact) and the not-donation notice; panel links privacy/cookies/terms and `Get help` → `/help.html`. `legal-pages.test.ts` passes; T15 smoke (recorded) fetches all six with the pinned `<h1>`; deployed smoke script adds the same checks. |
| AC-25 | ✅ | One new counter `cubeclicker_ad_claims_total` with the closed eight-label set; received type `claimAdReward`; encoded/frame type `adRewardClaimed`; codec-invalid excluded (`hub.ts:2152-2159`); no claim id/PII label. `metrics.test.ts` (42 tests) and hub metric assertions pass; catalog remains 31 metrics. Doc wording nit is F2. |
| AC-26 | ✅ | Pure recorder `ads/metrics.ts` (no I/O/PII), all counter methods and per-status breakDone map; `PerfOverlay` renders a sixth `Ads` row only when supplied and `App` supplies it only behind `VITE_PERF_OVERLAY` (`App.tsx:618-620`; `PerfOverlay.tsx:122-130`). `ads/metrics.test.ts`, `PerfOverlay.test.tsx` pass. |
| AC-27 | ✅ | Reproduced `npm run build`: initial **107,291** / 150,000; three **154,647** / 165,000; total **295,550** / 300,000 B gzip; `FreeLootboxPanel` **3,646 B** lazy (`initial=false`); ceilings unchanged. |
| AC-28 | ✅ | Reproduced coverage ≥80 on all four metrics in both workspaces; no config diff (only `server.ts`/`main.tsx` composition roots); scanned changed test files show no banned matchers/snapshot-only/assertion-free tests. Panel/claim tests use `FakeAdProvider`; adapter tests inject a loader/global; smoke performs byte fetches only. Real-ad fill/view and policy-copy review remain owner manual evidence (F5). |
| AC-29 | ✅ | `git diff HEAD^ -- compose.yaml` is exactly the five env lines; `compose.smoke.yaml`, both Dockerfiles, `server.ts`, `render.yaml` and lockfiles unchanged; no new service/port/image/secret/dependency. `podman compose up` / `npm run smoke` remain the path. README + vercel/deployment/containerization docs record the dashboard-owned flag and Blueprint consequence. |
| AC-30 | ✅ | Native toggle/panel controls, Escape close + focus return, non-modal labelled section, silent countdown, reduced-motion marker, pinned copy (`FreeLootboxToggle.tsx`, `FreeLootboxPanel.tsx:250-266,381-497`); no misleading support/Google-endorsement text. `FreeLootboxToggle.test.tsx`, panel keyboard/reduced-motion tests, CSS tests pass. |
| AC-31 | ✅ | README config/default/ads.txt/manual verification; realtime protocol/fan-out/replay; observability metric/counters; frontend-rendering lazy panel/pagination; vercel/deployment/containerization notes; glossary five terms. Grep verified all required terms present. `docs/features/README.md` remains unmodified; the T14 row proposal is recorded in `build-log-T14.md`. F2 is the only doc-text nit. |
| AC-32 | ✅ | Panel creates the id, session persists synchronously before send (`pending-claim.ts:303-316`; `session.ts:1110-1141`); account-scoped key; reload/reconnect/online replay after welcome; storage failure falls back to memory with warning. `pending-claim.test.ts:241-557`; `session.test.ts:5431-5457,5602-5714`; panel storage-warning test. |
| AC-33 | ✅ | Bounded 1/2/4/8/16/30 s retry on the same id; 23 h expiry; definitive `ad_cooldown`/`bad_message`/`not_authenticated` clear; retryable `ad_unavailable`/`rate_limited`/transient `not_joined`/network keep; server-commit-then-error recovered by replay. `pending-claim.test.ts:195-229,383-507`; `session.test.ts:5459-5494,5558-5600,5715-5777`; repository/hub replay tests. F1 notes the uncorrelated-error edge, not the normal path. |
| AC-34 | ✅ | Account entry only when placement carries `adReward` (`App.tsx:459-463`); mismatch passes `unavailableReason='flag'` and the panel shows `Ad rewards are unavailable right now` with no `Watch ad`; guest still sees the sign-in gate. `App.test.tsx` mismatch tests; `FreeLootboxPanel.test.tsx:485-520`. |

## Findings

| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | MINOR | `src/frontend/src/game/session.ts:1711-1716` | Every `error` frame is routed to `handleAdClaimError` whenever a claim is pending, but protocol errors carry no request correlation. An unrelated `bad_message` (or another definitive code) could clear a durable watched-ad claim and show `Reward not confirmed`; unrelated retryable codes merely reset the retry timer. The normal claim/replay path is correct. | Limit claim-error classification to a claim actually awaiting an acknowledgement (and to claim-relevant codes), or add request correlation; add a regression test that an unrelated `bad_message` while a claim is pending does not clear it. Backlog. | open (non-blocking) |
| F2 | MINOR | `docs/architecture/observability.md:129` | The repository-failure sentence can be read as incrementing `cubeclicker_ad_claims_total{result="unavailable"}`; the implementation and `hub.test.ts:8355-8400` increment `result="error"` (with `unavailable` used for flag-off/no-repository). | Align the doc wording with the implemented mapping (or intentionally change the metric), in a docs follow-up. | open (non-blocking) |
| F3 | INFO | `docs/features/rewarded-ads-monetization/status.md`, `tasks.md` | Post-commit working-tree edits update the review state and tick T15; the committed `tasks.md` still shows T15 `[>]` and committed `status.md` still says `building`. This is orchestrator bookkeeping, not a source defect, but it contradicts the brief's “working tree clean”. | Orchestrator commits the status/task bookkeeping at acceptance (or records it in the review artifact only). | open (non-blocking) |
| F4 | INFO | `src/frontend/src/ui/FreeLootboxPanel.tsx:438-442`; `session.ts:1144-1158` | `adClaim.status` stays `success` after a matching claim, so closing and reopening the panel in the same session renders `Claimed: …` again. This is not an optimistic grant or a duplicate server message, but “exactly once” could be read strictly. | Decide whether per-open success is acceptable; if not, consume/clear the success state on close or on the next open. | open (non-blocking) |
| F5 | INFO | `build-log-T15.md` §10 | Real-ad fill/view, AdSense/H5 approval, custom domain, real `ads.txt` line, CMP/EEA behavior, legal review and `AD_REWARD_ENABLED=true` verification are owner-only manual prerequisites and were not performed. The feature ships dark. | Owner completes the listed external prerequisites and records manual real-ad evidence before enabling ads. | open (non-blocking) |

## Verification performed

All commands were run by the reviewer in the repository root on 2026-11-30 (Node 24, npm
workspaces, dark defaults unless noted).

- `npm run lint` → **exit 0** (`eslint .`, no diagnostics).
- `npm run typecheck` → **exit 0** (both workspaces, `tsc --noEmit`).
- `npm test -w @cubeclicker/backend -- src/game/hub.test.ts src/auth/economy-repository.test.ts src/game/protocol.test.ts src/game/ads.test.ts src/game/config.test.ts src/db/migration-008.test.ts src/observability/metrics.test.ts` → **7 files, 1,057 tests passed**.
- `npm test -w @cubeclicker/frontend -- src/ads src/game/session.test.ts src/game/parts-v3.test.ts src/multiplayer/protocol.test.ts src/multiplayer/server-state.test.ts src/ui/FreeLootboxPanel.test.tsx src/ui/DeferredFreeLootboxPanel.test.tsx src/ui/FreeLootboxToggle.test.tsx src/ui/SupportLink.test.tsx src/ui/Hud.test.tsx src/ui/PerfOverlay.test.tsx src/App.test.tsx src/build src/docs/legal-pages.test.ts` → **26 files, 1,449 tests passed**.
- `npm run coverage` → **exit 0**. Backend **97.07 / 92.49 / 99.66 / 97.07**; frontend **97.41 / 96.75 / 98.61 / 97.41** (statements/branches/functions/lines). `git diff HEAD^ -- src/backend/vitest.config.ts src/frontend/vitest.config.ts` empty; exclusions remain the test patterns plus `src/backend/src/server.ts` and `src/frontend/src/main.tsx`, with `all: true` and 80/80/80/80 thresholds.
- `npm run build` → **exit 0**, dark defaults. `initial files=2 raw=348269 gzip=107291 budget=150000`; `three … gzip=154647 budget=165000`; `total … gzip=295550 budget=300000`; `chunk FreeLootboxPanel … gzip=3646 initial=false`; `Bundle budget OK.`; `ads.txt: ads disabled; placeholder accepted.`
- `VITE_ADS_ENABLED=true VITE_ADSENSE_CLIENT=ca-pub-1234567890123456 npm run build -w @cubeclicker/frontend` → **exit 1**, stderr `ads.txt: missing matching seller line for ca-pub-1234567890123456` after `Bundle budget OK.`
- `VITE_ADS_ENABLED=false VITE_ADSENSE_CLIENT=bad npm run build -w @cubeclicker/frontend` → **exit 1**, stderr `ads.txt: VITE_ADSENSE_CLIENT must match ^ca-pub-\d{16}$; received "bad"`.
- Static/source spot checks: panel lazy import path; `vercel.json` rewrite `/((?!assets/|ads\.txt$|.*\.html$).*)`; `scripts/check-ads-txt.mjs` seller-line/disabled-invalid logic; six legal pages have no `<script>` and contain the required headings/links; smoke scripts fetch `/ads.txt` and the six pages as bytes only and never load the AdSense script.

### Smoke limitation

`npm run smoke` was **not independently re-executed** for this review (per the review brief and
the remaining session limits). The recorded T15 evidence is `SMOKE PASS (36/36 checks)` using the
host `oom_score_adj=200` wrapper documented in T13 §5/T14 §4 (the wrapper is outside the repo and
does not change compose), and T13 records the deployed script at `15/15` checks. I inspected
`tests/e2e/smoke.mjs` and `tests/e2e/deployed-smoke.mjs`: the new checks fetch `/ads.txt` and the
six legal/info pages, assert status/media type/body and never execute page JS or contact an ad
network. Treat the smoke result as **recorded evidence, not independently reproduced**; it is not
the basis of any AC row above that lacks other reproduced or source-level proof.

## Commit and diff audit

- `git show --stat --oneline 3decc68` → **111 files changed, 19,563 insertions(+), 80 deletions(-)**; all paths are the feature's source, tests, static assets, build script, docs, build logs and spec artifacts. Conventional message `feat(rewarded-ads): add daily rewarded ad reward and donation link`; no push.
- `git diff HEAD^ -- compose.yaml` → exactly five added environment lines: backend `AD_REWARD_ENABLED="${AD_REWARD_ENABLED:-false}"`; frontend `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER`, `VITE_SUPPORT_URL` with safe defaults.
- `compose.smoke.yaml`, `src/backend/Dockerfile`, `src/frontend/Dockerfile`, `src/backend/src/server.ts`, `render.yaml`, root/workspace lockfiles and workflow files are unchanged; no new service, port, image, health signal, WebSocket endpoint, secret or npm dependency (`src/frontend/package.json` only adds the checker to the build script).
- No secrets committed; the `ca-pub-1234567890123456` values are documented test/example placeholders. `docs/features/README.md` is unmodified (orchestrator-owned; T14 proposal present).
- Working-tree note: `docs/features/rewarded-ads-monetization/status.md` and `tasks.md` are modified after the commit (review-state/T15 bookkeeping) — see F3. No source/test/spec edits are uncommitted.

## Checklists

| Checklist | Result | Notes |
| --- | --- | --- |
| Security | ✅ | Server-authoritative grant/cooldown; parameterized SQL; no client-supplied amounts/timing; claim id bounded and opaque; no PII in labels/storage; questionably-safe support URL rejected; no dangerous HTML; scripts only after consent; no secrets or new dependency; `noopener noreferrer`; test/smoke ad traffic is fake/injected only. |
| Quality | ✅ | Pure config/odds/claim helpers; single claim store and timer owner; server revision guards; monotonic ad-state merge; deterministic clocks/timers in tests; no dead code or debug leftovers observed; CSS accessibility/reduced motion covered. |
| Testing | ✅ | 1,057 backend + 1,449 frontend targeted tests reproduced; coverage 97.07/92.49/99.66/97.07 and 97.41/96.75/98.61/97.41 with no new exclusions; concrete assertions throughout the inspected feature tests; no banned matchers/snapshot-only/assertion-free tests found in the scanned files; multi-tab/reconnect/precedence/boundary/storage-failure cases present. Smoke not re-run (recorded evidence, stated limitation). |
| Real-time | ✅ | Direct-to-claimer plus other-tab fan-out tested; replay direct-only; claimant receives exactly one message; other tabs merge silently; reconnect reconciles then replays; concurrent claims produce one grant; server remains authoritative. |
| Container/delivery | ✅ | Single-command local path unchanged; env-based config with safe defaults; no secrets in images/compose; provider-neutral images; backend `/ws` unchanged; compose diff only the five env names. |
| Documentation | ✅ (with F2) | README, realtime, observability, frontend-rendering, deployment/vercel/containerization and glossary updated in the same commit; T14 build log complete; feature-index row is a proposal only and remains orchestrator-owned. F2 is a wording follow-up, not missing documentation for changed behavior. |

## Previous round verification

Spec gate history is r1 (12 binding), r2 (3 binding), r3 approved (0 blocking, 11 MINOR).
The r3-approved spec is what this review evaluated; the reviewed implementation matches its
AC-1…AC-34 contract, including the r2/r3 corrections (missing/empty flag false rule, shipped
TCF adapter, no new coverage exclusions, panel/session pending ownership, definitive/retryable
set, exported odds weights, canonical ISO validation, compose pass-through, disabled-state
client validation, fail-closed provider selection).

## Notes / backlog (non-blocking)

- **F1** session error attribution (above) — MINOR; add claim/request correlation or a guard and a regression test.
- **F2** observability repository-failure wording — MINOR docs follow-up.
- **F3** post-commit status/tasks bookkeeping and committed T15 `[>]` — orchestrator to commit at acceptance.
- **F4** success copy remains visible if the panel is closed and reopened in the same session — decide the intended “exactly once” semantics; not an optimistic grant.
- **F5** owner manual evidence (real ad fill/view, AdSense/H5 approval, domain, real `ads.txt`, CMP/EEA, legal review, `AD_REWARD_ENABLED=true`) not performed; feature remains dark.
- Q-4: total bundle headroom is **4,450 B** (295,550 / 300,000) and three-vendor headroom **10,353 B**; the budget was not raised. The orchestrator/user should confirm this measured headroom is accepted before claiming full acceptance.
- `docs/features/README.md`: the T14 diff (state `building` at build time) remains a proposal; the orchestrator applies it at acceptance.
