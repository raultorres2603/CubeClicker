---
feature: rewarded-ads-monetization
review: spec
iteration: 3
verdict: approved
blocking: 0
nonblocking: 11
reviewed: 2026-11-28
---
# Spec Review — r3

## Summary

✅ **Approved.** All three r2 blockers are fixed in the binding text: `AD_REWARD_ENABLED` now has one rule (missing/undefined **and** empty → `false`; non-empty outside `true|false|1|0` → startup error naming the variable), the production consent path ships as a client-side TCF v2 `__tcfapi` adapter with an injected fake global and tests, and every coverage criterion is now “no **new** feature exclusions” with the documented composition-root exclusions retained. The eight r2 consistency items F4–F11 are also resolved. No new blocking contradiction was introduced; the 11 remaining findings are MINOR wording/evidence cleanups that do not change behavior or acceptance. **All 3 r2 blockers and the 8 consistency items are resolved, and every AC-1…AC-34 is binary-testable and mapped to at least one task.**

## r2 blocking-fix verification

| Finding | Status | Evidence |
| --- | --- | --- |
| **r2-F1** `AD_REWARD_ENABLED` empty vs missing | **fixed** | `spec.md:32` (AC-1) and `spec.md:75` (AC-29) pin missing/undefined **and** empty → false, non-empty outside `true|false|1|0` → startup error; `plan.md:40,345,361` and `tasks.md:51,287` say the same; `tasks.md:55` (T1) asserts `'' → false`, missing → false, `'yes' → throw` naming `AD_REWARD_ENABLED`. No “empty fails startup” wording remains in spec/plan/tasks. T15 (`plan.md:497`, `tasks.md:268-269`) runs `npm test` (which includes T1’s matrix) and has no contradictory assertion; it does not restate the matrix, which is an INFO note only. |
| **r2-F2** production CMP gate missing | **fixed** | `spec.md:48` (AC-11) defines the shipped client-side TCF v2 gate over `window.__tcfapi` (`ping`/`getTCData`/`addEventListener`; absent → false; `gdprApplies === false` → true; otherwise non-empty `tcString` + purposes 1/2, personalized 3/4; timeout/error → false; consent-change events). `plan.md:31,310`, `tasks.md:142` and T7’s verify (`tasks.md:146`) require the adapter and an injected fake `window.__tcfapi` with absent/denied/accepted/gdpr-false/change/timeout cases; no backend secret or new config is added. `spec.md:32` (AC-1) is consistent: the adapter ships, so the owner configures the certified CMP plus the five values without writing code. |
| **r2-F3** absolute “no coverage exclusions” | **fixed** | `spec.md:74` (AC-28) and `spec.md:126` say “no **new** feature coverage exclusions” and retain the existing documented composition-root exclusions (`src/backend/src/server.ts`, `src/frontend/src/main.tsx`); `plan.md:377,499` and every task coverage line (`tasks.md:56,72,87,102,117,132,147,163,178,194,209,226,269,295`) say the same. The only remaining “no exclusions” text is the historical `research.md:305` (MINOR backlog, acknowledged in `status.md:32`). |

## r2 nonblocking-fix verification (F4–F11)

