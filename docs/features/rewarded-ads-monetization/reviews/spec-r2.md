---
feature: rewarded-ads-monetization
review: spec
iteration: 2
verdict: changes_requested
blocking: 3
nonblocking: 8
reviewed: 2026-11-28
---
# Spec Review — r2

## Summary

❌ **Changes requested.** The r1 core findings are substantively fixed in the text: the durable pending claim (AC-32/AC-33), `AuthGate.backToLogin`, the closed `AdBreakStatus`/callback matrix, direct-plus-other-tab delivery, latest-only replay, truthful `economy_revision` wording, `setAdInterruption`, the wired `ads.txt` build gate, provider selection, the corrected supersession, the audience section and flag coupling all have concrete AC/test/task coverage, and the referenced APIs exist in the current repo (`AuthGate.backToLogin` at `src/frontend/src/App.tsx:222,297`, `applyEconomySnapshot` at `src/backend/src/game/hub.ts:1353`, migration 007 → 008, catalog 30 → 31). However, the revision introduced three blocking inconsistencies: an `AD_REWARD_ENABLED` empty-vs-missing contradiction, no production CMP consent gate despite the “five values / no source change” enablement claim, and a “no coverage exclusions” acceptance criterion that the existing justified composition-root exclusions make false. The remaining findings are MINOR/INFO backlog.

## r1 disposition verification

| Finding | r1 severity | Status | Evidence |
| --- | --- | --- | --- |
| F1 durable pending claim | BLOCKER | resolved | AC-32/AC-33, plan §4/§6, T8/T10; same-id replay, reload/reconnect/online replay, 23 h expiry, after-commit replay and tests are all named. One residual error-set gap is F5 below. |
| F2 `AuthGate.backToLogin()` | MAJOR | resolved | AC-8 now uses `backToLogin`; the method exists at `src/frontend/src/App.tsx:222,297`; the old `openMenu` is gone. |
| F3 `AdBreakStatus`/callback matrix | MAJOR | resolved | AC-9 defines the closed union including `viewed`/`dismissed`, the exact order, the single `onViewed` claim trigger, script failure and the full fake-mode map; `callback-matrix.test.ts` is in T7. |
| F4 direct result + other-tab fan-out | MAJOR | resolved | AC-13/AC-16/AC-19 and plan §5 pin direct-to-claimer plus the same encoded frame to other joined account connections; replay is direct-only; claimant/other-tab tests are in T6/T10. |
| F5 latest-only replay scope | MAJOR | resolved | AC-18 + plan §4 pin replay only while the id equals `last_ad_claim_id`, after-later-claim/after-cooldown/restart behaviour, a fresh id per attempt; T4 covers these. |
| F6 truthful economy wording | MAJOR | resolved | AC-19 and § Real-time impact now say the server guard orders writes / `applyEconomySnapshot` rejects stale server snapshots and the client adopts absolute totals; `hub.ts:1353` and `session.ts` `handleEconomyUpdate` verify the claim. |
| F7 interruption contract | MAJOR | resolved | AC-12 + plan §6 pin synchronous `session.setAdInterruption`, `canRun` freezing, claim-only outbound, `adInterrupted` snapshot, ownership and the audio no-op; T10. |
| F8 wired `ads.txt` build gate | MAJOR | resolved | AC-23 + plan §8 name `scripts/check-ads-txt.mjs`, the exact build chain, failure text/exit, subprocess test and recorded failing build; T12. |
| F9 `VITE_AD_PROVIDER` | MAJOR | resolved | AC-1/AC-9/AC-10 and plan §6 pin the fake dev/test default and explicit `adsense` production opt-in; T7. |
| F10 corrected supersession | MAJOR | resolved | The supersession table now allows rewarded ads + one outbound donation link while retaining no shop/subscription/paid cosmetics/paid lootboxes/currency sales/payment processing. |
| F11 audience/consent/age section | MAJOR | resolved | § Audience, consent and age posture states general-audience/not-child-directed, consent-only personalization, EEA/UK/CH certified CMP, COPPA/GDPR-K posture and legal review; linked from AC-11 and Q-3/Q-6. |
| F12 flag mismatch fail-closed | MAJOR | resolved | AC-34 gates the account entry on the server `adReward` and pins the no-`Watch ad` unavailable state; T9/T11 cover it. |
| F13 deferred-import copy | MINOR | resolved | AC-4 pins `Free lootbox could not be loaded.` and `Try again`. |
| F14 paginated 1,340 list | MINOR | resolved | AC-5 pins 50 rows/page, 27 pages, last page 40 and exactly 1,340 unique ids. |
| F15 countdown live region | MINOR | resolved | AC-30 scopes `role="status"` and puts the countdown in `role="timer"`/`aria-live="off"`. |
| F16 donation “one” | MINOR | resolved | AC-22 defines one destination, one link per component, no duplicate. |
| F17 countdown rounding | MINOR | resolved | AC-6 pins `Math.ceil`, the `24:00:00` controlled test and the `23:59:59` first-frame tolerance. |
| F18 rejection precedence | MINOR | resolved | AC-17/AC-21 pin codec → join → account → flag → rate limit → replay → cooldown → grant and the matrix. |
| F19 metric labels | MINOR | resolved | AC-25 adds `unauthenticated`/`not_joined`/`error` and excludes codec-invalid claims under the existing invalid counter. |
| F20 fake-provider rule | MINOR | resolved | AC-28 now separates panel/claim tests (fake provider) from adapter tests (injected loader/global, no network). |
| F21 dashboard-owned deployment | MINOR | **partially resolved — see F1** | The dashboard-owned/nine-name/eleven-name and Blueprint-recreation parts are correct (verified against `README.md:208,346-352`), but the new “missing/empty reads false” wording directly contradicts AC-1/T1’s “empty fails startup”. |
| F22 glossary/index/containerization | MINOR | resolved | AC-31 adds the glossary terms, the builder-proposes/orchestrator-applies index process and the conditional containerization env note. |

