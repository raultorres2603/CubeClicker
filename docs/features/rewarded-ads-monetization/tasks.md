# Tasks — Rewarded Ads & Donations

Feature: `rewarded-ads-monetization`
Created/updated: 2026-11-28
Spec: revision 3 (AC-1…AC-34). Plan: revision 3 (T1–T15).

**Execution legend.** Each task is a single builder session. `[seq]` means the task owns a shared/entrypoint-adjacent file and must not run concurrently with another task that touches that file; `[P]` means the task's `files_owned` are disjoint from every other ready task and it has no shared-file contact. `depends_on` lists the prerequisites; `files_owned` is exclusive; `verify` is the pre-gate evidence (the final T15 gate runs the full suite, coverage, build and smoke). Behavior-change tasks include their tests and workspace coverage; UI/config tasks also run the frontend build/bundle gate; T12 runs the `ads.txt` checker as a real subprocess; T13/T14 run smoke; T15 records raw output in `build-log-T15.md`. All tasks ship dark unless marked otherwise; no real ad network is contacted in CI.

## Dependency overview

`T1 → T2`; `T1,T3 → T4`; `T1,T2,T4,T5 → T6`; `T2,T7,T8 → T9`; `T2,T8 → T10`; `T7,T8,T9,T10 → T11`; `T12 → T13`; `T1..T13 → T14`; `T14 → T15`.

```mermaid
graph LR
  T1["T1 backend ads/config"] --> T2["T2 protocol"]
  T1 --> T4["T4 repository"]
  T3["T3 migration/schema"] --> T4
  T2 --> T6["T6 hub"]
  T4 --> T6
  T5["T5 metrics"] --> T6
  T7["T7 frontend ads core"] --> T8["T8 pending/metrics"]
  T2 --> T9["T9 UI"]
  T7 --> T9
  T8 --> T9
  T2 --> T10["T10 session"]
  T8 --> T10
  T9 --> T11["T11 App/HUD/Perf"]
  T10 --> T11
  T12["T12 static/build"] --> T13["T13 smoke"]
  T11 --> T14["T14 docs"]
  T13 --> T14
  T14 --> T15["T15 verify"]
```

**Ready sets (max 3 per batch):**

1. **T1, T3, T5** — disjoint backend foundations (config/ads, migration/schema, metrics).
2. **T2, T4, T7** — T2 after T1; T4 after T1/T3; T7 independent frontend ads core.
3. **T6, T8, T12** — T6 after T2/T4/T5; T8 after T7; T12 independent static/build work.
4. **T9, T10** — both after T2/T7/T8; T9 is `[seq]` (global styles), T10 `[P]` (session files disjoint).
5. **T11, T13** — T11 after T9/T10; T13 after T12; files disjoint.
6. **T14** — after all behavior tasks.
7. **T15** — final full gate.

## T1 — Backend ad constants, claim-id helpers and `AD_REWARD_ENABLED` `[P]`