| Finding | Status | Evidence |
| --- | --- | --- |
| F4 pending-claim ownership | **fixed** | `spec.md:80` (AC-32): the panel creates the id and calls the session; the session persists **before** sending. `plan.md:325`, `tasks.md:158` (T8) and `tasks.md:189` (T10) align; T10’s verify names session-level persistence/replay (`tasks.md:193`). |
| F5 definitive vs retryable set | **fixed** | `spec.md:81` (AC-33) enumerates definitive (`ad_cooldown`, `bad_message`, `not_authenticated`) and retryable (`ad_unavailable`, `rate_limited`, transient `not_joined`, network); `tasks.md:158` (T8) and `tasks.md:193` (T10) cover the same set. (A plan-copy nuance for the `ad_cooldown` notice is N6 below, not a blocker.) |
| F6 odds export and ownership | **fixed** | `spec.md:39` (AC-5) derives 75/25 and per-part 0.1119%/0.0373% from exported `LOOT_WEIGHT`/`deriveLootOdds()` over `PART_CATALOG_V3`, not hard-coded; `plan.md:112` and `tasks.md:171,173` add `src/frontend/src/game/parts-v3.ts` + `parts-v3.test.ts` to T9’s exclusive `files_owned`. No other task owns those files. (AC-5’s evidence line omission is N10.) |
| F7 `unavailableReason` and three copies | **fixed** | `spec.md:48` (consent copy), `spec.md:49` (script copy; union `'consent' | 'script' | 'flag'`), `spec.md:82` (flag copy) and `plan.md:293` pin the three exact strings; `tasks.md:173` (T9) and `tasks.md:208` (T11) test them and never render `Watch ad` in an unavailable state. |
| F8 strict canonical ISO | **fixed** | `spec.md:54` (AC-14), `plan.md:267` and `tasks.md:66,70,71` (T2) pin `new Date(value).toISOString() === value` and reject `11/28/2026` and date-only strings as `bad_message`. |
| F9 compose env pass-through | **fixed** | `spec.md:75` (AC-29), `plan.md:53,363`, `tasks.md:220,224` (T12) and `tasks.md:273` (T15) pass the five names with safe defaults (`AD_REWARD_ENABLED=false`, `VITE_ADS_ENABLED=false`, `VITE_ADSENSE_CLIENT=`, `VITE_AD_PROVIDER=fake`, `VITE_SUPPORT_URL=`) to the existing services; no new service/port/image. (T15’s diff wording is N7.) |
| F10 disabled-state client validation | **fixed** | `spec.md:66` (AC-23), `plan.md:51`, `tasks.md:220,223` (T12) and `tasks.md:272` (T15) require the checker to validate a non-empty `VITE_ADSENSE_CLIENT` even when ads are disabled, exit 1 naming the variable, and add a subprocess case. (The §8 summary omission is N3.) |
| F11 research header | **fixed** | `research.md:1-12` is now “historical pre-spec checkpoint”, revision 2, and the stale “no spec/plan/tasks exists” statement is gone. The remaining historical `research.md:305` “no exclusions” line is MINOR backlog (N11). |

## Findings

| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| N1 | MINOR | `plan.md:14` | The plan still says “This plan implements `spec.md` revision 2 (AC-1…AC-34)”, while the spec/plan/tasks are revision 3 and the r3 banner above it lists the r3 changes. | Change the reference to revision 3 in the docs/build pass. | open |
| N2 | MINOR | `plan.md:101` | The `consent.ts` file-inventory row says “Consent gate interface, unconfigured/fake gates” and omits the shipped production TCF `__tcfapi` adapter that plan §2/§6 (`plan.md:31,310`) and T7 (`tasks.md:142`) require. | Update the inventory description to name the client-side TCF adapter. | open |
| N3 | MINOR | `plan.md:357` | The §8 checker summary says ads-disabled “accepts a comment-only placeholder … exits 0” without restating F10’s disabled invalid-client branch; AC-23 (`spec.md:66`), `plan.md:51` and T12 (`tasks.md:220,223`) do require it. | Add the disabled invalid-client branch (exit 1 naming `VITE_ADSENSE_CLIENT`) to the §8 summary. | open |
| N4 | MINOR | `spec.md:124` | The testing-strategy parenthetical for `ads/consent.test.ts` says only “(gate order, denial)” and omits the TCF absent/accepted/gdpr-false/change/timeout matrix that AC-11 and T7 require. | Align the parenthetical with `tasks.md:146` and `plan.md:375`. | open |
| N5 | MINOR | `spec.md:54` | AC-14’s retained-error-code sentence lists `not_authenticated`, `bad_message` and `rate_limited` but omits `not_joined`, which AC-17 (`spec.md:57`) and `plan.md:268` use. | Add `not_joined` to the retained list. | open |
| N6 | MINOR | `plan.md:329` | For a definitive `ad_cooldown`, plan §6 says “set cooldown and show `Get help`”, while AC-33 (`spec.md:81`) requires the same `Reward not confirmed` notice for all definitive rejections, including `ad_cooldown` (plus the cooldown, not a success toast). | Clarify the `ad_cooldown` state/copy so the panel shows the `Reward not confirmed` notice + `Get help` and the cooldown. | open |
| N7 | MINOR | `plan.md:497`, `tasks.md:273` | T15 says “`git diff` limited to the five `compose.yaml` env lines”, which reads as a whole-repository diff even though the feature necessarily changes many allowed files; AC-29’s evidence (`spec.md:75`) says “plus allowed files”. | Reword to “container diff: the `compose.yaml` diff limited to the five env lines” (and keep the unchanged files check). | open |
| N8 | MINOR | `spec.md:32` | AC-1 calls `VITE_SUPPORT_URL` one of the “five configuration values” required to turn ads on, while AC-22 (`spec.md:65`) and Q-2 make it optional (hidden when unset). | Clarify “five configuration surfaces; the support URL is optional”. | open |
| N9 | MINOR | `spec.md:48` | AC-11 pins “timeout → false” but not a timeout duration/constant, so the fake-timer test needs the implementation constant; this is testable but not deterministic from the spec alone. | Pin e.g. `AD_CONSENT_TIMEOUT_MS = 3000` in plan/T7, or state that the test uses the exported implementation constant. | open |
| N10 | MINOR | `spec.md:39` | AC-5’s evidence line lists only `src/frontend/src/ui/FreeLootboxPanel.test.tsx`, while the AC also requires the `parts-v3.test.ts` recomputation. | Add `src/frontend/src/game/parts-v3.test.ts` to AC-5’s evidence list. | open |
| N11 | MINOR | `research.md:305` | The historical research document still says “no exclusions” in its coverage bullet, contrary to the retained composition-root exclusions; `status.md:32` already records it as docs-pass backlog. | Align the historical bullet in the docs pass. | open |

