---
feature: rewarded-ads-monetization
revision: 3
status: draft
created: 2026-11-28
updated: 2026-11-28
---
# Plan — Rewarded Ads & Donations

> **Revision 3 — 2026-11-28 — address spec review r2 F1–F11.** Pins the `AD_REWARD_ENABLED` empty/missing rule, ships the client-side TCF `__tcfapi` consent gate, corrects coverage wording, aligns pending-claim ownership/error-set, exports the odds weights, distinguishes unavailable copy, tightens ISO parsing, adds compose env pass-through, validates a disabled-state client and updates the research header. No fixed decision, reward, cooldown, guest policy or v3 catalog figure changed.

## 1. Context and fixed decisions

This plan implements `spec.md` revision 2 (AC-1…AC-34). The fixed decisions are:

- **Scope:** rewarded ads plus **one outbound donation destination** only. No shop, subscription, paid cosmetics, paid lootboxes, currency sales, display/interstitial/pre-roll ads, ad mediation, or payment processing.
- **Reward:** 1 lootbox + 1 key + `AD_REWARD_COINS` coins (proposed **25**, approval-gated Q-1; alternatives 10/50). The inventory grant is deterministic; the unopened lootbox keeps the existing v3 random draw.
- **Frequency:** one successful claim per signed-in account per rolling 24 h; failed/dismissed/no-fill/error/consent-denied/rate-limited attempts do not consume it.
- **Identity:** signed-in accounts only. Guests see the dedicated menu and a `Sign in to claim your free lootbox` gate; no guest reward.
- **Audience:** general audience, not child-directed; personalized ads only after consent; EEA/UK/CH use a Google-certified CMP; legal review is an external prerequisite.
- **Launch:** dark by default. `VITE_ADS_ENABLED=false`, `VITE_AD_PROVIDER=fake` (development/test default) and `AD_REWARD_ENABLED=false`. Real ads require AdSense/H5 approval, a custom domain, `ads.txt`, a CMP, legal pages and owner verification.
- **Catalog:** v3, 1,351 rows / 1,340 lootable / 11 standard; 75% rare / 25% epic aggregate (per-part ≈0.1119% / ≈0.0373%). The plan uses the current v3 figures throughout.

Owner actions are listed in § 13; they are not implementation assumptions.

## 2. Architecture overview

### Frontend

- **Config layer** (`src/frontend/src/ads/config.ts`): reads `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER` and `VITE_SUPPORT_URL`; resolves a typed `AdsConfig` with `enabled`, `client`, `provider: 'fake' | 'adsense'`, `supportUrl: string | null`; validates the publisher-ID shape and HTTPS-only support URL; requires `adsense` in a production build when enabled; defaults to fake in development/tests.
- **Consent layer** (`ads/consent.ts`): `AdConsentGate.ensureConsent(): Promise<boolean>`; the shipped production adapter is a client-side TCF v2 gate over `window.__tcfapi` (`ping`/`getTCData`/`addEventListener`). No `__tcfapi` → false; `gdprApplies === false` → true; otherwise require a non-empty `tcString` and purposes 1/2 (personalized additionally 3/4 or CMP/ad-network decision); timeout/error → false. The CMP is owner-configured (Google-certified); no backend secret/new config. Fake gate for tests; no script/request before true.
- **Provider layer** (`ads/provider.ts`, `ads/fake-provider.ts`, `ads/adsense.ts`): the pinned `AdProvider`/`AdBreakStatus`/callback contract; `FakeAdProvider` is the dev/test default; `AdSenseAdProvider` lazy-loads the external AdSense script on `init`, adds `data-adbreak-test="on"` only in dev, and calls `adConfig`/`adBreak`. The provider factory accepts an `onInterruption(active)` callback so `beforeAd`/`afterAd` can drive `session.setAdInterruption`.
- **Pending-claim layer** (`ads/pending-claim.ts`): account-scoped `localStorage` store (`cubeclicker.ad.pending.<accountId>`), claim ID validation, `AdClaimState`, backoff calculation and 23 h expiry. The session owns the lifecycle; the panel renders its status.
- **UI:** `FreeLootboxToggle` + `DeferredFreeLootboxPanel` (dynamic import) + `FreeLootboxPanel` (disclosure, paginated 1,340-part list, countdown, guest gate, ad prompt, claim states, donation link, failed/expired `Get help` link to `/help.html`, `unavailableReason` copy) + `SupportLink`; `Hud` gains the donation link; `PerfOverlay` gains the dev-only Ads row.
- **Session:** `session.setAdInterruption(active)` freezes gameplay; `claimAdReward(claimId)` persists/sends the claim; `MultiplayerSnapshot` carries `adReward`, `adClaim` and `adInterrupted`; welcome/worldEntered adoption and reconnect replay live here.
- **App:** loads `AdsConfig`, creates the provider (`fake` or `adsense`) with `session.setAdInterruption`, owns the free-lootbox open state, passes `AuthGate.backToLogin` to the guest gate, and passes the support URL to HUD/panel.

### Backend

- **Config:** `loadGameConfig` gains `adRewardEnabled` (default false, `AD_REWARD_ENABLED`, boolean parser). `undefined`/missing and the empty string read false (intentional Render-dashboard default); a non-empty value other than `true|false|1|0` fails startup naming the variable. The flag is dashboard-owned on Render (no new secret, no deploy-workflow catalog change).
- **Constants/helpers** (`game/ads.ts`): reward constants, cooldown, claim-ID bounds, rate limit and `isValidClaimId`.
- **Protocol** (`game/protocol.ts`): `AdRewardState`, `adRewardState(lastClaimedAtMs, nowMs)` ISO builder, `claimAdReward`, `adRewardClaimed`, `Placement.adReward`, error codes, codecs and builders; mirrored in `src/frontend/src/multiplayer/protocol.ts`.
- **Hub** (`game/hub.ts`): loads `adReward` on account join/rejoin, handles claims, enforces flag/auth/rate/cooldown, calls the repository, updates member state, sends the direct claim result plus other-tab fan-out, broadcasts economy/customization, and records metrics.
- **Repository** (`auth/economy-repository.ts`): `findAdRewardState` and `claimAdReward`; the latter performs the latest-only replay/cooldown prechecks and a single conditional upsert for the grant, timestamp, claim ID and `economy_revision`.
- **Migration 008** (`db/migrations/008_rewarded_ads.sql`): adds the two nullable columns; schema.sql, schema-contract, bootstrap expectations and migration-list tests are updated together.
- **Metrics** (`observability/metrics.ts`): one new counter, claim-result labels and new message-type labels.

### Build/deploy

- Frontend build runs `vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs`.
- `scripts/check-ads-txt.mjs` fails the build when ads are enabled and `dist/ads.txt` lacks the matching seller line; a comment-only placeholder is accepted while ads are disabled. It still validates a non-empty `VITE_ADSENSE_CLIENT` when disabled (invalid → exit 1 naming `VITE_ADSENSE_CLIENT`).
- `vercel.json` excludes `/ads.txt` and `.html` paths from the SPA rewrite; legal/info pages (including `/help.html`) and `ads.txt` are static `public/` assets.
- `compose.yaml` passes the five config names with safe defaults to the existing services (backend `AD_REWARD_ENABLED=false`; frontend `VITE_ADS_ENABLED=false`, `VITE_ADSENSE_CLIENT=`, `VITE_AD_PROVIDER=fake`, `VITE_SUPPORT_URL=`); no new service/port/image.
- No new service, image, port, WebSocket endpoint or secret; only the compose env pass-through and static assets. `AD_REWARD_ENABLED` is set in the Render dashboard; Blueprint recreation defaults it false.