- [x] T1 — Backend ad constants, claim-id helpers and `AD_REWARD_ENABLED`
depends_on: —
files_owned: `src/backend/src/game/ads.ts`, `src/backend/src/game/ads.test.ts`, `src/backend/src/game/config.ts`, `src/backend/src/game/config.test.ts`
AC coverage: AC-1 (backend flag), AC-3
scope: Add `AD_REWARD_LOOTBOXES=1`, `AD_REWARD_KEYS=1`, `AD_REWARD_COINS=25` (Q-1 proposed; approval-gated), `AD_REWARD_COOLDOWN_MS=86_400_000`, `AD_CLAIM_ID_MAX_LENGTH=64`, `AD_CLAIM_RATE_LIMIT_PER_SECOND=5` and `isValidClaimId` in `game/ads.ts`. Add `adRewardEnabled?: boolean` to `GameConfig` and parse `AD_REWARD_ENABLED` with the exact `true|false|1|0` rule: `undefined`/missing and `''` read false (intentional dashboard default); a non-empty value outside the set fails startup naming the variable. Do not add protocol, repository, hub or frontend code.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/backend` → exit 0.
- `npm test -w @cubeclicker/backend -- src/game/ads.test.ts src/game/config.test.ts` → all pass; pin `AD_REWARD_COINS === 25`, cooldown `86_400_000`, claim-id length 1/64 accepted, 0/65 rejected, `AD_REWARD_ENABLED='' → false`, missing → false, `'yes' → throw` naming `AD_REWARD_ENABLED`.
- `npm run coverage -w @cubeclicker/backend` → ≥80% statements/branches/functions/lines; no new feature exclusions (existing composition-root exclusions remain).
notes: Q-1 (25 vs 10/50) is owner-approval-gated; use 25 as the proposed default and flag it in code comments. Ships dark (`AD_REWARD_ENABLED` false).
DoD: constants/parsing complete; tests cover exact boundaries; all verify commands green; no out-of-scope edits.

## T2 — Protocol contract in both mirrors `[P]`

- [x] T2 — Protocol contract in both mirrors
depends_on: T1
files_owned: `src/backend/src/game/protocol.ts`, `src/backend/src/game/protocol.test.ts`, `src/frontend/src/multiplayer/protocol.ts`, `src/frontend/src/multiplayer/protocol.test.ts`
AC coverage: AC-14, AC-15
scope: Add `AdRewardState` (`lastClaimedAt`, `nextAvailableAt`, `serverTime`), `AdReward`/reward bounds, `claimAdReward { claimId }`, `adRewardClaimed { claimId, reward, adReward }`, `Placement.adReward?`, the `adRewardState` ISO builder, defensive copies and `adRewardClaimedMessage`. Add `ad_cooldown`/`ad_unavailable` to the closed error-code list. Mirror every type, codec and builder in the frontend. Validate `claimId` 1–64 chars, non-negative integer lootboxes/keys, finite non-negative coins and **canonical ISO-8601 UTC** timestamps (`new Date(value).toISOString() === value`); non-ISO (`11/28/2026`, date-only) is `bad_message`. Do not add hub/repository/UI behavior.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/backend` and `-w @cubeclicker/frontend` → exit 0.
- `npm test -w @cubeclicker/backend -- src/game/protocol.test.ts` → pass; matrix covers valid/invalid `claimId`, reward bounds, ISO null/invalid, non-ISO rejection, placement with/without `adReward`, both error codes.
- `npm test -w @cubeclicker/frontend -- src/multiplayer/protocol.test.ts` → parity pass; same matrix.
- `npm run coverage -w @cubeclicker/backend` and `-w @cubeclicker/frontend` → both ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: Protocol ships dark; no real ads. The two mirrors are a single shared contract and must stay in lockstep.
DoD: types/codecs/builders mirrored; fixtures cover success/replay/error/placement; both workspace gates green.

## T3 — Migration 008 and schema contract `[P]`