## Plan/tasks checklist

| Area | Result | Notes |
| --- | --- | --- |
| AC-1…AC-34 mapped to tasks | ✅ | All 34 appear in T1–T15 AC coverage (`tasks.md:50-263`); AC-27 is only named in T15’s coverage line but T9/T11 verify the bundle/lazy chunk and T15 runs the build/budget. |
| Dependency graph acyclic | ✅ | `T1→T2`; `T1,T3→T4`; `T1,T2,T4,T5→T6`; `T2,T7,T8→T9`; `T2,T8→T10`; `T7,T8,T9,T10→T11`; `T12→T13`; `T1..T13→T14`; `T14→T15`; all prerequisites are earlier. |
| `files_owned` exclusive | ✅ | No duplicate paths across T1–T15; `parts-v3.ts`, protocol mirrors, hub, session, App, CSS, `package.json`, `vercel.json`, `compose.yaml` and both metrics modules are single-owner. |
| `[P]` batches safe | ✅ | Ready sets 1–3 are three disjoint tasks each; set 4 is `[seq]` T9 + `[P]` T10; set 5 is `[seq]` T11 + `[P]` T13; no shared-file contact. |
| Concrete verify evidence | ✅ | T1–T15 each have commands/assertions; T12 includes the checker subprocess and negative build; T13 smoke; T15 full gate. |
| T15 full gate | ✅ | Lint, typecheck, tests, coverage, build, bundle budget, smoke, checker negative cases, container diff and docs grep (`tasks.md:266-275`; plan summary `plan.md:497-499`); docs grep is explicit in tasks T15. |
| No real ad network in CI | ✅ | Fake provider/injected loader in T7–T11; T13/T15 smoke checks static assets only; AC-28 records manual real-ad evidence as owner-owned. |
| Migration 008 | ✅ | Idempotent nullable `last_ad_reward_at`/`last_ad_claim_id`; schema.sql/contract/bootstrap/migration-list tests updated together (T3); atomic SQL matches the existing `user_economy` columns. |
| Pending TTL vs 24 h cooldown | ✅ | 23 h client retry/expiry < 24 h server cooldown; client timestamps never decide eligibility (`spec.md:81,109`; `plan.md:230`). |
| Direct + other-tab fan-out | ✅ | Fresh success direct to claimer, same encoded frame to other joined account connections, replay direct-only (`spec.md:56,58,59`; `plan.md:273-275`). |
| Replay latest-only | ✅ | Only `last_ad_claim_id` replayable, no second grant/revision change, older id gets cooldown while active and is fresh after expiry (`spec.md:58`; `plan.md:227-229`; T4). |
| Donation vs help terminology | ✅ | `Support CubeClicker` donation link and `Get help`/`Reward not confirmed` `/help.html` route are distinct (`spec.md:65,81`; `plan.md:329-330`). |
| `/help.html` | ✅ | T12 owns the static page; T9 links it; T13 smoke-checks it; T14 documents it; no script/PII (N6 is only the `ad_cooldown` copy nuance). |
| 1,340-part pagination | ✅ | 50 rows/page, 27 pages, last page 40, 1,340 unique ids, 11 standard owned/never looted (`spec.md:39`). |
| 25 coins | ✅ | `AD_REWARD_COINS=25` consistent in the summary, AC-5/13, T1, T4 and Q-1; Q-1 remains owner-gated. |
| Scope discipline | ✅ | No shop/subscription/paid cosmetics/paid lootboxes/display/interstitial/mediation; no new service/container/image/port/npm dependency; no server-side verification claim. |
| Policy | ✅ | Odds and all-parts disclosure, opt-in, dismissible, exact reward/no-reward copy, `Ad` label, no Google endorsement, general-audience/consent posture. |
| Containerization contract | ✅ | Existing services only; five compose env names with safe defaults; `compose.smoke.yaml`, Dockerfiles and `server.ts` unchanged; `podman compose up`/`npm run smoke` remain the local path; no new secret. |