### Interaction flow

1. A signed-in `welcome` carries `adReward` when the backend flag is on. App renders the toggle only for a guest (gate) or an account with `adReward`.
2. The player opens the panel; no ad script is loaded. The panel shows the exact reward, derived odds, paginated possible rewards, cooldown, `Ad` label and privacy links.
3. `Watch ad` → consent → provider init → `beforeReward` confirmation → `showAdFn()`.
4. `beforeAd` sets `session.setAdInterruption(true)`; `adViewed` creates/persists a pending claim and sends `claimAdReward`; `adDismissed`/no-fill/error resume and consume no cooldown.
5. The server's atomic claim returns a direct `adRewardClaimed` and fans the same state to other tabs; the claiming tab shows success, others update silently.
6. A lost response/reload/reconnect retries the same `claimId`; the server replays the latest claim or grants once; a 23 h expiry shows the `Get help` notice to `/help.html`.

## 3. Module boundaries and exact file inventory

| Path | New/Edit | Purpose |
| --- | --- | --- |
| `src/backend/src/game/ads.ts` | New | Reward/cooldown/rate/claim-ID constants and validation helpers. |
| `src/backend/src/game/ads.test.ts` | New | Constants, cooldown/claim-ID helpers. |
| `src/backend/src/game/config.ts` | Edit | Parse `AD_REWARD_ENABLED` into `adRewardEnabled` (default false). |
| `src/backend/src/game/config.test.ts` | Edit | Boolean/default/invalid cases. |
| `src/backend/src/game/protocol.ts` | Edit | `AdRewardState`, `adRewardState` ISO builder, `claimAdReward`, `adRewardClaimed`, `Placement.adReward`, error codes, codecs/builders/copies. |
| `src/backend/src/game/protocol.test.ts` | Edit | Codec matrix, bounds, error codes, message builders. |
| `src/backend/src/auth/economy-repository.ts` | Edit | `findAdRewardState`, `claimAdReward`, `AdRewardRecord`/result types, in-memory and pg implementations. |
| `src/backend/src/auth/economy-repository.test.ts` | Edit | Grant, replay, cooldown, boundary, concurrency, revision, no partial write. |
| `src/backend/src/game/hub.ts` | Edit | Flag, placement state, claim handler, rate limit, direct + other-tab fan-out, member state, metrics. |
| `src/backend/src/game/hub.test.ts` | Edit | Success, guest, flag off, precedence, cooldown, rate limit, fan-out, replay, reconnect. |
| `src/backend/src/app.test.ts` | Edit | Account join carries `adReward`; claim round-trip; flag-off omission. |
| `src/backend/src/observability/metrics.ts` | Edit | New `cubeclicker_ad_claims_total`; message-type allow-lists. |
| `src/backend/src/observability/metrics.test.ts` | Edit | Catalog count 31, new labels, invalid exclusion, allow-list failures. |
| `src/backend/src/db/migrations/008_rewarded_ads.sql` | New | Idempotent `last_ad_reward_at`/`last_ad_claim_id` columns. |
| `src/backend/src/db/migration-008.test.ts` | New | Statements, idempotency, PostgreSQL migration behavior. |
| `src/backend/src/db/schema.sql` | Edit | Mirror the two columns. |
| `src/backend/src/db/schema-contract.ts` | Edit | Contract columns/DDL after migration 008. |
| `src/backend/src/db/schema-contract.test.ts` | Edit | 001–008 parity, expected columns/DDL. |
| `src/backend/src/db/schema-contract-postgres.test.ts` | Edit | PostgreSQL column/type expectations. |
| `src/backend/src/db/schema-bootstrap-postgres.test.ts` | Edit | Required-column/default assertions. |
| `src/backend/src/db/migrate-cli.test.ts` | Edit | Migration list includes `008_rewarded_ads.sql`. |
| `src/backend/src/db/migrate-runner.test.ts` | Edit | Migration list includes `008_rewarded_ads.sql`. |
| `src/frontend/src/ads/config.ts` | New | Five-value config resolver, provider selection, URL/client validation. |
| `src/frontend/src/ads/config.test.ts` | New | Dark default, strict flags, client/URL validation. |
| `src/frontend/src/ads/provider.ts` | New | `AdBreakStatus`, `AdRewardedHandlers`, `AdProvider`, provider options. |
| `src/frontend/src/ads/provider.test.ts` | New | Contract, terminal callback ordering, init failure. |
| `src/frontend/src/ads/callback-matrix.test.ts` | New | Full callback/status matrix. |
| `src/frontend/src/ads/fake-provider.ts` | New | Configurable fake modes; optional interruption callback. |
| `src/frontend/src/ads/fake-provider.test.ts` | New | Mode-to-status mapping. |
| `src/frontend/src/ads/adsense.ts` | New | Lazy script loader, `adConfig`/`adBreak`, dev test attribute. |
| `src/frontend/src/ads/adsense.test.ts` | New | Injected loader/global; no network. |
| `src/frontend/src/ads/provider-selection.test.ts` | New | Dev fake default, explicit adsense, production fake rejection. |
| `src/frontend/src/ads/consent.ts` | New | Consent gate interface, unconfigured/fake gates. |
| `src/frontend/src/ads/consent.test.ts` | New | Gate order and denial. |
| `src/frontend/src/ads/pending-claim.ts` | New | `AdClaimState`, storage, claim-ID generation, backoff, expiry. |
| `src/frontend/src/ads/pending-claim.test.ts` | New | Persist/read/clear, reload, retry, expiry, invalid storage. |
| `src/frontend/src/ads/metrics.ts` | New | Pure counters and snapshot. |
| `src/frontend/src/ads/metrics.test.ts` | New | Counter/status coverage, no network. |
| `src/frontend/src/multiplayer/protocol.ts` | Edit | Mirror types, codecs, builders, `Placement.adReward`. |
| `src/frontend/src/multiplayer/protocol.test.ts` | Edit | Parity, bounds, ISO validation, error codes. |
| `src/frontend/src/game/session.ts` | Edit | `setAdInterruption`, `claimAdReward`, `adReward`/`adClaim`/`adInterrupted`, pending replay/retry, welcome adoption. |
| `src/frontend/src/game/session.test.ts` | Edit | Interruption, claim lifecycle, pending reload/reconnect, stale merge. |
| `src/frontend/src/multiplayer/server-state.test.ts` | Edit | Absolute economy adoption/no client revision guard assertions. |
| `src/frontend/src/game/parts-v3.ts` | Edit | Export `LOOT_WEIGHT`/`deriveLootOdds()` for the panel disclosure. |
| `src/frontend/src/game/parts-v3.test.ts` | Edit | Derive 75/25 and per-part percentages from the exported weights/catalog. |
| `src/frontend/src/ui/FreeLootboxToggle.tsx` | New | Accessible toggle. |
| `src/frontend/src/ui/FreeLootboxToggle.test.tsx` | New | Native button, `aria-expanded`, label. |
| `src/frontend/src/ui/DeferredFreeLootboxPanel.tsx` | New | Dynamic panel loader with pinned status/error text. |
| `src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx` | New | Pending/resolve/reject/retry. |
| `src/frontend/src/ui/FreeLootboxPanel.tsx` | New | Disclosure, pagination, countdown, guest gate, ad prompt/states, donation link, failed/expired `Get help` link. |
| `src/frontend/src/ui/FreeLootboxPanel.test.tsx` | New | SSR/keyboard/pagination/timers/policy copy/flag mismatch. |
| `src/frontend/src/ui/SupportLink.tsx` | New | Validated external donation link. |
| `src/frontend/src/ui/SupportLink.test.tsx` | New | Hidden/unset/invalid, target/rel, one per component. |
| `src/frontend/src/ui/Hud.tsx` | Edit | Optional donation link. |
| `src/frontend/src/ui/Hud.test.tsx` | Edit | Link presence/hiding, no duplicate. |
| `src/frontend/src/ui/PerfOverlay.tsx` | Edit | Optional sixth `Ads` row. |
| `src/frontend/src/ui/PerfOverlay.test.tsx` | Edit | Row only when counters provided/flag on. |
| `src/frontend/src/ui/app.css` | Edit | Toggle/panel/support layout/transition styles. |
| `src/frontend/src/ui/game-view.css` | Edit | Focus/reduced-motion/panel-safe-area styles. |
| `src/frontend/src/ui/app.css.test.ts` | Edit | Existing style contract remains. |
| `src/frontend/src/ui/game-view.css.test.ts` | Edit | Focus/reduced-motion/panel rules. |
| `src/frontend/src/App.tsx` | Edit | Load config, create provider, free-lootbox state, guest sign-in, HUD/PerfOverlay props. |
| `src/frontend/src/App.test.tsx` | Edit | Dark default, guest gate, account panel, flag mismatch, support when disabled. |
| `src/frontend/src/build/check-ads-txt.test.ts` | New | Executes checker subprocess; failure message/exit code and disabled success. |
| `src/frontend/src/build/vercel-config.test.ts` | New | Rewrite excludes `ads.txt`/`.html`. |
| `src/frontend/src/docs/legal-pages.test.ts` | New | Required legal pages/headings/links. |
| `src/frontend/scripts/check-ads-txt.mjs` | New | Build-time seller-line gate; `ADS_TXT_PATH` test seam. |
| `src/frontend/package.json` | Edit | Build script adds `check-ads-txt.mjs`; no dependency/lockfile change. |
| `compose.yaml` | Edit | Pass the five ad config names with safe defaults to the existing services; no new service/port/image. |
| `src/frontend/vercel.json` | Edit | Rewrite exclusion for `ads.txt` and `.html`. |
| `src/frontend/public/ads.txt` | New | Comment-only placeholder until owner supplies seller line. |
| `src/frontend/public/privacy.html` | New | Privacy page. |
| `src/frontend/public/cookies.html` | New | Cookie/consent page. |
| `src/frontend/public/terms.html` | New | Terms page. |
| `src/frontend/public/about.html` | New | About page. |
| `src/frontend/public/how-to-play.html` | New | How-to-play page. |
| `src/frontend/public/help.html` | New | Static “Reward not confirmed — what to do” help page; GitHub Issues contact route; no scripts/PII. |
| `tests/e2e/smoke.mjs` | Edit | `ads.txt`/legal-route checks; no real ad. |
| `tests/e2e/deployed-smoke.mjs` | Edit | Deployed `ads.txt` `text/plain` and legal-page `text/html` checks. |
| `README.md` | Edit | Five config values, dark default, dashboard flag, `ads.txt`, manual verification. |
| `docs/architecture/realtime.md` | Edit | Protocol/fan-out/pending replay contract. |
| `docs/architecture/observability.md` | Edit | New counter/labels/frontend counters/PerfOverlay row. |
| `docs/architecture/frontend-rendering.md` | Edit | Lazy panel/pagination. |
| `docs/architecture/vercel-render-neon.md` | Edit | Static assets/dashboard env consequence. |
| `docs/architecture/deployment.md` | Edit | Dashboard-owned `AD_REWARD_ENABLED` and static assets. |
| `docs/architecture/containerization.md` | Edit (conditional) | Record the env name if its catalog lists backend env names. |
| `docs/product/glossary.md` | Edit | `free lootbox`, `ad reward`, `ad cooldown`, `ad claim`, `donation link`. |
| `docs/features/README.md` | Proposal only | Builder proposes the row; orchestrator applies (orchestrator-owned). |