## Findings

| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | **MAJOR** | `spec.md:32` (AC-1), `spec.md:75` (AC-29), `plan.md:341,357`, `tasks.md:51` (T1) | `AD_REWARD_ENABLED` has two incompatible rules. AC-1/T1 say an **empty** value fails startup naming the variable; AC-29 and plan §7/§8 say a **missing/empty** value reads false. A builder cannot satisfy both; the T1 and T15 tests will assert opposite outcomes for `AD_REWARD_ENABLED=''`, and the Render-dashboard empty-value behavior is undefined. | Pin one rule. Recommended: `undefined`/missing and empty string read **false** (safe dashboard default, matching F21), while a non-empty value other than `true` / `false` / `1` / `0` fails startup naming `AD_REWARD_ENABLED`. Update AC-1, T1, plan §7/§8, T15 and the config test matrix (`'' → false`, `'yes' → throw`). If empty must fail instead, change AC-29/plan and document the Render outage consequence. | open |
| F2 | **MAJOR** | `spec.md:32` (AC-1), `spec.md:48` (AC-11), `spec.md:153` (Q-3); `plan.md:31,100,142,502`; `tasks.md:142` (T7) | The production consent path is not implemented or testable. AC-11 calls the production gate the “owner-configured Google-certified CMP adapter”, but `consent.ts` is scoped as “unconfigured/fake gates” only; T7 delivers “unconfigured false; fake gate”, and Q-3 calls the CMP adapter/integration an owner action. With `VITE_ADS_ENABLED=true` the only production path resolves `false`, so AC-1’s “turning ads on requires only the five configuration values … (no source change)” is false, and AC-11’s production gate has no code/test. | Add a concrete client-side CMP gate to T7 — e.g. a TCF `__tcfapi` (`ping`/`getTCData`/`addEventListener`) or Google CMP adapter — with an injected fake global in `consent.test.ts`, no backend secret and no new config value. Alternatively, explicitly state that real ads also require an owner-supplied CMP adapter code change, add it to Q-3/owner actions, and soften AC-1’s “no source change” claim. | open |
| F3 | **MAJOR** | `spec.md:74` (AC-28), `spec.md:126`; `plan.md:490` (T15); `src/backend/vitest.config.ts`, `src/frontend/vitest.config.ts` | “No coverage exclusions” is factually false against the repository baseline: the backend excludes `src/server.ts` and the frontend excludes `src/main.tsx` as justified composition roots. AC-28/T15 therefore cannot be verified as written; a builder who removes those exclusions breaks the accepted composition-root coverage, and a builder who keeps them fails the literal criterion. | Reword to “no **new** feature exclusions; the existing documented composition-root exclusions (`src/backend/src/server.ts`, `src/frontend/src/main.tsx`) remain”, or list and justify them in AC-28. Update T15’s evidence line accordingly. | open |
| F4 | MINOR | `spec.md:80` (AC-32); `plan.md:308,322`; `tasks.md:173,189` | The spec says the **panel** generates, persists and sends the pending claim; the plan/T9 say the panel is presentation-only and the **session** persists/sends. The behaviour is the same but the owner is contradictory, which risks duplicate implementation or a test that cannot find the persistence seam. | Reword AC-32 to “the panel’s `onViewed` creates the claim id and calls the session; the session persists … before sending”. Add the session-level test to AC-32 evidence. | open |
| F5 | MINOR | `spec.md:81` (AC-33); `plan.md:325`; `tasks.md:193` (T10) | The pending-claim error set is incomplete: `ad_cooldown` and `bad_message` clear; `ad_unavailable`/`rate_limited`/network keep; `not_authenticated` and `not_joined` are not classified. AC-33 says “any other definitive rejection” clears, so a session-expired claim could retry for 23 h instead of showing the `Get help` notice. | Enumerate the closed set: definitive (`ad_cooldown`, `bad_message`, `not_authenticated`) clear with the notice; retryable (`ad_unavailable`, `rate_limited`, transient `not_joined`/network) keep. Add the case to T10. | open |
| F6 | MINOR | `spec.md:39` (AC-5); `plan.md:446` (T9); `tasks.md:171` (T9); `src/frontend/src/game/parts-v3.ts:421` | AC-5 requires the aggregate/per-part odds to be “computed from the mirrored `PART_CATALOG_V3` weights, not hard-coded”, but the frontend weight table `LOOT_WEIGHT` is private and `parts-v3.ts` is not in T9’s `files_owned`. T9 cannot export it without violating `files_owned`; hard-coding 3:1 in the panel would fail the stated requirement. | Export `LOOT_WEIGHT`/a `deriveLootOdds()` helper from `parts-v3.ts` and add that file to T9’s ownership (or T7), or change AC-5 to derive from the catalog rarity counts plus the pinned 3:1 rule and test that exact computation. | open |
| F7 | MINOR | `plan.md:287-298` (state table); `spec.md:48,49,82` (AC-11/AC-12/AC-34) | A single `unavailable` state covers consent denial, init/script failure and the backend-flag mismatch, but the ACs pin three different strings: `Ads need your consent to load.`, `Ads are unavailable.` and `Ad rewards are unavailable right now`. A builder following the state table can render the wrong copy and fail the AC. | Add an `unavailableReason` (or three named states) and pin the exact copy per entry: consent denial → AC-11 string; script/init failure → AC-12 string; missing `adReward`/flag mismatch → AC-34 string; no `Watch ad` in all three. | open |
| F8 | MINOR | `spec.md:54` (AC-14); `plan.md:263` | AC-14 requires ISO-8601 strings, but the plan’s codec bound is “a string accepted by `Date.parse`”, which accepts non-ISO forms such as `11/28/2026` or a date-only string. The “invalid ISO string is `bad_message`” case is not pinned tightly enough for a deterministic codec test. | Pin a strict ISO-8601 parse (regex/round-trip or an equivalent helper) or explicitly state that `Date.parse` acceptance is the intended validation; add a non-ISO rejection fixture. | open |
| F9 | MINOR | `compose.yaml:49-69,84-87`; `spec.md:32,75` (AC-1/AC-29); `plan.md:357` | The new environment names are not passed to the local containers: the backend env omits `AD_REWARD_ENABLED` and the frontend env omits `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER` and `VITE_SUPPORT_URL`. `podman compose up` therefore cannot enable even the fake panel, while AC-1 says enablement is configuration-only and AC-29/T15 require `compose.yaml` unchanged. | Add the five names with safe defaults to the existing compose services (no new service/port/image), or document a user-owned compose override and change AC-29/T15’s “compose unchanged” claim accordingly. | open |
| F10 | MINOR | `spec.md:32` (AC-1); `plan.md:351-355` (checker) | When ads are disabled, the checker accepts a comment-only `ads.txt` without validating a non-empty `VITE_ADSENSE_CLIENT`. A dark build with a stray invalid/placeholder client can therefore pass the build and then throw in `loadAdsConfig` at runtime, contrary to AC-1’s “must match whenever non-empty” and the dark-build safety goal. | Validate `VITE_ADSENSE_CLIENT` whenever it is non-empty in the checker (even when ads are disabled), failing with the variable name; add a subprocess case. | open |
| F11 | MINOR | `research.md:12` | The research header still says “No `spec.md`, `plan.md` or `tasks.md` exists yet; no ad provider, reward, cooldown or guest policy is decided”, which contradicts the completed planning package. | Mark the document as a historical pre-spec checkpoint and remove the stale absence statement. | open |