## Checklist results

| Area | Result | Notes |
| --- | --- | --- |
| Completeness | ✅ | The r2 CMP gap is closed by the shipped TCF adapter; the request’s ads + donation scope, guest gate, daily cap and dark launch are covered; no scope invented. |
| Testability | ✅ | Every AC names concrete strings/counts/commands; the MINOR wording/evidence gaps (N1–N11) do not leave an AC unverifiable. |
| Boundaries | ✅ | Always/Ask-first/Never tiers are present and cover server authority, consent, pending claims, no shop/payments and no real ads in CI. |
| Dependency graph | ✅ | Acyclic, prerequisites earlier, every AC mapped, tasks single-session sized. |
| Parallel safety | ✅ | Exclusive `files_owned`; max three per batch; no `[P]` task touches a shared protocol/hub/session/App/CSS/package/vercel/compose/schema/metrics file. |
| Security | ✅ | No web SSV documented honestly; atomic conditional write; account/flag/cooldown/rate/ID bounds; parameterized SQL; no new secret; opaque account-scoped pending claim; no PII labels/logs. |
| Testing | ✅ | Unit + integration + E2E tiers; `npm run coverage` ≥80% statements/branches/functions/lines per workspace; no new feature exclusions; concrete assertions; fake provider and injected loader. |
| Consistency | ✅ | No blocking contradiction; N1–N11 are stale cross-references, a file-inventory summary, one copy nuance and evidence-line omissions. |
| Real-time | ✅ | Connection lifecycle, reconnect, multi-tab one-cooldown, direct-plus-other-tab fan-out, server-authoritative state and pending replay are pinned. |
| Containers | ✅ | No new service/image/port/WebSocket endpoint/secret; compose env pass-through only; provider-neutral images unchanged; WS endpoint unchanged. |
| Documentation | ✅ | AC-31/T14 cover README, realtime/observability/frontend-rendering/vercel-render-neon/deployment/containerization, glossary and the orchestrator-owned index proposal; N1/N11 are docs-pass cleanups. |
| Scope discipline | ✅ | Rewarded ads + one donation link only; no shop/subscription/paid items/display/interstitial/mediation; no new dependency/service. |
| Policy | ✅ | Odds disclosure, opt-in, dismissible, no misleading support copy, no Google endorsement, general-audience/consent posture. |
| Economy balance | ✅ | Deterministic +1/+1/+25 grant; unopened lootbox keeps the v3 random draw; Q-1 remains owner-gated. |

## Approval conditions / backlog

- **No blocking conditions.** The spec/plan/tasks are approved for the build gate.
- **Owner checkpoints before build:** Q-1 (`AD_REWARD_COINS = 25` vs 10/50) before T1’s constant/copy work; Q-4 (≈4 KB bundle headroom) measured before T9/T11; Q-3 (CMP), Q-5 (AdSense/domain/real `ads.txt`) and Q-6 (legal review) before real ads. The feature remains dark until these are recorded.
- **Docs/build pass:** fix N1–N11 (stale plan cross-reference, consent inventory/summary, §8 checker branch, § Testing parenthetical, AC-14 `not_joined`, `ad_cooldown` notice, T15 diff wording, AC-1 support-URL wording, consent timeout constant, AC-5 evidence line, historical research bullet). None changes a fixed decision, config value, protocol, cooldown, fan-out, replay, migration or AC outcome.
- **INFO:** T15 does not restate the `AD_REWARD_ENABLED='' → false`/`'yes' → throw` matrix; T1 asserts it and T15’s `npm test` includes it, so there is no contradictory assertion. AC-27’s coverage line names only T15, but T9/T11 verify the bundle/lazy chunk.

## Verdict rationale

`approved`: all three r2 blockers are genuinely fixed in the binding artifacts (one `AD_REWARD_ENABLED` rule with the exact test matrix; a shipped, testable TCF `__tcfapi` adapter with no backend secret; “no new feature coverage exclusions” with the documented composition-root exclusions retained), and the eight r2 consistency items F4–F11 are resolved. The remaining 11 findings are MINOR wording/evidence cleanups (N1–N11) that do not introduce a blocking contradiction or make any AC unverifiable. Every AC-1…AC-34 is binary-testable and mapped to at least one task; the dependency graph is acyclic, `files_owned` is exclusive, the `[P]` batches are safe, and T15’s gate covers lint/typecheck/tests/coverage/build/bundle/smoke/checker/container-diff/docs with no real ad network. The feature is ready to build dark after the owner checkpoints.