**Shared/sequential files:** protocol mirrors (`game/protocol.ts` + `multiplayer/protocol.ts`), `game/hub.ts`, `game/session.ts`, `App.tsx`, `Hud.tsx`, `PerfOverlay.tsx`, `app.css`/`game-view.css`, `parts-v3.ts`, `package.json`, `vercel.json`, `compose.yaml`, `schema-contract.ts` and `metrics.ts` are single-owner files and must not be split across parallel tasks. `package-lock.json` is untouched (no dependency). `docs/features/README.md` is not edited by the builder; it proposes a diff for the orchestrator.

## 4. Data model and migration 008

### Schema

`user_economy` gains two nullable columns (no defaults, no index required; every read/write is by primary key `user_id`):

```sql
ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_reward_at TIMESTAMPTZ;
ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_claim_id TEXT;
```

- `last_ad_reward_at` is the server-clock timestamp of the latest successful claim; `NULL` means never claimed.
- `last_ad_claim_id` is the latest successful claim's client-supplied opaque id (1–64 chars enforced by the codec); `NULL` means none. No claim ledger/history.
- `schema.sql` appends the columns; `schema-contract.ts` appends them to the `user_economy` columns/DDL after `updated_at`; bootstrap PostgreSQL expectations include them as nullable/no default; migration-list tests (`migrate-cli`, `migrate-runner`) include `008_rewarded_ads.sql`; `migration-008.test.ts` covers statements/idempotency and PostgreSQL when available. The schema-contract test heading changes from 001–007 to 001–008.

### Repository read path

```ts
export interface AdRewardRecord { lastClaimedAtMs: number | null }

export type ClaimAdRewardResult =
  | {
      kind: 'success';
      replayed: boolean;
      economy: EconomyState;
      customization: CustomizationState;
      revision: number;
      lastClaimedAtMs: number;
    }
  | { kind: 'cooldown'; nextAvailableAtMs: number };
```

`findAdRewardState(userId)` reads `last_ad_reward_at` (row absent → `{ lastClaimedAtMs: null }`). `claimAdReward(userId, claimId, reward, cooldownMs, nowMs)` first reads the row and applies the latest-only rules:

1. If `last_ad_claim_id === claimId`, return success with `replayed: true` and the current state; no write.
2. If `last_ad_reward_at !== null` and `nowMs < last_ad_reward_at + cooldownMs`, return `cooldown` with `nextAvailableAtMs`.
3. Otherwise perform the conditional upsert below; if it returns no row, re-read and classify as replay/cooldown; if still no row, throw so the hub maps `ad_unavailable`.