## Plan/tasks verification

| Area | Result | Notes |
| --- | --- | --- |
| Architecture against the current repo | ✅ | No invented API: `AuthGate.backToLogin` (`App.tsx:222,297`), `applyEconomySnapshot` (`hub.ts:1353`), `not_joined`/`not_authenticated` (`protocol.ts:244-252`), migration 007 as the latest (`src/backend/src/db/migrations/`), the 30-entry metrics catalog, `canRun` (`session.ts:629`), the `PerfOverlay` five-row pattern and the `DeferredSpaceshipCustomizationPanel` dynamic-import pattern all exist. The production CMP adapter is the exception (F2). |
| Migration 008 | ✅ | Two nullable columns on `user_economy`; `INSERT … ON CONFLICT … DO UPDATE … WHERE` commits grant + `last_ad_reward_at` + `last_ad_claim_id` + `economy_revision` in one statement; exact 86,399,999/86,400,000 boundary (`<=`); same-id replay; concurrent different-id claims resolve to one grant/one cooldown; schema.sql/schema-contract/bootstrap/migration-list tests are all in T3/T4. No race found. |
| Protocol | ✅ | `claimAdReward`/`adRewardClaimed`/`AdRewardState`/`Placement.adReward`; 1–64 `claimId`; non-negative integer lootboxes/keys, finite non-negative coins; precedence; direct + other-tab fan-out; both mirrors; metrics labels are consistent. ISO validation needs F8. |
| Frontend state machine | ⚠️ | All required states, pending-claim lifecycle, reconnect/reload/online replay, consent-before-init, fake/real selection, `setAdInterruption`, flag mismatch, donation link, paginated disclosure and `/help.html` are present. F4 (owner), F7 (unavailable copy) and F9 (local env) remain. |
| Backend | ✅ | Flag kill switch, guest rejection, per-account 5/s limit, atomic claim, latest-only replay, direct + other-tab send, reconnect placement, no-grant errors and metrics/logging are all specified. F1 (empty rule) remains. |
| Build/deploy | ⚠️ | Checker invocation, Vercel rewrite, static pages, dashboard-owned `AD_REWARD_ENABLED`, no new service/container/dependency and the smoke/checker tests are present. F3 (coverage wording), F9 (compose env) and F10 (client validation) remain. |
| Tasks T1–T15 | ✅ | Dependencies are acyclic (`T1→T2`, `T1,T3→T4`, `T1,T2,T4,T5→T6`, `T2,T7,T8→T9`, `T2,T8→T10`, `T7,T8,T9,T10→T11`, `T12→T13`, `T1..T13→T14`, `T14→T15`); `files_owned` are exclusive across all 15 tasks; batches are capped at 3 with no shared-file contact; every AC-1..AC-34 is mapped; every task has concrete verify commands; T15 runs lint/typecheck, tests, coverage, build, bundle, smoke, checker, container-diff and docs; T14 covers the glossary and the proposed `docs/features/README.md` row; no real ad network is used in CI. F6 (T9 cannot export the weights) is the one ownership gap. |
| `/help.html` | ✅ | T12 owns the static page; T9 links it from the failed/expired claim notice; T13 smoke-checks it; T14 documents it; no new config value; the page is script-free, PII-free and distinct from the donation link. |
| New contradictions | ❌ | `AD_REWARD_ENABLED` empty vs missing (F1); panel vs session persistence (F4); pending-claim definitive-rejection set (F5); odds-weight ownership (F6); unavailable copy (F7); coverage exclusions (F3); compose env (F9). |