- [x] T3 — Migration 008 and schema contract
depends_on: —
files_owned: `src/backend/src/db/migrations/008_rewarded_ads.sql`, `src/backend/src/db/migration-008.test.ts`, `src/backend/src/db/migration-007.test.ts`, `src/backend/src/db/schema.sql`, `src/backend/src/db/schema-contract.ts`, `src/backend/src/db/schema-contract.test.ts`, `src/backend/src/db/schema-contract-postgres.test.ts`, `src/backend/src/db/schema-bootstrap-postgres.test.ts`, `src/backend/src/db/migrate-cli.test.ts`, `src/backend/src/db/migrate-runner.test.ts`
AC coverage: AC-16
scope: Add idempotent nullable `user_economy.last_ad_reward_at TIMESTAMPTZ` and `last_ad_claim_id TEXT` via migration 008; mirror in `schema.sql` and `schema-contract.ts` (append after `updated_at`); update the schema-contract/bootstrap/migration-list tests for 001–008, including `migration-007.test.ts`'s pinned `PREVIOUS_MIGRATIONS`/applied list so 008 is expected. No index is needed (primary-key lookup); no NOT NULL/default. Do not implement repository or hub behavior.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/backend` → exit 0.
- `npm test -w @cubeclicker/backend -- src/db/migration-008.test.ts src/db/migration-007.test.ts src/db/schema-contract.test.ts src/db/schema-contract-postgres.test.ts src/db/schema-bootstrap-postgres.test.ts src/db/migrate-cli.test.ts src/db/migrate-runner.test.ts` → pass; migration is idempotent, columns are nullable, list includes `008_rewarded_ads.sql`.
- `npm run coverage -w @cubeclicker/backend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: No container/compose change. This task must land before T4.
DoD: migration and schema mirrors agree; PG/bootstrap tests updated; all gates green.

## T4 — Repository claim/replay `[P]`

- [x] T4 — Repository claim/replay
depends_on: T1, T3
files_owned: `src/backend/src/auth/economy-repository.ts`, `src/backend/src/auth/economy-repository.test.ts`
AC coverage: AC-18, AC-20, AC-33 (server-side)
scope: Add `findAdRewardState` and `claimAdReward(userId, claimId, reward, cooldownMs, nowMs)` with `success { replayed, economy, customization, revision, lastClaimedAtMs }` and `cooldown { nextAvailableAtMs }` results. In-memory and PostgreSQL implementations: latest-claim replay first; cooldown second; then one conditional upsert that grants coins/lootboxes/keys, sets `last_ad_reward_at`/`last_ad_claim_id`, bumps `economy_revision`, and returns the absolute state. If the conditional upsert returns no row, re-read and classify replay/cooldown; throw only if still unresolved. Pin latest-only replay, after-later-claim, after-cooldown, restart and concurrent-different-claims cases. Do not edit hub/protocol.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/backend` → exit 0.
- `npm test -w @cubeclicker/backend -- src/auth/economy-repository.test.ts` → pass; exact `+1/+1/+25`, revision bump, replay no double, 86_399_999 reject / 86_400_000 accept, two concurrent claims one grant, no partial write.
- `npm run coverage -w @cubeclicker/backend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: The repository uses the server clock and parameterized SQL only. No claim ledger; latest-only.
DoD: success/cooldown/replay/concurrency tests green; SQL atomic; no hub changes.

## T5 — Metrics catalog and label allow-lists `[P]`

- [x] T5 — Metrics catalog and label allow-lists
depends_on: —
files_owned: `src/backend/src/observability/metrics.ts`, `src/backend/src/observability/metrics.test.ts`, `src/backend/src/app.test.ts` (narrow metric-scrape assertion only; T6 extends it sequentially)
AC coverage: AC-25
scope: Add `cubeclicker_ad_claims_total` with exact `result` allow-list `success|replay|cooldown|unavailable|rate_limited|unauthenticated|not_joined|error`; add `claimAdReward` to received and `adRewardClaimed` to encoded/frames allow-lists. Update the catalog to 31 metrics and every pinned count/allow-list assertion. Update the metric-scrape assertion in `src/app.test.ts` so it no longer pins the first metric line to `cubeclicker_db_pool_idle` (use an order-agnostic/`includes` assertion); do not touch claim/join tests. No PII labels; codec-invalid claims remain under the existing `invalid` counter.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/backend` → exit 0.
- `npm test -w @cubeclicker/backend -- src/observability/metrics.test.ts src/app.test.ts` → pass; 31 definitions; accepted labels increment, unknown labels throw; Prometheus scrape test is metric-order agnostic.
- `npm run coverage -w @cubeclicker/backend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: No new log event/PII. The catalog is shared only by this task.
DoD: metric/label allow-lists exact; catalog tests updated; no unrelated metrics changed.

## T6 — Hub claim, placement, direct + other-tab fan-out `[seq]`

- [x] T6 — Hub claim, placement, direct + other-tab fan-out
depends_on: T1, T2, T4, T5
files_owned: `src/backend/src/game/hub.ts`, `src/backend/src/game/hub.test.ts`, `src/backend/src/app.test.ts`
AC coverage: AC-3, AC-15, AC-16, AC-17, AC-19, AC-21, AC-33 (server side)
scope: Load `adReward` on account join/rejoin; include it in `placementFor` only for accounts when `AD_REWARD_ENABLED=true`; handle `claimAdReward` with the pinned precedence (flag → account → rate limit → latest replay → cooldown → grant); use a per-account 5/s claim limiter; update every account member's economy/customization/adReward; apply the revision-guarded economy snapshot; queue/flush `economyUpdate`, broadcast `customizationUpdate`, send `adRewardClaimed` directly to the claimer and the same frame to every other joined account connection; replay direct only. Map errors/metrics. Add `app.test.ts` join/claim coverage; retain T5's metric-order-agnostic scrape assertion and extend the file sequentially. Do not edit protocol/repository/metrics.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/backend` → exit 0.
- `npm test -w @cubeclicker/backend -- src/game/hub.test.ts src/app.test.ts` → pass; guest/flag-off/no-join errors, precedence matrix, 5/s sixth rejection, 24 h boundary, one winner in concurrent claims, claimer one message, other tabs one silent state update, replay direct only, reconnect placement.
- `npm run coverage -w @cubeclicker/backend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: `AD_REWARD_ENABLED` remains dashboard-owned and false in deployed environments; this task ships dark. `AD_REWARD_COINS` is Q-1-gated.
DoD: placement/claim/fanout/replay/reconnect behavior pinned; error and metric branches tested; no container change.

## T7 — Frontend ads config, provider seam, consent `[P]`

- [x] T7 — Frontend ads config, provider seam, consent
depends_on: —
files_owned: `src/frontend/src/ads/config.ts`, `src/frontend/src/ads/config.test.ts`, `src/frontend/src/ads/provider.ts`, `src/frontend/src/ads/provider.test.ts`, `src/frontend/src/ads/callback-matrix.test.ts`, `src/frontend/src/ads/fake-provider.ts`, `src/frontend/src/ads/fake-provider.test.ts`, `src/frontend/src/ads/adsense.ts`, `src/frontend/src/ads/adsense.test.ts`, `src/frontend/src/ads/provider-selection.test.ts`, `src/frontend/src/ads/consent.ts`, `src/frontend/src/ads/consent.test.ts`
AC coverage: AC-1 (frontend config), AC-9, AC-10, AC-11
scope: Implement `loadAdsConfig` (five values; dark default; strict `VITE_ADS_ENABLED`; `ca-pub-` client validation; `VITE_AD_PROVIDER` fake default/dev, adsense required in production when enabled; HTTPS-only support URL), `AdBreakStatus`/`AdProvider`/callback matrix, `FakeAdProvider` modes, `AdSenseAdProvider` (lazy script, dev `data-adbreak-test`, `adConfig`/`adBreak`, `onInterruption`), and the consent gate. The shipped production gate is a client-side TCF v2 `__tcfapi` adapter (`ping`/`getTCData`/`addEventListener`): absent → false; `gdprApplies === false` → true; otherwise non-empty `tcString` + purposes 1/2 (personalized additionally 3/4 or CMP/ad-network decision); timeout/error → false; no backend secret/new config. Fake gate for tests; no script/request before true. Do not add pending-claim/UI/session code.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/frontend` → exit 0.
- `npm test -w @cubeclicker/frontend -- src/ads/config.test.ts src/ads/provider.test.ts src/ads/callback-matrix.test.ts src/ads/fake-provider.test.ts src/ads/adsense.test.ts src/ads/provider-selection.test.ts src/ads/consent.test.ts` → pass; callback order/claim trigger/mode map/consent absent/denied/accepted/gdpr-false/change/timeout cases.
- `npm run coverage -w @cubeclicker/frontend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
- `npm run build -w @cubeclicker/frontend` → exit 0; bundle budget OK.
notes: Default dev provider is fake and makes no network calls; real ads are owner-opt-in and ship dark. Q-3 CMP/provider is external.
DoD: config/provider/consent contracts pinned; no real script in tests; all gates green.

## T8 — Pending claim store and frontend counters `[P]`

- [x] T8 — Pending claim store and frontend counters
depends_on: T7
files_owned: `src/frontend/src/ads/pending-claim.ts`, `src/frontend/src/ads/pending-claim.test.ts`, `src/frontend/src/ads/metrics.ts`, `src/frontend/src/ads/metrics.test.ts`
AC coverage: AC-26, AC-32, AC-33
scope: Implement account-scoped pending-claim storage (`cubeclicker.ad.pending.<accountId>`), `AdClaimState`/statuses, claim-ID generation/validation, backoff (`1,2,4,8,16,30 s`), 23 h expiry and safe `localStorage` fallback. Classify definitive (`ad_cooldown`, `bad_message`, `not_authenticated`) vs retryable (`ad_unavailable`, `rate_limited`, transient `not_joined`, network). Implement pure frontend counters for menu/open/request/break statuses/viewed/dismissed/claim outcomes. Do not implement session/UI/App wiring.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/frontend` → exit 0.
- `npm test -w @cubeclicker/frontend -- src/ads/pending-claim.test.ts src/ads/metrics.test.ts` → pass; persist/read/clear, reload, retry schedule, expiry, storage failure, definitive/retryable set, all counter statuses.
- `npm run coverage -w @cubeclicker/frontend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: No network I/O; no PII; pending value is an opaque claim id plus timestamps. No real ads.
DoD: storage/expiry/backoff and counters exact; tests green; no session wiring.

## T9 — Free-lootbox UI, donation/help links and styles `[seq]`

- [x] T9 — Free-lootbox UI, donation/help links and styles
depends_on: T2, T7, T8
files_owned: `src/frontend/src/game/parts-v3.ts`, `src/frontend/src/game/parts-v3.test.ts`, `src/frontend/src/ui/FreeLootboxToggle.tsx`, `src/frontend/src/ui/FreeLootboxToggle.test.tsx`, `src/frontend/src/ui/DeferredFreeLootboxPanel.tsx`, `src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx`, `src/frontend/src/ui/FreeLootboxPanel.tsx`, `src/frontend/src/ui/FreeLootboxPanel.test.tsx`, `src/frontend/src/ui/SupportLink.tsx`, `src/frontend/src/ui/SupportLink.test.tsx`, `src/frontend/src/ui/app.css`, `src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/app.css.test.ts`, `src/frontend/src/ui/game-view.css.test.ts`
AC coverage: AC-4, AC-5, AC-6, AC-7, AC-8, AC-12, AC-13, AC-22, AC-30, AC-34 (UI)
scope: Export `LOOT_WEIGHT`/`deriveLootOdds()` from `parts-v3.ts` and render the derived 75/25 and per-part odds. Build the toggle, deferred loader (`Loading free lootbox…`, `Free lootbox could not be loaded.` + `Try again`), and panel: reward/derived odds, 50-row paginated 1,340-part disclosure, countdown (`Math.ceil`, `role="timer"`/`aria-live="off"`), guest `Sign in` gate via callback, `Ad` label, consent/privacy links, ad prompt/states, donation `SupportLink`, a failed/expired/definitive-rejection `Get help` link to `/help.html` (distinct from the donation link), and `unavailableReason` copies (`consent` → `Ads need your consent to load.`; `script` → `Ads are unavailable.`; `flag` → `Ad rewards are unavailable right now`), focus/Escape/reduced motion. The panel is presentation-only; it calls callbacks, never persists/sends. Use existing lazy-panel pattern and global styles. Do not edit App/HUD/session or own the help page.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/frontend` → exit 0.
- `npm test -w @cubeclicker/frontend -- src/game/parts-v3.test.ts src/ui/FreeLootboxToggle.test.tsx src/ui/DeferredFreeLootboxPanel.test.tsx src/ui/FreeLootboxPanel.test.tsx src/ui/SupportLink.test.tsx src/ui/app.css.test.ts src/ui/game-view.css.test.ts` → pass; derived 75/25 + per-part values, 1,340 unique ids across 27 pages, countdown 24:00:00/23:59:59, guest gate, three unavailable copies with no `Watch ad`, one donation link per component, `Get help` link href `/help.html`, keyboard/reduced-motion.
- `npm run coverage -w @cubeclicker/frontend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
- `npm run build -w @cubeclicker/frontend` → exit 0; panel remains a lazy chunk; bundle budget OK.
notes: Q-4 bundle headroom is measured here; if the panel cannot fit, stop and escalate the user-owned budget. Q-1 coin copy uses 25. The help page is owned by T12; this task only links to it. No real ads.
DoD: UI states/disclosure/accessibility pinned; donation and help links distinct; lazy chunk and tests green; no global CSS conflicts.

## T10 — Session claim lifecycle, interruption and pending replay `[P]`

- [x] T10 — Session claim lifecycle, interruption and pending replay
depends_on: T2, T8
files_owned: `src/frontend/src/game/session.ts`, `src/frontend/src/game/session.test.ts`, `src/frontend/src/multiplayer/server-state.test.ts`
AC coverage: AC-12, AC-15, AC-19, AC-32, AC-33
scope: Add `joinedAccountId`, optional `storage` seam, `setAdInterruption(active)` (freeze `canRun`/simulation/input/accrual; claim send allowed; publish `adInterrupted`), `claimAdReward(claimId)` (session persists the panel-created claim id before sending), `adReward`/`adClaim` snapshot state, welcome/worldEntered adoption, pending replay on reconnect/reload/online, backoff/expiry/clear rules, the definitive/retryable error set, and multi-tab success handling (match claimId; other tabs update silently). Do not edit App/UI/protocol.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/frontend` → exit 0.
- `npm test -w @cubeclicker/frontend -- src/game/session.test.ts src/multiplayer/server-state.test.ts` → pass; interruption freezes/resumes, session-level persistence before send, pending survives reload/reconnect, same claimId retry, success/cooldown/error/expiry, definitive (`ad_cooldown`/`bad_message`/`not_authenticated`) vs retryable (`ad_unavailable`/`rate_limited`/transient `not_joined`/network), stale adReward merge, no client economy revision guard.
- `npm run coverage -w @cubeclicker/frontend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: No real ads; `localStorage` failure falls back to memory with warning. No UI.
DoD: session lifecycle and pending durability pinned; tests cover all transitions; no App edits.

## T11 — App, HUD and PerfOverlay wiring `[seq]`

- [x] T11 — App, HUD and PerfOverlay wiring
depends_on: T7, T8, T9, T10
files_owned: `src/frontend/src/App.tsx`, `src/frontend/src/App.test.tsx`, `src/frontend/src/ui/Hud.tsx`, `src/frontend/src/ui/Hud.test.tsx`, `src/frontend/src/ui/PerfOverlay.tsx`, `src/frontend/src/ui/PerfOverlay.test.tsx`
AC coverage: AC-2, AC-3, AC-8, AC-15, AC-22, AC-26, AC-34
scope: Wire `loadAdsConfig`, provider creation (`fake`/`adsense`, `onInterruption=session.setAdInterruption`), free-lootbox open state, guest `AuthGate.backToLogin`, account-entry gating on `adReward`, mismatch state, HUD donation link, and PerfOverlay Ads row. Keep App's existing auth/session/game flow unchanged. Do not edit CSS/panel/session internals.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck -w @cubeclicker/frontend` → exit 0.
- `npm test -w @cubeclicker/frontend -- src/App.test.tsx src/ui/Hud.test.tsx src/ui/PerfOverlay.test.tsx` → pass; dark default/no script, guest gate, account panel, frontend-on/backend-off `unavailableReason='flag'` copy, donation link when ads off, Ads row flag-gated.
- `npm run coverage -w @cubeclicker/frontend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
- `npm run build -w @cubeclicker/frontend` → exit 0; initial/total bundle budget OK; panel remains lazy.
notes: Dark launch; no real ads. Owner CMP/AdSense remain external.
DoD: App wiring complete; flag mismatch fail-closed; bundle/build green.

## T12 — Static assets, legal/info pages, `ads.txt` build gate, compose env `[seq]`

- [x] T12 — Static assets, legal/info pages, `ads.txt` build gate, compose env
depends_on: —
files_owned: `src/frontend/public/ads.txt`, `src/frontend/public/privacy.html`, `src/frontend/public/cookies.html`, `src/frontend/public/terms.html`, `src/frontend/public/about.html`, `src/frontend/public/how-to-play.html`, `src/frontend/public/help.html`, `src/frontend/scripts/check-ads-txt.mjs`, `src/frontend/src/build/check-ads-txt.test.ts`, `src/frontend/src/build/vercel-config.test.ts`, `src/frontend/src/docs/legal-pages.test.ts`, `src/frontend/vercel.json`, `src/frontend/package.json`, `compose.yaml`
AC coverage: AC-23, AC-24, AC-29 (compose env)
scope: Add comment-only `ads.txt` placeholder and the six legal/info pages with the required headings, including `help.html` (`Reward not confirmed — what to do`, retry/keep-tab-open guidance, account email/username + approximate time, never a password, GitHub Issues contact route, no scripts/PII); add `scripts/check-ads-txt.mjs` (external ID sender line check, `ADS_TXT_PATH` test seam, exact stderr/exit 1, disabled exit 0, **and validate a non-empty `VITE_ADSENSE_CLIENT` even when disabled**) and wire it into the frontend `build` script; update `vercel.json` to exclude `/ads.txt` and `.html`; add subprocess/rewrite/legal tests; add the five config names with safe defaults to the existing `compose.yaml` services. No dependencies/lockfile changes. Do not edit App/UI.
verify:
- `npm run lint` → exit 0.
- `npm test -w @cubeclicker/frontend -- src/build/check-ads-txt.test.ts src/build/vercel-config.test.ts src/docs/legal-pages.test.ts` → pass; checker subprocess exits 1 with `ads.txt: missing matching seller line for ca-pub-...` on a placeholder, exits 1 with `VITE_ADSENSE_CLIENT` naming on a disabled invalid client, and 0 on disabled valid/placeholder; rewrite excludes `ads.txt`/`.html`; all six pages/headings/links present, including `/help.html`.
- `grep` `compose.yaml` for `AD_REWARD_ENABLED`, `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER`, `VITE_SUPPORT_URL` → five names with the safe defaults; no new service/port/image.
- `npm run build -w @cubeclicker/frontend` → dark build exit 0 and `Bundle budget OK`; record a deliberate `VITE_ADS_ENABLED=true VITE_ADSENSE_CLIENT=ca-pub-1234567890123456 npm run build -w @cubeclicker/frontend` failure (exit 1, stderr `ads.txt: missing matching seller line for ca-pub-1234567890123456`) in the build log, then restore the dark build.
- `npm run coverage -w @cubeclicker/frontend` → ≥80%; no new feature exclusions (existing composition-root exclusions remain).
notes: Owner must replace the placeholder with the real AdSense seller line, attach the domain, select a CMP and review legal/help copy before live ads. The help page is a product draft; its contact route is owner-editable. No real ads in this task.
DoD: checker is a real build gate; static assets/pages including help served; vercel rewrite tested; dark build green.

## T13 — Container/deployed smoke checks `[P]`

- [x] T13 — Container/deployed smoke checks
depends_on: T12
files_owned: `tests/e2e/smoke.mjs`, `tests/e2e/deployed-smoke.mjs`
AC coverage: AC-23, AC-24, AC-28
scope: Extend the local and deployed smoke to fetch `/ads.txt` (HTTP 200, `text/plain`, body not SPA HTML) and the six legal/info pages, including `/help.html` (HTTP 200, `text/html`), without loading the real ad script or making ad requests. Do not edit compose definitions; T12 owns the compose env pass-through.
verify:
- `npm run lint` → exit 0.
- `node --check tests/e2e/smoke.mjs` and `node --check tests/e2e/deployed-smoke.mjs` → exit 0.
- `npm run smoke` → containerized smoke passes all checks, including the new static checks for all six pages and `/help.html`; no real ad network call.
notes: Deployed smoke is future deployment evidence; T14/T15 keep it green. Owner runs the deployed smoke after a deploy.
DoD: smoke checks added; local smoke green; no container changes.

## T14 — Documentation and glossary `[seq]`

- [x] T14 — Documentation and glossary
depends_on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13
files_owned: `README.md`, `docs/architecture/realtime.md`, `docs/architecture/observability.md`, `docs/architecture/frontend-rendering.md`, `docs/architecture/vercel-render-neon.md`, `docs/architecture/deployment.md`, `docs/architecture/containerization.md`, `docs/product/glossary.md`
AC coverage: AC-31
scope: Document the five configuration values, dark default, `AD_REWARD_ENABLED` missing/empty-false rule, dashboard-owned consequence, `ads.txt` owner action/manual real-ad verification, protocol/fan-out/pending-replay, metrics/labels/frontend counters, lazy panel/pagination, static assets, compose env pass-through, the TCF `__tcfapi` consent gate, and the six legal/info pages including `/help.html` and the failed/expired `Get help` route (distinct from the donation link). Add glossary terms `free lootbox`, `ad reward`, `ad cooldown`, `ad claim`, `donation link`. Add `docs/architecture/containerization.md` env-name note if its catalog lists backend env names. Propose the `docs/features/README.md` row as a diff; do not edit the orchestrator-owned index directly.
verify:
- `npm run lint` → exit 0.
- `npm run smoke` → still green after the docs pass (reuse T13 evidence if unchanged).
- greps find `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER`, `VITE_SUPPORT_URL`, `AD_REWARD_ENABLED`, `ads.txt`, `/help.html`, `__tcfapi`, `adRewardClaimed`, `claimAdReward`, `cubeclicker_ad_claims_total`, `free lootbox`, `ad reward`, `ad cooldown`, `ad claim`, `donation link` in the named docs; `docs/features/README.md` proposal present in the build log.
notes: `docs/features/README.md` is orchestrator-owned; builder proposes, orchestrator applies. Owner actions (AdSense/domain/CMP/legal) recorded, not assumed.
DoD: docs/glossary complete; proposal recorded; smoke still green.

## T15 — Verify and integrate `[seq]`

- [>] T15 — Verify and integrate
depends_on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14
files_owned: `docs/features/rewarded-ads-monetization/build-log-T15.md`
AC coverage: all AC-1…AC-34; emphasis AC-27, AC-28, AC-29
scope: Run the full gate, reconcile all task evidence, confirm docs/index proposal, and record raw output in `build-log-T15.md`. Do not change production behavior beyond a discovered integration fix; if a fix is needed, return to the owning task. Confirm no real ad network calls, no new feature coverage exclusions (existing composition-root exclusions remain), and no container changes beyond the five compose env lines.
verify:
- `npm run lint` → exit 0.
- `npm run typecheck` → exit 0.
- `npm test` → all workspaces pass.
- `npm run coverage` → ≥80% statements/branches/functions/lines in **both** workspaces; no new feature exclusions, while the existing composition-root exclusions (`src/backend/src/server.ts`, `src/frontend/src/main.tsx`) remain.
- `npm run build` → both workspaces build; frontend bundle budget OK (initial ≤150,000, three ≤165,000, total ≤300,000 B gzip); dark default.
- `npm run smoke` → PASS all checks; no real ad script/request.
- Negative checker evidence: `VITE_ADS_ENABLED=true VITE_ADSENSE_CLIENT=ca-pub-1234567890123456 npm run build -w @cubeclicker/frontend` exits 1 with `ads.txt: missing matching seller line for ca-pub-1234567890123456`; `VITE_ADS_ENABLED=false VITE_ADSENSE_CLIENT=bad npm run build -w @cubeclicker/frontend` exits 1 naming `VITE_ADSENSE_CLIENT`; the dark build exits 0. Record all three.
- `git diff` limited to the five `compose.yaml` env lines; `compose.smoke.yaml`, both Dockerfiles, `src/backend/src/server.ts` and `render.yaml` unchanged; no new service/port/secret.
- Docs grep: five config names, `AD_REWARD_ENABLED` empty/missing rule, `ads.txt`, `/help.html`, `__tcfapi`, protocol/message names, metric name, glossary terms, `docs/features/README.md` proposal.
- Manual owner evidence recorded: real ad fill/view, AdSense/domain approval, CMP selection/behavior, legal review, `AD_REWARD_ENABLED=true` timing. No real ads in CI.
notes: Feature remains dark until the owner completes the external prerequisites. Q-1 coin approval and Q-4 bundle headroom must be resolved before claiming full acceptance.
DoD: every task checked; full gate green; raw evidence in build log; only compose env diff; owner manual items listed.

## Risks and blockers

- **Q-1 (blocking):** `AD_REWARD_COINS` proposed 25; alternatives 10/50. Do not change the constant without owner approval.
- **Q-2:** Donation URL is owner-supplied; the link stays hidden until a valid HTTPS URL is set.
- **Q-3 (real ads):** CMP provider/EEA scope; the shipped client-side TCF `__tcfapi` adapter is code, the owner configures a certified CMP; no backend secret/new config. A server-keyed CMP is a spec revision.
- **Q-4 (UI task):** ≈4 KB total bundle headroom; T9/T11 must measure; the budget is user-owned and must never be silently raised.
- **Q-5 (real ads):** AdSense/H5 approval, custom domain and the real `ads.txt` seller line; the placeholder is not live-ads configuration.
- **Q-6:** Legal review of privacy/cookies/terms/About/How-to-play and the general-audience/COPPA/GDPR-K posture.
- **Deployment:** `AD_REWARD_ENABLED` is dashboard-owned on each Render service; `undefined`/missing/empty = false (intentional); a non-empty invalid value fails startup; Blueprint recreation defaults ads off.
- **Security:** no signed web SSV; residual forged claim is one in-game reward per account per 24 h. Pending claim retry mitigates lost responses; 23 h expiry shows the `Get help` notice. No real ad network in CI.
- **Scope:** no shop/subscription/paid cosmetics/paid lootboxes/display/interstitial/mediation; no new service/container/dependency.

## Feature done checklist

- [ ] T1–T15 checked; all task DoD items met.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass.
- [ ] `npm run coverage` ≥80% statements/branches/functions/lines in both workspaces; no new feature exclusions (existing composition-root exclusions remain).
- [ ] `npm run build` green; frontend bundle budget green; panel is a lazy chunk.
- [ ] `npm run smoke` green; no real ad script/request in CI.
- [ ] `ads.txt` checker negative (exit 1, exact message), disabled-invalid client (exit 1 naming the variable) and positive (exit 0, seller line) evidence recorded.
- [ ] `docs/features/README.md` row proposed by builder and applied by orchestrator; glossary/architecture/README docs updated.
- [ ] `compose.yaml` diff limited to the five env lines; `compose.smoke.yaml`, Dockerfiles, `src/backend/src/server.ts` and `render.yaml` unchanged.
- [ ] Owner prerequisites recorded: AdSense/H5 approval, domain, real `ads.txt`, CMP, legal review, `AD_REWARD_ENABLED`, real-ad manual verification.
- [ ] Q-1 coin amount approved; Q-4 bundle headroom accepted; feature remains dark until owner enables it.