### Atomic grant SQL

```sql
INSERT INTO user_economy
  (user_id, coins, lootboxes, keys, last_ad_reward_at, last_ad_claim_id, economy_revision)
VALUES
  ($1, $2, $3, $4, to_timestamp($5 / 1000.0), $6, 1)
ON CONFLICT (user_id) DO UPDATE SET
  coins = user_economy.coins + EXCLUDED.coins,
  lootboxes = user_economy.lootboxes + EXCLUDED.lootboxes,
  keys = user_economy.keys + EXCLUDED.keys,
  last_ad_reward_at = EXCLUDED.last_ad_reward_at,
  last_ad_claim_id = EXCLUDED.last_ad_claim_id,
  economy_revision = user_economy.economy_revision + 1,
  updated_at = now()
WHERE user_economy.last_ad_claim_id IS DISTINCT FROM $6
  AND (
    user_economy.last_ad_reward_at IS NULL
    OR user_economy.last_ad_reward_at <=
       to_timestamp($5 / 1000.0) - ($7 * interval '1 millisecond')
  )
RETURNING coins, clicks, faces_destroyed, cubes_destroyed,
          lootboxes, keys, parts, appearance, economy_revision, last_ad_reward_at;
```

Parameters: `$1` user id, `$2` coin delta, `$3` lootbox delta, `$4` key delta, `$5` server now ms, `$6` claim id, `$7` cooldown ms. The grant, cooldown timestamp, claim id and revision increment commit together. The in-memory repository mirrors the same branch order and uses the injected clock.

### Replay and TTL semantics

- Latest-only: replay succeeds only while `claimId === last_ad_claim_id`; it never increments again and never changes `last_ad_reward_at`/`economy_revision`. It holds after a process restart.
- Different/older id while the cooldown is active → `ad_cooldown`; after the cooldown expires, any non-latest id is a fresh claim and may grant once (the 24 h cap still applies). No ledger.
- A new ad attempt generates a fresh `claimId`; retries keep it.
- The **client pending claim** expires after `AD_PENDING_CLAIM_TTL_MS = 23 h`, below the 24 h server cooldown, so a stale retry cannot cross the cooldown boundary. Server-side cooldown remains 24 h; client timestamps never decide eligibility.

## 5. Protocol contract

### Shared types and messages

```ts
export interface AdRewardState {
  lastClaimedAt: string | null; // ISO-8601 or null
  nextAvailableAt: string | null; // ISO-8601 or null
  serverTime: string; // ISO-8601
}

export interface AdReward {
  lootboxes: number; // integer >= 0
  keys: number; // integer >= 0
  coins: number; // finite number >= 0
}

// Client → server
| { type: 'claimAdReward'; claimId: string } // 1..64 chars

// Server → client
| {
    type: 'adRewardClaimed';
    claimId: string;
    reward: AdReward;
    adReward: AdRewardState;
  }
```

`Placement` (`welcome`/`worldEntered`) gains `adReward?: AdRewardState`; both mirrors copy it defensively. Backend `placementPayload` and frontend `parsePlacement` handle it.

### Codec bounds

- `claimId`: non-empty string, length 1–64; malformed/oversized → `bad_message`.
- `reward.lootboxes`/`reward.keys`: integers `>= 0`; `reward.coins`: finite number `>= 0`.
- `adReward.lastClaimedAt`/`nextAvailableAt`: `null` or a **canonical ISO-8601 UTC** string (`new Date(value).toISOString() === value`); `serverTime` the same canonical form; a non-ISO value (e.g. `11/28/2026`, date-only) → `bad_message`.
- Error codes append `ad_cooldown`, `ad_unavailable`; existing `bad_message`, `not_joined`, `not_authenticated`, `rate_limited` remain. Both mirrors keep the same closed order.
- Protocol fixtures are added for: fresh success, replay success, guest, flag off, cooldown, invalid reward/ISO, placement with/without `adReward`.

### Delivery path

- **Fresh success:** encode `adRewardClaimed` once; deliver directly to the claiming connection; deliver the same encoded frame to every **other** joined connection of the account. The claimer receives exactly one; other tabs update state silently.
- **Replay success:** deliver directly to the claiming connection only (the other tabs already received the original state, or recover it via `welcome`).
- **Other tabs:** if they have their own pending claim, they update `adReward` and keep waiting for their own result/error; no success toast.

### Precedence

`codec bad_message` → `not_joined` → `not_authenticated` (guest) → `ad_unavailable` (flag off/no repo) → `rate_limited` → latest replay success → `ad_cooldown` → atomic grant (repository failure → `ad_unavailable`). Matrix tests assert the overlapping cases exactly as in spec AC-17/AC-21.

### Metrics labels

Backend: new `cubeclicker_ad_claims_total` counter with `result`: `success`, `replay`, `cooldown`, `unavailable`, `rate_limited`, `unauthenticated`, `not_joined`, `error`. Codec-invalid frames are excluded and counted by the existing `messages_received invalid`. Message allow-lists add `claimAdReward`/`adRewardClaimed` to received/encoded/frames. Frontend counters are separate (no network).

## 6. Frontend state machine

### Panel states and transitions

| State | Entry | Events → next state |
| --- | --- | --- |
| `closed` | toggle closed | `OPEN` → `guest_gate` / `unavailable` / `available` / `cooldown` |
| `guest_gate` | guest, frontend enabled | `SIGN_IN` → `closed` (gate opens via `backToLogin`); account rejoin → `available`/`cooldown`/`unavailable` |
| `unavailable` (`unavailableReason: 'consent' \| 'script' \| 'flag'`) | account without `adReward`, init failure, consent denial, backend mismatch | `CLOSE` → `closed`; no `Watch ad`. Copy: consent → `Ads need your consent to load.`; script → `Ads are unavailable.`; flag → `Ad rewards are unavailable right now` |
| `available` | `adReward` present and timer zero | `WATCH` → `loading` |
| `loading` | Watch clicked | consent granted + init true → `prompt`; consent denied → `unavailable`; init false → `unavailable` |
| `prompt` | `beforeReward`/confirmation | `CONFIRM` → `playing`; dismiss/close → `available` |
| `playing` | `showAdFn` called | `AD_VIEWED` → `claiming`; `AD_DISMISSED`/`DONE(no-fill/error)` → `retry` or `available` |
| `claiming` | pending claim persisted/sent | `CLAIM_ACK` → `claimed`; `CLAIM_COOLDOWN` → `cooldown`; retryable error/offline → `retry`; definitive error/expiry → `expired` |
| `claimed` | success ack | `TICK`/cooldown → `cooldown` |
| `cooldown` | server cooldown | `TICK` zero → `available` |
| `retry` | no-fill/script/network/retryable claim error | `WATCH` → `loading`; expiry → `expired` |
| `expired` | pending 23 h expiry/definitive failure | `Get help` notice visible; `CLOSE` → `closed` |

`TICK` is a one-second local countdown from the server-derived remaining value; it does not call the server. `AD_VIEWED` is the only event that creates a claim. `DONE('viewed')` is metrics/cleanup only. The countdown is `role="timer"`/`aria-live="off"`; `role="status"` is reserved for claim-result/availability announcements.