## Checklist results

| Area | Result | Notes |
| --- | --- | --- |
| Completeness | ❌ | The durable delivery, multi-tab, policy and documentation scope is complete, but the production CMP path (F2) is not. |
| Testability | ❌ | Config rule conflict (F1), coverage criterion false against the baseline (F3), and the ownership/odds gaps (F4/F6) prevent clean binary acceptance. |
| Boundaries | ✅ | Always/Ask-first/Never tiers are present and cover server authority, consent, pending claims, no shop/payments and no real ads in CI. |
| Dependency graph | ✅ | Acyclic; every AC mapped; tasks are single-session sized. |
| Parallel safety | ✅ | `files_owned` disjoint; batches max 3; no `[P]` task touches a shared protocol/hub/session/App/CSS/package/vercel/schema/metrics file. |
| Security | ✅ | No web SSV is documented honestly; atomic conditional write, account/flag/cooldown/rate/ID bounds, parameterized SQL, no new secret, pending claim is opaque and account-scoped. |
| Testing | ❌ | Unit/integration tiers and `npm run coverage` ≥80% are named, but the CMP gate has no test and the coverage-exclusion criterion is unverifiable as written. |
| Consistency | ❌ | F1 (empty rule), F4 (panel/session), F6 (weights), F7 (copy) and F9 (compose) are internal contradictions; F2 and F10 are scope/config mismatches. |
| Real-time | ✅ | Connection lifecycle, reconnect, multi-tab one-cooldown, direct-plus-other-tab fan-out, server authority and pending replay are all pinned. |
| Containers | ✅ | No new service/image/port/compose file/WebSocket endpoint/secret; images remain provider-neutral. The local env pass-through is a MINOR (F9), not a container-contract change. |
| Documentation | ✅ | AC-31 covers README, realtime/observability/frontend-rendering/vercel-render-neon/deployment/containerization, the glossary and the orchestrator-owned index process. |
| Scope discipline | ✅ | No shop, subscription, paid cosmetics/lootboxes, display/interstitial/mediation, payment processing, new service or new npm dependency. |
| Policy | ✅ | Exact reward/odds/all-parts/no-reward copy, opt-in, dismissible, ad label, no Google endorsement, general-audience/COPPA/GDPR-K posture. |
| Economy balance | ✅ | Deterministic +1/+1/+25 grant, unopened lootbox keeps the v3 draw; Q-1 remains owner-gated. |