### Provider selection and consent

- Default: `VITE_AD_PROVIDER=fake` in development/tests; the fake provider is deterministic and performs no network I/O. Its development default mode is `viewed` (manual UI exercise); tests inject their own mode. A production build with `VITE_ADS_ENABLED=true` requires `VITE_AD_PROVIDER=adsense`; production `fake` fails config.
- Owner-only dev real mode: `VITE_ADS_ENABLED=true`, `VITE_AD_PROVIDER=adsense`, valid `VITE_ADSENSE_CLIENT`; the real adapter adds `data-adbreak-test="on"` only when `dev === true`.
- Consent: `ensureConsent()` before `init`; default unconfigured gate returns false and shows `Ads need your consent to load.`; no script/request/cooldown.
- Factories: `createAdSenseAdProvider({ client, dev, loadScript, onInterruption })` and `createFakeAdProvider({ mode, onInterruption? })`; `onInterruption` is the session's `setAdInterruption`.
- `FreeLootboxPanel` props are pinned: `mode`, `adReward?`, `adClaim?`, `adsConfig`, `adProvider`, `supportUrl`, `reducedMotion`, `onClaim(claimId)`, `onSignIn()`, `onClose()`, `createClaimId?`. App supplies them; the panel does not persist or send a claim itself.
- `AdSenseAdProvider.init` is the only place that inserts the external script; `showRewarded` calls `adConfig`/`adBreak` only after ready. `onInterruption` is called `true` in `beforeAd` and `false` in `afterAd`/`adBreakDone`.

### Interruption contract

- New `OnlineGameSession.setAdInterruption(active: boolean): void`; idempotent; publishes `adInterrupted` in `MultiplayerSnapshot`.
- The session's `canRun()` includes `!adInterrupted`; while interrupted, simulation `advance`, input dispatch, rotation/spectate sends and clock-based play progression are frozen. The claim send is allowed because it goes directly through the transport, not the gameplay gate.
- Audio is absent; the “mute” step is a documented no-op.
- `beforeAd` calls it synchronously; `afterAd` and `adBreakDone` call it false (idempotent). A no-ad/error path never pauses for long.

### Pending claim lifecycle

- The session records `joinedAccountId` from the `welcome`/`worldEntered` identity (`identity.kind === 'account'`); `claimAdReward` is account-only and a guest no-op. `GameSessionOptions.storage` is an optional test seam defaulting to a guarded `window.localStorage`; the account-scoped key is read/written only for the current `joinedAccountId`.
- On `AD_VIEWED`, panel creates a fresh `claimId` (`crypto.randomUUID()` via injected factory in tests), calls `session.claimAdReward(claimId)`.
- Session persists `{ claimId, watchedAtMs, nextRetryAtMs, attempts }` under `cubeclicker.ad.pending.<accountId>` **before** sending; sets `adClaim.status='pending'`; sends if connected/welcomed, otherwise waits.
- Retry triggers: initial failure, reconnect after account welcome, reload after account welcome, `online` event, and a `setTimeout` backoff `1s, 2s, 4s, 8s, 16s, 30s` (cap). It always reuses the same `claimId`.
- On matching `adRewardClaimed` success: clear the pending entry, set `adClaim.status='success'`, adopt `adReward`, show the success toast once.
- On `ad_cooldown`: clear (definitive), set cooldown and show `Get help`; on `bad_message`/`not_authenticated`: clear and show `Reward not confirmed` + `Get help` link to `/help.html`; on `ad_unavailable`/`rate_limited`/transient `not_joined`/network: keep and retry.
- Expiry at 23 h: clear, set `adClaim.status='expired'`, show `Reward not confirmed` + `Get help` link to `/help.html` (distinct from the donation `Support CubeClicker` link); never silent.
- Account-scoped key; a different account never reads it. If `localStorage` throws, keep in memory and warn in the panel.

### Multi-tab coordination

- The server owns the cooldown; every fresh success is direct to the claimer and fanned to other tabs. Other tabs update `adReward` and never toast.
- A tab with its own pending `claimId` keeps it; its own success/error resolves it. A stale `adReward` with an older `lastClaimedAt` is ignored; no client-side `economyUpdate` guard (absolute adoption).
- Reconnect reconciles `welcome` then replays the pending claim; if the server's latest claim is the pending id, replay succeeds without a second grant.

### Donation

`loadAdsConfig` sets `supportUrl` only for an absolute HTTPS URL with a host; otherwise `null` and no link. `SupportLink` renders one anchor per component (`Hud` and panel), `target="_blank"`, `rel="noopener noreferrer"`, no fetch/backend/tracking. The link is independent of ads being enabled.

## 7. Backend behavior

- **Flag:** `AD_REWARD_ENABLED=false` → no `adReward` in account placement; `claimAdReward` → `ad_unavailable`, no DB write. `true` → account placement carries `adReward` (null timestamps before first claim). `GameConfig.adRewardEnabled?: boolean` is optional to avoid a typecheck ripple across existing config literals; `loadGameConfig` always populates it and the hub treats `=== true` as enabled. Dashboard-owned; `undefined`/missing and empty read false; a non-empty invalid value fails startup naming the variable.
- **Join/rejoin:** load `findAdRewardState(accountId)` when the flag is on; store on `Member.adReward`; compute `adRewardState` with the server clock; include in `placementFor` for accounts only. Rejoin keeps the in-memory member state; fresh join reads.
- **Claim:** handler checks flag/account/rate; calls repository `claimAdReward`; on success updates every member of the account (`economy`, `customization`, `adReward`), applies the revision-guarded economy snapshot, queues/flushes `economyUpdate`, broadcasts `customizationUpdate`, then sends the direct `adRewardClaimed` and fans out to other joined account connections. On replay: direct only. On cooldown/error: no state change, closed error.
- **Rate limit:** per-account trailing-second window `AD_CLAIM_RATE_LIMIT_PER_SECOND = 5`; map pruned per attempt and removed when the last member of the account leaves; exceeding returns `rate_limited` before replay/cooldown.
- **Errors:** guest `not_authenticated`; not joined `not_joined`; flag off/no repo `ad_unavailable`; repository throw `ad_unavailable` (metric `error`); cooldown `ad_cooldown`; invalid codec `bad_message` (no ad metric; existing invalid metric).
- **Logging/metrics:** no new PII log event; existing Pino redaction unchanged. Increment `cubeclicker_ad_claims_total` at every claimed branch and update message-type metrics. The direct + other fan-out is encoded once; `frames_sent` observes each recipient.
- **State order:** update authoritative member state before sending; the direct claim result and the `customizationUpdate`/`economyUpdate` are all emitted from the same post-write state. A stale economy result is rejected by the existing `economy_revision` guard; the client adopts absolute `economyUpdate` totals.

## 8. Build and deploy