## Approval conditions

1. **F1:** make `AD_REWARD_ENABLED` missing/empty read `false` and a non-empty invalid value fail startup (or the converse, consistently), then update AC-1, AC-29, plan §7/§8, T1 and T15 plus the tests.
2. **F2:** add a real client-side CMP gate implementation and test to T7, or explicitly make the CMP adapter an owner code change and remove the “five values / no source change” claim; AC-11 must be verifiable.
3. **F3:** narrow AC-28/T15 to “no new feature exclusions; existing documented composition-root exclusions remain” or list the justified exclusions.
4. **Before the build:** resolve Q-1 (25 vs 10/50) before T1, Q-4 (bundle headroom) before the UI task, and Q-3/Q-5/Q-6 (CMP/domain/legal) before enabling real ads. The feature remains dark until these are recorded.
5. Re-review the corrected artifacts; the MINOR items (F4–F11) may remain as backlog but should be fixed in the same pass because they are cheap wording/ownership changes.

## Notes / backlog (non-blocking)

- **Q-1 (owner):** `AD_REWARD_COINS` remains proposed at 25; T1 uses 25 pending approval. Do not start T1’s constant/copy work until the user checkpoint resolves it.
- **Q-4 (owner):** ≈4 KB total bundle headroom; T9 must measure the current build and stop rather than raise the budget silently.
- **Q-3/Q-5/Q-6 (owner):** CMP selection/integration, AdSense/H5 approval + custom domain + real `ads.txt`, legal review of the policy/age copy.
- The research header is stale (F11); the status artifact itself is current.
- The migration 008 atomic SQL is sound; the `economy_revision` guard and the direct/other-tab delivery do not require a new ledger.

## Verdict rationale

`changes_requested`: the planning package is substantially stronger than r1 and all twelve binding r1 findings are resolved in substance. It is not yet approvable because the `AD_REWARD_ENABLED` empty/missing rule is contradictory across four artifacts, the production CMP consent gate is a missing implementation/test behind an AC that claims configuration-only enablement, and AC-28/T15’s “no coverage exclusions” cannot be met against the repository’s existing justified composition-root exclusions. These are concrete, small, and fixable without redesign; the remaining items are MINOR/INFO backlog.