- **`src/frontend/scripts/check-ads-txt.mjs`** (Node ESM, no dependency):
  - Reads `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, optional `ADS_TXT_PATH` (test seam; default `dist/ads.txt`) and `VITE_AD_PROVIDER` only for a readable diagnostic.
  - Ads disabled: accepts a comment-only placeholder, prints `ads.txt: ads disabled; placeholder accepted.`, exits `0`.
  - Ads enabled: requires a valid `ca-pub-` client and a line `google.com, pub-<digits>, DIRECT, f08c47fec0942fa0`; on missing/mismatch prints `ads.txt: missing matching seller line for <client>` to stderr and exits `1`; on success prints `ads.txt: seller line verified.` and exits `0`.
  - Wired as `vite build && node scripts/check-bundle-budget.mjs && node scripts/check-ads-txt.mjs` in `src/frontend/package.json`. No dependency/lockfile change. The task records a negative enabled build failure and a green dark build in the build log.
- **Vercel:** `src/frontend/vercel.json` rewrite excludes `/ads.txt` and `.html` paths so static files win; legal/info pages (including `/help.html`) live in `src/frontend/public/*.html`; `ads.txt` in `public/ads.txt`. The deployed smoke fetches `ads.txt` as `text/plain` (not index HTML) and the six legal/info pages as `text/html`.
- **Env:** `VITE_ADS_ENABLED`, `VITE_ADSENSE_CLIENT`, `VITE_AD_PROVIDER`, `VITE_SUPPORT_URL` are public build-time values. `AD_REWARD_ENABLED` is a non-secret backend boolean, **dashboard-owned** on the existing Render services; `undefined`/missing/empty = false (intentional), a non-empty invalid value fails startup, and it is not added to the eleven-name deploy guard/nine-name sync. A Blueprint recreation defaults ads off; the owner re-enables it. README/deployment docs record this.
- **CSP:** no CSP exists today; there is no CSP change in v1. A future CSP must allow-list the AdSense/CMP domains; noted in security docs.
- **Containers:** no new service/image/port/WebSocket endpoint/secret. `compose.yaml` only passes the five ad config names with safe defaults to the existing services; `compose.smoke.yaml`, Dockerfiles and `server.ts` stay unchanged. `podman compose up` and `npm run smoke` remain the local path; real ads are manual.

## 9. Observability

- **Backend:** `cubeclicker_ad_claims_total` labels exactly `success`, `replay`, `cooldown`, `unavailable`, `rate_limited`, `unauthenticated`, `not_joined`, `error`; message allow-lists add `claimAdReward`/`adRewardClaimed`. Catalog count becomes 31; all pinned counts/allow-lists updated. No claimId/accountId/userId/playerId labels.
- **Frontend:** pure counters in `ads/metrics.ts` for menu opens, ad requests, each `AdBreakStatus`, viewed/dismissed, claim attempt/success/cooldown/error. `PerfOverlay` gets an optional `adMetrics` prop and renders a sixth `Ads` row only when the existing `VITE_PERF_OVERLAY` flag is on; no network/PII.
- **Manual:** real fill/view/CPM, policy-copy review, CMP behavior in EEA/UK/CH, and AdSense/domain approval are owner-owned evidence in the build log. CI/smoke use the fake provider/injected loader only.

## 10. Testing strategy

- **Backend unit:** `game/ads.test.ts` (constants, cooldown/claim-id helpers); `game/config.test.ts`; `game/protocol.test.ts` (codec/bounds/ISO/error codes); `auth/economy-repository.test.ts` (grant, latest replay, after-later-claim, after-cooldown, restart, concurrency, revision, no partial write); `observability/metrics.test.ts` (31-entry catalog, labels, invalid exclusion); DB tests (`migration-008`, schema contract/bootstrap/migration lists).
- **Backend integration:** `hub.test.ts` (flag off, guest, precedence, rate limit, cooldown boundary, direct+other fan-out, replay, reconnect, no grant on error); `app.test.ts` (account join placement, claim round-trip, flag-off omission); PostgreSQL migration/contract tests when available.
- **Frontend unit:** `ads/config.test.ts` (five values, dark default, provider/client/URL validation); `provider-selection.test.ts` (dev fake default, explicit adsense, production fake rejection); `consent.test.ts` (TCF `__tcfapi` absent/denied/accepted/gdpr-false/change/timeout); `provider.test.ts`/`callback-matrix.test.ts`/`fake-provider.test.ts` (status union/order/claim trigger/failure); `adsense.test.ts` (injected loader/global, dev attribute, `adConfig`/`adBreak`, no network); `pending-claim.test.ts` (persist, reload, reconnect, backoff, 23 h expiry, definitive/retryable error set, server-error-after-commit, storage failure); `metrics.test.ts`; `game/parts-v3.test.ts` (derived 75/25 + per-part odds); UI tests (toggle, deferred load/retry, panel disclosure/pagination/countdown/guest `backToLogin`/flag mismatch/three unavailable reasons/outcomes/keyboard/reduced motion/policy copy, donation link, help link, HUD, PerfOverlay); `session.test.ts` (claim lifecycle, `setAdInterruption`, pending replay, stale merge, reconnect); protocol parity; build/checker/legal-page tests.
- **E2E/container:** local and deployed smoke never load the real script; deployed smoke checks `/ads.txt` (`200`, `text/plain`, not SPA HTML) and the six legal/info pages, including `/help.html` (`200`, `text/html`). Real ad fill/view is manual owner evidence.
- **Coverage:** `npm run coverage` — ≥80% statements/branches/functions/lines per workspace; no new feature exclusions, while the existing documented composition-root exclusions (`src/backend/src/server.ts`, `src/frontend/src/main.tsx`) remain. Commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`, `npm run smoke`.

## 11. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Forged claim (no web SSV) | Server cooldown + claimId latest replay + 5/s rate limit + flag; residual one in-game reward/24 h documented; no “verified” claim. |
| Watched-ad reward loss on lost response/reload/reconnect | AC-32/33 pending claim in account-scoped storage, same-ID retry/backoff, reconnect replay, server-error-after-commit replay, 23 h expiry `Get help` notice to `/help.html`. |
| Two-tab race/double grant | Conditional upsert with cooldown/claim-id WHERE; one winner; direct+other fan-out; concurrency tests. |
| localStorage unavailable/expiry | In-memory fallback + warning; 23 h expiry with `Get help` notice; never silent. |
| Ad-block/no-fill/dismiss/timeout | No cooldown consumption; pinned retry/unavailable states; fake-provider matrix. |
| AdSense/H5/domain delay | Dark defaults; config-only enablement; `ads.txt` build gate; owner actions in § 13. |
| CMP/consent/legal | Consent gate default false; certified CMP owner adapter; audience/age section; legal review prerequisite. |
| Bundle headroom (~4 KB) | Lazy panel/deferred chunk, paginated disclosure (not 1,340 mounted), measure current build; budget user-owned and never silently raised. |
| Policy copy/odds | Derived v3 odds, all-parts pagination, exact opt-in/reward/no-reward copy, Ad label, no misleading support copy; tests. |
| Large disclosure/scroll | 50-row pagination, exact 27-page count, accessible controls; no huge always-mounted list. |
| Schema/migration drift | Migration 008 + schema.sql/contract/bootstrap/migration-list tests updated together; idempotent DDL. |
| Real-ad untestability in CI | Fake provider/injected loader only; owner manual real-ad evidence. |

## 12. Task map (seeds `tasks.md`; not written here)

Every task is a single coherent change. `files_owned` is exclusive; `[P]` means the task has no shared-file contact with other tasks ready at the same point. Verify commands are pre-gates; T15 runs the full suite/coverage/build/smoke.

### T1 — Backend ad constants, claim-id helpers and `AD_REWARD_ENABLED` `[P]`
depends_on: —
files_owned: `src/backend/src/game/ads.ts`, `src/backend/src/game/ads.test.ts`, `src/backend/src/game/config.ts`, `src/backend/src/game/config.test.ts`
scope: missing/empty `AD_REWARD_ENABLED` → false; non-empty invalid → startup error naming the variable.
verify: `npm test -w @cubeclicker/backend -- src/game/ads.test.ts src/game/config.test.ts` → `'' → false`, `'yes' → throw`; `npm run typecheck -w @cubeclicker/backend`
acceptance: AC-1 (backend flag), AC-3

### T2 — Protocol contract in both mirrors `[P after T1]`
depends_on: T1
files_owned: `src/backend/src/game/protocol.ts`, `src/backend/src/game/protocol.test.ts`, `src/frontend/src/multiplayer/protocol.ts`, `src/frontend/src/multiplayer/protocol.test.ts`
scope: strict canonical ISO round-trip; non-ISO fixture rejection.
verify: `npm test -w @cubeclicker/backend -- src/game/protocol.test.ts`; `npm test -w @cubeclicker/frontend -- src/multiplayer/protocol.test.ts` → `11/28/2026` and date-only rejected; both typechecks
acceptance: AC-14, AC-15

### T3 — Migration 008 and schema contract `[P]`
depends_on: —
files_owned: `src/backend/src/db/migrations/008_rewarded_ads.sql`, `src/backend/src/db/migration-008.test.ts`, `src/backend/src/db/schema.sql`, `src/backend/src/db/schema-contract.ts`, `src/backend/src/db/schema-contract.test.ts`, `src/backend/src/db/schema-contract-postgres.test.ts`, `src/backend/src/db/schema-bootstrap-postgres.test.ts`, `src/backend/src/db/migrate-cli.test.ts`, `src/backend/src/db/migrate-runner.test.ts`
verify: `npm test -w @cubeclicker/backend -- src/db/migration-008.test.ts src/db/schema-contract.test.ts src/db/schema-contract-postgres.test.ts src/db/schema-bootstrap-postgres.test.ts src/db/migrate-cli.test.ts src/db/migrate-runner.test.ts`; `npm run typecheck -w @cubeclicker/backend`
acceptance: AC-16

### T4 — Repository claim/replay `[P after T1,T3]`
depends_on: T1, T3
files_owned: `src/backend/src/auth/economy-repository.ts`, `src/backend/src/auth/economy-repository.test.ts`
verify: `npm test -w @cubeclicker/backend -- src/auth/economy-repository.test.ts`; `npm run typecheck -w @cubeclicker/backend`
acceptance: AC-18, AC-20, AC-33 (server-side)

### T5 — Metrics catalog and label allow-lists `[P]`
depends_on: —
files_owned: `src/backend/src/observability/metrics.ts`, `src/backend/src/observability/metrics.test.ts`
verify: `npm test -w @cubeclicker/backend -- src/observability/metrics.test.ts`; `npm run typecheck -w @cubeclicker/backend`
acceptance: AC-25

### T6 — Hub claim, placement, direct + other-tab fan-out `[seq]`
depends_on: T1, T2, T4, T5
files_owned: `src/backend/src/game/hub.ts`, `src/backend/src/game/hub.test.ts`, `src/backend/src/app.test.ts`
verify: `npm test -w @cubeclicker/backend -- src/game/hub.test.ts src/app.test.ts`; `npm run typecheck -w @cubeclicker/backend`
acceptance: AC-3, AC-15, AC-16, AC-17, AC-19, AC-21, AC-33 (server side)

### T7 — Frontend ads config, provider seam, consent `[P]`
depends_on: —
files_owned: `src/frontend/src/ads/config.ts`, `src/frontend/src/ads/config.test.ts`, `src/frontend/src/ads/provider.ts`, `src/frontend/src/ads/provider.test.ts`, `src/frontend/src/ads/callback-matrix.test.ts`, `src/frontend/src/ads/fake-provider.ts`, `src/frontend/src/ads/fake-provider.test.ts`, `src/frontend/src/ads/adsense.ts`, `src/frontend/src/ads/adsense.test.ts`, `src/frontend/src/ads/provider-selection.test.ts`, `src/frontend/src/ads/consent.ts`, `src/frontend/src/ads/consent.test.ts`
scope: TCF v2 `__tcfapi` production gate (absent false; gdpr-false true; purposes 1/2, personalized 3/4; timeout/error false; change events), injected fake global; no backend secret/config.
verify: `npm test -w @cubeclicker/frontend -- src/ads/config.test.ts src/ads/provider.test.ts src/ads/callback-matrix.test.ts src/ads/fake-provider.test.ts src/ads/adsense.test.ts src/ads/provider-selection.test.ts src/ads/consent.test.ts` → absent/denied/accepted/gdpr-false/change/timeout cases; `npm run typecheck -w @cubeclicker/frontend`
acceptance: AC-1 (frontend config), AC-9, AC-10, AC-11

### T8 — Pending claim store and frontend counters `[P after T7]`
depends_on: T7
files_owned: `src/frontend/src/ads/pending-claim.ts`, `src/frontend/src/ads/pending-claim.test.ts`, `src/frontend/src/ads/metrics.ts`, `src/frontend/src/ads/metrics.test.ts`
scope: definitive (`ad_cooldown`, `bad_message`, `not_authenticated`) vs retryable (`ad_unavailable`, `rate_limited`, transient `not_joined`, network) classification; pending store/metrics.
verify: `npm test -w @cubeclicker/frontend -- src/ads/pending-claim.test.ts src/ads/metrics.test.ts` → error-set/backoff/expiry cases; `npm run typecheck -w @cubeclicker/frontend`
acceptance: AC-26, AC-32, AC-33

### T9 — Free-lootbox UI, donation/help links and styles `[seq]`
depends_on: T2, T7, T8
files_owned: `src/frontend/src/game/parts-v3.ts`, `src/frontend/src/game/parts-v3.test.ts`, `src/frontend/src/ui/FreeLootboxToggle.tsx`, `src/frontend/src/ui/FreeLootboxToggle.test.tsx`, `src/frontend/src/ui/DeferredFreeLootboxPanel.tsx`, `src/frontend/src/ui/DeferredFreeLootboxPanel.test.tsx`, `src/frontend/src/ui/FreeLootboxPanel.tsx`, `src/frontend/src/ui/FreeLootboxPanel.test.tsx`, `src/frontend/src/ui/SupportLink.tsx`, `src/frontend/src/ui/SupportLink.test.tsx`, `src/frontend/src/ui/app.css`, `src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/app.css.test.ts`, `src/frontend/src/ui/game-view.css.test.ts`
scope: export `LOOT_WEIGHT`/`deriveLootOdds()` and render derived odds; failed/expired `Get help` → `/help.html`; `unavailableReason` three copies; no help-page ownership.
verify: `npm test -w @cubeclicker/frontend -- src/game/parts-v3.test.ts src/ui/FreeLootboxToggle.test.tsx src/ui/DeferredFreeLootboxPanel.test.tsx src/ui/FreeLootboxPanel.test.tsx src/ui/SupportLink.test.tsx src/ui/app.css.test.ts src/ui/game-view.css.test.ts` → derived 75/25 + per-part values, three unavailable copies, `/help.html` link; `npm run typecheck -w @cubeclicker/frontend`
acceptance: AC-4, AC-5, AC-6, AC-7, AC-8, AC-12, AC-13, AC-22, AC-30, AC-34 (UI)

### T10 — Session claim lifecycle, interruption and pending replay `[P]`
depends_on: T2, T8
files_owned: `src/frontend/src/game/session.ts`, `src/frontend/src/game/session.test.ts`, `src/frontend/src/multiplayer/server-state.test.ts`
scope: session persists the panel-created claim id before sending; definitive/retryable error set; reconnect/reload/online replay.
verify: `npm test -w @cubeclicker/frontend -- src/game/session.test.ts src/multiplayer/server-state.test.ts` → persistence/replay/error-set cases; `npm run typecheck -w @cubeclicker/frontend`
acceptance: AC-12, AC-15, AC-19, AC-32, AC-33

### T11 — App, HUD and PerfOverlay wiring `[seq]`
depends_on: T7, T8, T9, T10
files_owned: `src/frontend/src/App.tsx`, `src/frontend/src/App.test.tsx`, `src/frontend/src/ui/Hud.tsx`, `src/frontend/src/ui/Hud.test.tsx`, `src/frontend/src/ui/PerfOverlay.tsx`, `src/frontend/src/ui/PerfOverlay.test.tsx`
verify: `npm test -w @cubeclicker/frontend -- src/App.test.tsx src/ui/Hud.test.tsx src/ui/PerfOverlay.test.tsx`; `npm run typecheck -w @cubeclicker/frontend`
acceptance: AC-2, AC-3, AC-8, AC-15, AC-22, AC-26, AC-34

### T12 — Static assets, legal/info pages, `ads.txt` build gate `[seq]`
depends_on: —
files_owned: `src/frontend/public/ads.txt`, `src/frontend/public/privacy.html`, `src/frontend/public/cookies.html`, `src/frontend/public/terms.html`, `src/frontend/public/about.html`, `src/frontend/public/how-to-play.html`, `src/frontend/public/help.html`, `src/frontend/scripts/check-ads-txt.mjs`, `src/frontend/src/build/check-ads-txt.test.ts`, `src/frontend/src/build/vercel-config.test.ts`, `src/frontend/src/docs/legal-pages.test.ts`, `src/frontend/vercel.json`, `src/frontend/package.json`, `compose.yaml`
scope: six legal/info pages including help; checker validates non-empty client even disabled; build/rewrite; compose env pass-through only.
verify: `npm test -w @cubeclicker/frontend -- src/build/check-ads-txt.test.ts src/build/vercel-config.test.ts src/docs/legal-pages.test.ts` → invalid disabled client case; `npm run build -w @cubeclicker/frontend` (dark); record a deliberate `VITE_ADS_ENABLED=true VITE_ADSENSE_CLIENT=ca-pub-1234567890123456` placeholder failure with the pinned message/exit 1; `grep` compose for the five names/defaults
acceptance: AC-23, AC-24, AC-29 (compose env)

### T13 — Container/deployed smoke checks `[seq]`
depends_on: T12
files_owned: `tests/e2e/smoke.mjs`, `tests/e2e/deployed-smoke.mjs`
scope: local/deployed smoke check `/ads.txt` and the six legal/info pages including `/help.html`.
verify: `node --check tests/e2e/smoke.mjs`; `node --check tests/e2e/deployed-smoke.mjs`; `npm run smoke` → all checks pass, including `/help.html`
acceptance: AC-23, AC-24, AC-28

### T14 — Documentation and glossary `[seq]`
depends_on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13
files_owned: `README.md`, `docs/architecture/realtime.md`, `docs/architecture/observability.md`, `docs/architecture/frontend-rendering.md`, `docs/architecture/vercel-render-neon.md`, `docs/architecture/deployment.md`, `docs/architecture/containerization.md`, `docs/product/glossary.md`
scope: document the six legal/info pages including `/help.html`, the failed/expired `Get help` route (distinct from the donation link), the TCF consent gate and the compose env pass-through.
verify: greps for the five values, `AD_REWARD_ENABLED` dashboard/empty rule, `ads.txt`, `/help.html`, `__tcfapi`, protocol/message names, metric names, glossary terms; `npm run lint`
acceptance: AC-31
notes: propose `docs/features/README.md` row diff; orchestrator applies (orchestrator-owned).

### T15 — Verify and integrate `[seq]`
depends_on: T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T14
files_owned: `docs/features/rewarded-ads-monetization/build-log-T15.md`
verify: `npm run lint`; `npm run typecheck`; `npm test`; `npm run coverage`; `npm run build`; `npm run smoke`; negative `check-ads-txt` evidence; `git diff` limited to the five `compose.yaml` env lines; `compose.smoke.yaml`, Dockerfiles, `src/backend/src/server.ts` and `render.yaml` unchanged
acceptance: all ACs; AC-27, AC-28, AC-29
notes: full evidence in the build log; no new feature coverage exclusions (existing composition-root exclusions remain); real-ad/CMP/legal evidence is owner-supplied and recorded separately.

**Parallel summary:** T1, T3, T5 and T7 are disjoint starting points; T2 starts after T1. T4 starts after T1/T3; T8 starts after T7; T10 can run in parallel where its session file is disjoint; T9 is sequential because it owns the global styles; T6 is backend-sequential after T2/T4/T5; T11 is UI-sequential after T9/T10; T12 is sequential because it owns `package.json`/`vercel.json`/`compose.yaml`; T13 follows T12; T14/T15 are final. Backend `observability/metrics.ts` is owned only by T5; frontend `ads/metrics.ts` only by T8. No `[P]` task owns `package.json`, protocol mirrors, `hub.ts`, `session.ts`, `App.tsx`, global styles, `vercel.json` or those metrics files alongside another task.

## 13. Out of scope and owner actions

**Out of scope:** shop, subscription, paid cosmetics, paid lootboxes, currency sales, display/banner/interstitial/pre-roll/autoplay ads, ad mediation, guest rewards, claim ledgers, a custom CMP, new services/containers/ports/secrets, new npm dependencies, payment processing, and real-ad automation in CI.

**Owner actions (not assumed):**

- Approved AdSense account and accepted H5 Games Ads application.
- Custom domain attached; AdSense site approval; real `ads.txt` seller line replacing the placeholder.
- Google-certified CMP selection/configuration (client-side TCF `__tcfapi` adapter ships; no backend secret or new config) and EEA/UK/CH launch scope.
- Legal review of privacy/cookies/terms/About/How-to-play and the general-audience/COPPA/GDPR-K posture.
- `AD_REWARD_ENABLED=true` in each Render dashboard when ready; Blueprint recreation defaults it false.
- Real-ad fill/view and policy-copy verification; record manual evidence.
- `AD_REWARD_COINS` approval (Q-1: proposed 25; alternatives 10/50).
- Donation destination URL (`VITE_SUPPORT_URL`); hidden until supplied.
