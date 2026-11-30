---
feature: rewarded-ads-monetization
artifact: research
revision: 2
status: historical pre-spec checkpoint
created: 2026-11-28
updated: 2026-11-28
---

# Research — Rewarded Ads & Monetization (historical pre-spec checkpoint)

> **Status: historical pre-spec checkpoint.** This document records the evidence and options that informed `spec.md` (revision 3), `plan.md` (revision 3) and `tasks.md`. The decisions have since been made and are recorded in those artifacts; the findings here remain the evidence base, not a live decision log.
>
> **Date:** 2026-11-28

## Raw request (verbatim)

> I want to add a new feature.
>
> This game is a free game, so, I want to earn some money from people plays it.
>
> I though about adding some ads in order to gain money.
>
> This ads will be played if user wants to gain a free lootbox, so he needs to go to an specific menu to play the ad.
>
> Also, ads have cooldown. User can't play more than 1 ad per day.
>
> Please, investigate using context7 and also internet how we can implement this BEFORE implementing it.
>
> Provide me a summary of what you searched for and what you thought. We can gain money in different ways if you think is another method to gain money with this game.

## 1. What was searched, and how

**Google / AdSense (primary sources, re-read for this checkpoint):**

- H5 Games Ads sign-up and eligibility, including the by-application status and the approved-AdSense-account prerequisite.
- H5 Games Ads getting-started page, including the interstitial/rewarded formats and the full-screen placement rules.
- Ad Placement API reference: `adBreak()` and `adConfig()`, the rewarded call sequence, `beforeReward`/`adViewed`/`adDismissed`/`adBreakDone`, and the `placementInfo.breakStatus` values.
- Policies for ad units that offer rewards (reward types, opt-in, disclosure, random rewards, delivery, prohibited claims).
- Consent-management requirements for the EEA, the UK and Switzerland, and the IAB TCF version timeline.
- AdSense payment thresholds and payment timelines.

**Regulatory context (primary):**

- PEGI's 12 March 2026 announcement of the new interactive-risk rating categories, effective June 2026, including the default PEGI 16 for paid random items.
- PEGI's follow-up on re-rating existing digital-only games with paid random items from October 2026.
- The European Commission's Digital Fairness Act proposal, COM(2026) 1100 of 11 November 2026 (Articles 14–16 on virtual currency, paid variable rewards and pay-to-win/pay-to-progress for minors). It is a proposal, not adopted law.

**Vendor / market claims (labelled as such, not independently verified):**

- AppLixir (web-first rewarded video; vendor-stated CPMs, 5,000-DAU publisher threshold, TCF 2.4/Didomi integration).
- Poki and CrazyGames (portal distribution; revenue-share figures are industry-reported and not stated on the public developer pages we read).
- AdinPlay/Venatus, Ezoic, NitroPay and Playwire (contact-sales or traffic-minimum models; market claims, not verified contracts).
- Google Ad Manager (more complex for rewarded web; market claim).

**Context7 note:** Context7 is the project's source for library/framework documentation. The authoritative material for this research is Google's own product/policy documentation and this repository's specs/code, so those primary pages were read directly. No library API decision is at issue at this checkpoint.

**Internal verification (this repository):**

- `docs/features/coin-economy/spec.md`, `docs/features/spaceship-customization/spec.md`, `docs/features/remote-spaceship-customization/spec.md`, `docs/features/spending-upgrades/spec.md`.
- `docs/product/vision.md` and `docs/product/glossary.md` (the glossary is the current terminology authority).
- `src/backend/src/game/hub.ts`, `src/backend/src/game/parts-v3.ts`, `src/backend/src/game/economy.ts`, `src/backend/src/auth/economy-repository.ts`.
- `src/frontend/src/game/engine.ts`, `src/frontend/scripts/check-bundle-budget.mjs`, `src/frontend/vercel.json`, `src/frontend/index.html`.
- `docs/architecture/stack.md` and `docs/architecture/vercel-render-neon.md` (deployment facts only).

## 2. Executive summary

- **The requested flow is technically feasible.** Google's AdSense **H5 Games Ads / Ad Placement API** supports rewarded ads with an opt-in prompt and a client callback (`adViewed`) when the ad is completed. A dedicated "Free Lootbox" menu is exactly the kind of natural transition the policy expects.
- **The web API has no documented signed server-to-server reward callback.** Completion is a client-side signal; the backend can enforce a cooldown and add friction, but cannot prove the ad was watched. The residual risk is a forged claim for one free cosmetic per cooldown and must be documented honestly.
- **Policy is manageable but specific.** Rewards must be non-monetary, non-transferable and usable only inside CubeClicker. The reward must be disclosed before the ad, the ad must be affirmatively opt-in and dismissible without impeding play, and random rewards require prior odds disclosure plus an accessible list of all possible rewards.
- **Eligibility is the real blocker.** H5 Games Ads is by application and approval is not guaranteed; an approved AdSense account is required. A custom domain, real content pages (About/How-to-play/privacy/terms), a correct `ads.txt` at the root and a Google-certified CMP (for EEA/UK/Switzerland personalized ads) are owner actions. `*.vercel.app` is a weak long-term surface; a custom domain is strongly recommended.
- **The game-specific claim "12-part uniform catalog" is stale and must not be used.** The current catalog (v3, accepted with `remote-spaceship-customization`) has **1,351 rows, 1,340 lootable**, and a **rarity-weighted** draw: 75% rare / 25% epic aggregate (per-part ≈0.1119% rare, ≈0.0373% epic). Duplicates increment counts. This changes both reward value and the odds disclosure.
- **A free lootbox needs a key.** Cube completion already grants +1 lootbox and +1 key, so a one-box ad reward is roughly one extra cube completion. A lootbox-only reward would be stranded; the reward must include a key (or be a direct part/coin grant).
- **Ads are a small supplement at this scale.** At $4 CPM and 80% fill, 1,000 DAU with 30% participation and one ad/day is ≈$29/month; 10,000 DAU is ≈$288/month. One ad/day caps revenue at cents per participating user per day. Traffic is the main lever, and AdSense pays only after the $100 threshold.
- **The higher-revenue path is a deterministic cosmetic/supporter offer, not more ads.** A paid cosmetic shop or supporter pack avoids random-item regulation and has a much higher per-payer ceiling, but requires payments/tax/legal work and supersedes existing "no shop / no currency-priced cosmetics" non-goals.
- **Never sell random lootboxes.** PEGI now defaults games with paid random items to PEGI 16 (June 2026; existing games re-rated from October 2026), and the EU Digital Fairness Act proposal would ban paid variable rewards for minors and require odds/disable controls. Free, earned, cosmetic lootboxes are lower risk than paid ones.

## 3. Primary findings — Google AdSense H5 Games Ads / Ad Placement API

### 3.1 Product and eligibility (primary)

- **H5 Games Ads supports interstitials and rewarded ads** in HTML5 games. Rewarded ads are opt-in; interstitials are dismissible full-screen ads at natural breaks. Formats support display, TrueView and bumper video ([Get started with AdSense H5 Games Ads](https://support.google.com/adsense/answer/9959170)).
- **It is a by-application product.** "Account approval is not guaranteed as it is subject to partner eligibility"; an approved AdSense account is required before showing ads in H5 games ([Sign up for AdSense H5 Games Ads](https://support.google.com/adsense/answer/1705831)).
- **Site readiness is a prerequisite.** The site must be added to AdSense and approved/Ready; the AdSense code carries the publisher ID; an `ads.txt` file belongs at the domain root (authorized sellers). These are owner/account actions, not code tasks.
- **The API is the Ad Placement API**, loaded via the AdSense tag, not an npm package. It provides `adBreak()` and `adConfig()` ([Ad Placement API](https://developers.google.com/ad-placement/apis)).

### 3.2 Rewarded flow (primary)

The documented shape is:

```js
adConfig({ sound: 'on', preloadAdBreaks: 'auto' });

adBreak({
  type: 'reward',
  name: 'daily_free_lootbox',
  beforeAd: pauseAndMuteGame,          // synchronous; ad shows immediately after
  afterAd: resumeAndUnmuteGame,
  beforeReward: (showAdFn) => {        // only called if an ad is available
    // render the opt-in prompt; call showAdFn() only on a direct user action
  },
  adDismissed: () => { /* no reward; do not consume the cooldown */ },
  adViewed: () => { /* the ad completed; ask the server to grant */ },
  adBreakDone: (placementInfo) => { /* always last; log breakStatus */ },
});
```

Key documented details:

- `beforeReward(showAdFn)` is called only when a rewarded ad is available; the game renders its own reward prompt. `showAdFn()` must be called as part of a **direct user action** to watch an ad, otherwise the ad may not display.
- `beforeAd()` must pause and mute synchronously; `afterAd()` resumes and unmutes. `adViewed()` means the player watched to completion and the reward should be granted; `adDismissed()` means the player dismissed before completion and no reward should be granted.
- `adBreakDone(placementInfo)` is always called, even when no ad is shown, with `breakStatus` values including `notReady`, `timeout`, `invalid`, `error`, `noAdPreloaded`, `frequencyCapped`, `ignored`, `other`, `dismissed` and `viewed`. These are the states the UI must distinguish so a no-fill/error never consumes the cooldown.
- A fresh `adBreak()` should be called for each opportunity; calling while another ad is showing fails.
- Rewarded ads start with a prompt, can be dismissed, and the player can simply ignore the prompt. The game should treat "no ad shown" as normal.

### 3.3 No signed server-to-server reward proof for this web API (primary + inference)

The Ad Placement API reference documents **client callbacks only**: `adViewed` is the completion signal, and the game allocates the reward. This checkpoint found **no documented signed server-to-server reward callback for the web H5 Games Ads API**. AdMob's server-side verification (SSV) is documented for the mobile SDK, not for this web integration.

Consequence: the backend can enforce a cooldown and add a short-lived claim session/minimum duration, but it cannot cryptographically prove the ad was watched. The honest design is:

- treat the client's claim as untrusted input;
- enforce the cooldown server-side for accounts;
- bound the residual abuse (cosmetic-only, one per cooldown, non-transferable);
- document the limitation in the spec and in the menu's support copy.

Do not describe the reward as "verified by Google" or "AdSense-approved"; the policy also forbids implying Google verifies or endorses the reward.

### 3.4 Reward policy (primary)

From [Policies for ad units that offer rewards](https://support.google.com/adsense/answer/9121589):

- **Direct monetary items may not be offered as rewards under any circumstance** (cash, crypto, gift cards).
- **Indirect/non-monetary items are allowed** only if the reward is redeemable and usable **only within the publisher's platform/site/app**, is **non-transferable**, and (for discounts/vouchers for physical items) does not exceed 25% of the item's value. Game items, skins and extra lives are named examples.
- **Random rewards are allowed only if:**
  - the chance of random rewards is disclosed **before** the rewarded ad is presented (e.g. "watch this ad for a chance to receive a random reward");
  - details of **all possible rewards** are easily accessible (in the disclosure, a hover-over, or a linked details page), **including stating whether not receiving a reward is a possible outcome**;
  - the chance of receiving a reward is **greater than 0**.
- **Implementation requirements:**
  - clear, accurate and conspicuous disclosure of the required action and the reward **before each ad**; bundled/fixed-number ads must be disclosed;
  - rewarded ads must be served only after a user **affirmatively and unambiguously opts in** (a "yes"/"accept" button), must be **skippable/dismissible**, and skipping must **not impede or interfere with normal usage**;
  - no text or icons that mislead or incentivize a particular choice, such as "watch this ad to support our business";
  - the promised reward must be **delivered on completion**;
  - the publisher is **fully and solely responsible** for granting rewards and must not state or imply that Google verifies or endorses them.
- **Full-screen placement rules** ([H5 Games Ads guidance](https://support.google.com/adsense/answer/9959170)): full-screen ads must be at natural transitions; not before the app/page opens, not after it closes, not after another full-screen ad, not unexpectedly during content, not after every user interaction, not during continuous gameplay/heavy interaction, and not in a way that interferes with navigation. A dedicated "Free Lootbox" menu satisfies the "natural transition" intent; a pop-up during clicking does not.

For CubeClicker: a free cosmetic lootbox (with a key) is a permitted non-monetary, non-transferable, in-game reward. Because the lootbox contents are random, the menu must disclose the current odds and link to the full possible-reward list before the ad. The current odds are **75% rare / 25% epic aggregate** over **1,340 lootable parts** (see § 4); the details page should state the per-part chance (≈0.1119% rare, ≈0.0373% epic) or enough information to derive it. "No reward" is not a possible lootbox outcome, but failing to complete the ad means no reward, and the copy should say so.

### 3.5 Consent and privacy (primary)

- **EEA/UK:** since **16 January 2024**, Google requires a **Google-certified CMP integrated with the IAB TCF** when serving **personalized ads**. **Switzerland:** since **31 July 2024**. Traffic from a non-certified CMP may be eligible only for non-personalized or limited ads — so the precise statement is "required for personalized ads; without it, personalized serving is not eligible" rather than "no ads at all" ([Google consent management requirements](https://support.google.com/adsense/answer/13554116)).
- **TCF v2.3** is mandatory for TC strings generated on or after **1 March 2026**; non-compliance may default the ad request to Limited Ads ([Publisher integration with the IAB TCF](https://support.google.com/adsense/answer/9804260)).
- A CMP is also the natural place to collect consent for analytics/marketing, but that is general privacy compliance, not an AdSense-specific requirement. A privacy policy, cookie policy and terms page are expected for the AdSense site review and for GDPR/COPPA-type obligations.
- If the game is child-directed (or likely to be used by minors), personalized ads and data collection need a different posture (COPPA/GDPR-K, Google's child-directed treatment). This is a product/legal question, not a code detail.

### 3.6 Approval risk and the domain (market/community evidence, not primary)

- AdSense review of a JavaScript SPA/game can reject a site for **"low value content"** or insufficient content; this is widely reported in publisher communities and is **not** a formal Google rule we can cite. It is a risk, not a certainty.
- A **custom domain**, a real landing/About/How-to-play page, privacy/terms pages and a correct `ads.txt` materially improve the review surface. A `*.vercel.app` host is technically verifiable, but a custom domain is strongly recommended for a long-lived monetized game.
- **Owner action, not an assumption:** apply for AdSense/H5 Games Ads, wait for approval, attach the domain, publish `ads.txt`, and only then enable real ads. The feature can ship dark/disabled until that happens.

### 3.7 Payout mechanics (primary)

- AdSense pays when the account balance reaches the **payment threshold**. For a USD account the standard threshold is **$100** (other currencies have local equivalents, e.g. €70, £60); below it the balance rolls over ([Payment thresholds](https://support.google.com/adsense/answer/1709871)).
- Payments are monthly: earnings finalize after month-end and are issued between the 21st and 26th if the threshold is met and there are no holds ([Payment timelines](https://support.google.com/adsense/answer/7164703)).
- At the scale in § 7, the first payout can take months. Ads are not a near-term revenue fix below meaningful traffic.

## 4. Game-specific verification (against the named specs and current code)

The brief asked for the following claims to be verified. One is materially wrong against the current repository: the catalog is no longer 12 uniform parts.

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| 1 | Cube completion grants +1 lootbox and +1 key | `src/backend/src/game/hub.ts` (~line 1542) grants `{ lootboxes: 1, keys: 1 }` on cube completion; `src/frontend/src/game/engine.ts` (~line 794) mirrors it locally; `spaceship-customization` AC-1/AC-2; glossary `lootbox`/`key` | **Confirmed** |
| 2 | 12-part uniform catalog | The v1 `spaceship-customization` spec pinned 12 parts with uniform random selection, but it was superseded. `remote-spaceship-customization` (accepted) introduced v2 (30 parts, weighted rare 3 : epic 1) and v3: **1,351 rows / 1,340 lootable**, 11 slots, weighted draw **75% rare / 25% epic** aggregate; per-part ≈0.1119% rare, ≈0.0373% epic; 11 standard parts are always owned and never looted. Evidence: `src/backend/src/game/parts-v3.ts`, `docs/product/glossary.md` (`part`, `lootbox`), `remote-spaceship-customization` § Context | **CORRECTED — stale by two catalog revisions; do not use "12-part uniform"** |
| 3 | Duplicates only increment counts | `remote-spaceship-customization` Q-3: "duplicates increment counts and never convert"; `lootboxOpened` carries a `duplicate` boolean; glossary `lootbox reveal` names new/duplicate status | **Confirmed** |
| 4 | Keys are not purchasable | `spaceship-customization` non-goal "No key purchasing or key crafting"; `remote-spaceship-customization` non-goal "No ... part shop, currency-priced cosmetics"; no purchase path found in `src/**` | **Confirmed as of 2026-11-28** (a future shop would have to supersede the non-goals) |
| 5 | Accounts are server-authoritative | Hub validates `openLootbox`/`equipPart`, repository persists, `customizationUpdate` broadcasts; `spaceship-customization` AC-15/AC-16; `remote-spaceship-customization` § Context | **Confirmed** |
| 6 | Guests are ephemeral/session-local | Glossary `guest` ("no game state is persisted for guests"); engine-local customization; `spaceship-customization` non-goal "No guest persistence across reloads" | **Confirmed** |
| 7 | Guest-first vision | `docs/product/vision.md`: "no friction, no account required to play (accounts are optional and additive; guest play remains first-class)" | **Confirmed** |
| 8 | Real-time broadcasts + reconnect reconciliation | `economyUpdate` and `customizationUpdate` are account-scoped broadcasts; `welcome`/`worldEntered` carry persisted state on join/reconnect; `coin-economy` AC-14..AC-18; `spaceship-customization` § Real-time impact | **Confirmed** |
| 9 | Static SPA on Vercel | `docs/architecture/stack.md`; `docs/architecture/vercel-render-neon.md` (Vercel static frontend, Render backend, Neon Postgres) | **Confirmed** |
| 10 | Strict frontend bundle budget | `src/frontend/scripts/check-bundle-budget.mjs`: initial ≤ 150,000 B gzip, three ≤ 165,000 B, total ≤ 300,000 B. `remote-spaceship-customization` measured ≈99,970 B initial / ≈281,381 B total before the v3 catalog; adding the ≈14.4 KB catalog produced ≈114.4 KB initial / ≈295.8 KB total, leaving **≈4 KB total headroom**. The budget is user-pinned; never raised from the script. | **Confirmed — and tighter than "strict" suggests; measure the current build at spec time** |
| 11 | No privacy/terms/CMP/`ads.txt` in the repo | Repository glob found no `ads.txt`, privacy/cookie/terms pages, or CMP integration | **Confirmed** |
| 12 | No CSP currently configured | `src/frontend/vercel.json` has only cache headers; no `Content-Security-Policy` | **Confirmed** |
| 13 | No shop / no paid cosmetics / no monetization | `spending-upgrades` non-goal "No monetization, real-money purchases, or external payment"; `remote-spaceship-customization` non-goal "No targeted unlock, pity system, part shop, currency-priced cosmetics or battle pass" | **Confirmed — a paid shop is a new feature and an explicit supersession, not a small add-on** |

Additional verified game facts that matter to the reward design:

- **Coins:** `COINS_PER_CUBE = 5` (doubled by the speed bonus), `COINS_PER_MINI_CUBE = 0.1`; coins persist for accounts and are session-local for guests; upgrades are the main coin sink. A coin component in the ad reward has a real use, but its value must be balanced against cube/idle income (`src/backend/src/game/economy.ts`; `docs/product/glossary.md` `coins`).
- **Keys are 1:1 with lootboxes from cube completion** and are consumed with a lootbox on open; there is no other key source. A "free lootbox" reward without a key would be unusable.
- **The lootbox reveal is opener-only:** `lootboxOpened` carries the granted part/rarity/duplicate and the absolute inventory to the opener; other tabs get the inventory update without replaying the reveal. A rewarded-ad grant should reuse the inventory update path, not invent a second reveal channel.
- **Migration state:** the latest migration is `007_economy_revision.sql`; the next free number is `008` (verify at spec time). A cooldown column/table is the only likely schema change.
- **The repository already has an atomic upsert for customization grants** (`grantCustomization`) and a monotonic `economy_revision` for ordering economy writes. A rewarded-ad claim should be one atomic conditional write (grant + cooldown timestamp) so two tabs cannot both win.

## 5. Design implications (options, not decisions)

### 5.1 Reward options

The ad reward should be **deterministic in what is granted** (the randomness stays inside the lootbox's existing mechanic), and it must include a key if it includes a lootbox.

| Option | Grant | Perceived value | Policy / effort notes |
| --- | --- | --- | --- |
| **A — 1 lootbox + 1 key** | +1/+1 | ≈ one cube completion; low | Simplest; still needs the 75/25 odds + 1,340-part disclosure page because the box contents are random |
| **B — 2 lootboxes + 2 keys** | +2/+2 | Better; still modest | Same disclosure; more generous but no extra policy work |
| **C — 1 lootbox + 1 key + coins** (e.g. +10–25 coins) | +1/+1 + coins | More tangible; coins feed upgrades | Coins are deterministic and in-game-only; amount needs balance; policy is straightforward |
| **D — guaranteed-new-part crate** | server picks uniformly among the account's **unowned** lootable parts; fallback if all owned | Highest (no duplicate disappointment) | More server logic; odds are inventory-dependent, so the disclosure should say "one unowned part, each unowned part equally likely" and define the fallback. Only recommendable if the extra complexity is worth it |
| **E — fixed cosmetic / rotating part** | a specific part id (possibly rotating) | Depends on exclusivity | Deterministic and policy-simplest; may already be owned; rotating exclusivity can create FOMO — use carefully |

Recommendation (provisional): **A or C** for v1, with B as a tuning knob; D is the strongest player-value option but needs a per-user odds/fallback design before it can be policy-clean. The user must choose; this is not decided.

### 5.2 Guests — the identity vs. "no accounts" tension

The reward cannot be shown to a guest and then refused: the policy requires delivery on completion, and the ad must be opt-in with the reward disclosed up front. So the guest decision must be made **before** the ad starts.

| Option | Behavior | Pros | Cons |
| --- | --- | --- | --- |
| **G1 — Sign in to claim (recommended)** | Guests see the menu and a "Sign in to claim your free lootbox" gate; the ad is not shown until signed in; cooldown is server-side | Enforceable, persistent, no lost reward, simplest server model | Guests generate no ad revenue; tension with "no account required" — but the reward is optional/additive |
| **G2 — Session-local guest reward** | Guest watches the ad, gets the box/key in the ephemeral engine; cooldown in `localStorage`; "sign in to keep it" notice before the ad | Monetizes guests | Reward disappears on reload; cooldown is trivially bypassed; localStorage is user-editable; potential frustration |
| **G3 — No ads for guests** | The menu is hidden/disabled for guests | Cleanest guest experience | Lowest revenue |

This is a **product decision**, not a technical default. It must be an open question in the spec; do not silently resolve it.

### 5.3 Cooldown semantics

| Option | Rule | Notes |
| --- | --- | --- |
| **Rolling 24 h (recommended)** | Next claim allowed only after `now - last_successful_claim >= 24 h` | Timezone-proof, server-authoritative, matches "1 per day" fairly; the menu shows a countdown |
| **Calendar day (UTC)** | One successful claim per UTC date | Simple reporting; allows two claims close together around midnight UTC |
| **Calendar day (player-local)** | One per local date | Spoofable via timezone/clock; not server-authoritative; avoid |
| **Hard cap** | At most 1 successful claim per window; no stacking | Proposed; failed/dismissed/no-fill do **not** consume the cooldown |

Edge cases to pin in the spec: dismissal, no-fill/`noAdPreloaded`/`frequencyCapped`, ad-block/script-load failure, network failure after `adViewed` (retry; do not consume until the grant succeeds), two tabs claiming at once (one atomic winner), and reconnect while the claim is in flight (idempotency key / server state wins).

### 5.4 Abuse model without server-side ad proof

Because there is no documented signed web SSV:

- The client sends a claim after `adViewed`. A modified client can send it without watching.
- Server controls that are still worthwhile: the 24 h cooldown, a short-lived **ad-session token** issued on the "Watch ad" click (single use, expiry ~10 min), an optional minimum claim latency/duration, message rate limits, idempotency keys, structured logs and metrics.
- Residual risk: **one free cosmetic per cooldown per account**. Rewards are cosmetic and non-transferable; do not attach premium currency, competitive advantage, or anything tradeable.
- If a claim fails after the ad was viewed, retry the claim and do not consume the cooldown until the server confirms the grant. The policy requires delivery on completion; a silent failure is a policy and UX defect.
- Never describe the claim as "verified" or "Google-approved."

### 5.5 UX flow (policy-compliant)

1. A dedicated **"Free Lootbox" / "Daily Ad Reward"** menu, reachable from the existing UI (not a pop-up during play).
2. The menu shows: the exact reward (e.g. "+1 lootbox +1 key"), the **current loot odds** (75% rare / 25% epic) and a link/details view listing the **1,340 possible parts**, the cooldown state/countdown, the consent/privacy notice, and an "Ad" label.
3. An explicit **"Watch ad"** button (affirmative opt-in). Only that click calls `showAdFn()`.
4. `beforeAd`: pause and mute the game (and restore afterward with `afterAd`).
5. `adViewed`: show "Claiming…", ask the server, then reveal the granted lootbox/part or show a success toast; on failure, retry and keep the reward pending.
6. `adDismissed`: no reward, no cooldown; the menu stays available (or shows the normal "Watch ad" again).
7. `adBreakDone` statuses: `noAdPreloaded`/`frequencyCapped`/`timeout`/`error` → "No ad available right now, try later"; **no cooldown consumed**.
8. Ad blocker/script load failure: "Ads are unavailable" + retry later; no cooldown.
9. Success: show the next-available countdown; the menu updates on all tabs of the account.
10. Accessibility: keyboard operable, focus management, reduced-motion variant for the reveal, no forced full-screen modal that traps the user.

### 5.6 Technical integration shape (frontend and backend)

**Frontend (proposed, not decided):**

- An `AdProvider` seam: `init(config)`, `isAvailable()`, `showRewarded(callbacks)`, and a `FakeAdProvider` for tests/dev. The real `AdSenseAdProvider` lazy-loads the AdSense/Ad Placement script **only when the menu opens** — never in the initial bundle — and only after the CMP/consent gate has been satisfied where required.
- Publisher ID (`ca-pub-…`) is public build-time configuration (like the existing `VITE_*` values), not a secret. `data-adbreak-test="on"` only in development; production uses real ads only after approval.
- The menu itself should be a lazy chunk to protect the initial 150 KB budget; the total budget still counts it. Measure the current headroom at spec time; if the UI cannot fit, the budget is a user-owned change, not a silent override.
- No npm ad SDK is required; the AdSense script is an external third-party script and should be treated as a dependency/integration for the "ask first" boundary.

**Backend (proposed, not decided):**

- New client message (e.g. `claimAdReward`) carrying an ad-session/idempotency token; server validates the session, checks the cooldown atomically, grants `+1 lootbox +1 key` (or the chosen reward), updates every member of the account, and broadcasts `customizationUpdate`.
- Cooldown persistence: a nullable `last_ad_reward_at TIMESTAMPTZ` on `user_economy` (or a dedicated `ad_reward_claims` table if history/audit is wanted). Prefer one atomic conditional `INSERT … ON CONFLICT … DO UPDATE … WHERE` (or `UPDATE … WHERE`) so the grant and the cooldown timestamp commit together; two tabs cannot both win.
- The claim result should go **directly to the claiming connection** (`adRewardClaimed` or an error code), not only through the coalesced broadcast, so the UI can show success/failure deterministically. The existing `customizationUpdate` still updates other tabs.
- Cooldown state must reach the client on join/reconnect (e.g. an `adReward` field on `welcome`/`placement`, or a small status request when the menu opens). The spec must pin this; otherwise the menu cannot render the countdown correctly.
- New protocol/codec tests in both workspaces; new repository tests for the conditional claim and the multi-tab race; hub tests for success/cooldown/guest/no-fill paths.
- Reuse `economy_revision` ordering where relevant; a grant that is later than a stale result must not be overwritten by an older broadcast.

**Static assets / delivery:**

- `src/frontend/public/ads.txt` with the AdSense-provided seller line; verify `https://<domain>/ads.txt` returns `text/plain` and not the SPA's `index.html`. The current catch-all rewrite (`/((?!assets/).*)` → `/index.html`) must exclude/allow `/ads.txt`.
- Privacy policy, cookie policy, terms and a How-to-play/About page as static or SPA routes; these are also AdSense review content.
- No CSP today. If a CSP is added later, allow-list the Google ad/consent domains; not required for v1, but the spec should note it as a future hardening item.
- Observability: counters for menu opens, ad requests, `adBreakDone` statuses, `adViewed`, `adDismissed`, claim attempts/successes/cooldown rejections/errors. Use the existing metrics/logging path and closed label allow-lists; do not add high-cardinality labels.

### 5.7 Real-time impact (feeds the spec's required section)

- **Shared/cross-client state:** none new. Ads and cooldowns are private to the account; other players never see them. The only shared effect is the existing account-scoped `customizationUpdate` when lootboxes/keys are granted.
- **Connection lifecycle:** on join, the account's cooldown state is delivered with the persisted customization (or fetched on menu open); on reconnect, the server's cooldown wins and the countdown re-renders. A claim in flight across a disconnect must be idempotent and must not double-grant.
- **Multi-client:** all tabs of one account share one cooldown. A successful claim in one tab updates the others via the existing account-scoped broadcast; an atomic conditional update prevents two simultaneous claims; the loser gets a `cooldown` result.
- **Server authority:** for accounts, the cooldown and the grant are server-authoritative; the client only reports that the ad completed. Guests (if allowed) are explicitly session-local and non-authoritative.
- **Identity vs. "no accounts":** the guest decision is the conflict to flag (G1/G2/G3 above); do not silently require accounts for a reward in a guest-first game.
- **Out of scope:** cross-client visibility of ad state, ad targeting data sharing, and any real-time ad synchronization between players.

### 5.8 Containerization / delivery impact (preliminary)

- **No new service, image, port, health signal, compose file or WebSocket endpoint.** The feature runs in the existing Vercel static frontend and Render backend; `podman compose up` and `npm run smoke` stay unchanged for the base flow (the smoke may gain an `ads.txt`/route check).
- **Static assets:** `ads.txt` and the privacy/terms pages ship in the existing Vercel build (`src/frontend/public` or SPA routes); `src/frontend/vercel.json` needs the rewrite/header checks so `ads.txt` is served at the root.
- **Environment-based config:** the AdSense publisher ID is public (`VITE_*`-style) and is baked into the frontend at build time; no new secret. If a chosen CMP requires a server-side key, that would be a new env name and must be re-evaluated — not expected for a client-side CMP.
- **Real ads are external:** they are disabled/dark until the owner has an approved account, domain and `ads.txt`; no backend deploy is required to turn them on, but a frontend rebuild with the publisher ID is.
- **CSP/consent:** no CSP today; a future CSP would need the Google ad/consent allow-list. The CMP is a client-side third-party integration.

### 5.9 Testing implications (for the eventual spec, not written yet)

- **Unit:** provider adapter/state machine (available, no-fill, dismissed, viewed, timeout, error), fake provider, cooldown math, reward composition, protocol codec, atomic repository conditional claim.
- **Integration:** hub claim success, cooldown rejection, two-tab race, guest branch, broadcast to all account connections, reconnect/`welcome` cooldown, idempotent retry.
- **E2E/container:** use the fake provider in the smoke/e2e path; real ads are not automatable in CI and are owner-verified manually with test ads in development. Fetch `ads.txt` in the deployed smoke; check the privacy/terms routes; keep the bundle-budget gate.
- **Coverage:** `npm run coverage`, ≥ 80% statements/branches/functions/lines per workspace, concrete assertions, no wildcard matchers, no exclusions. The real-adapter code should be testable via an injected script loader so it is not excluded from coverage.
- **Manual evidence:** real AdSense fill/view behavior, policy-copy review, CMP behavior in the EEA, and the owner's approval/domain proof; record screenshots/logs in the build log.

### 5.10 Compliance checklist (not legal advice)

- Privacy policy, cookie policy, terms; consent/CMP for EEA/UK/CH; minors/COPPA/GDPR-K posture if child-directed.
- Random-reward odds and all possible outcomes disclosed before the ad; "no reward" possibility stated; the odds page covers the current 75/25 and 1,340-part catalog.
- Affirmative opt-in; dismissible; skipping does not impede play; no misleading "support us" copy; reward delivered on completion; no Google endorsement claim.
- Full-screen placement at natural transitions only; not on load; not during continuous play.
- Free earned cosmetic lootboxes are lower risk than paid random items; **never sell random lootboxes**. If a deterministic cosmetic/supporter shop is added, handle payments/tax/VAT/refunds and the EU consumer-law withdrawal rules with counsel.
- PEGI: paid random items default to PEGI 16 from June 2026; existing digital-only games with paid random items are being re-rated from October 2026. The DFA proposal (COM(2026) 1100, 11 Nov 2026) would require odds/disable controls for paid variable rewards and ban them for minors; not law yet.

## 6. Monetization alternatives (comparison)

| Path | How it works | Effort | Revenue potential at CubeClicker's scale | Fit / constraints |
| --- | --- | --- | --- | --- |
| **Rewarded ads (requested)** | Opt-in video → free lootbox; 1/day | Medium (client + cooldown + policy pages) | Low at small DAU; cents per participating user/day | AdSense/H5 approval, no web SSV, guest/cooldown decisions, policy copy |
| **Deterministic cosmetic shop** | Direct purchase of specific parts/skins | Medium–high | Higher per payer; conversion-dependent | Stripe/payments, tax/VAT/refunds, legal; supersedes "no part shop / no currency-priced cosmetics" non-goals |
| **Supporter pack** | One-time cosmetic bundle + badge/nameplate | Low–medium | Good first paid SKU; low price point | Same payments/legal; cosmetic only; no random items |
| **Subscription** | Monthly supporter perks (cosmetic/badge) | Medium | Recurring, but churn and content expectations | Needs ongoing value; payments/legal; do not tie gameplay advantage |
| **Donations** | Ko-fi / GitHub Sponsors link | Near-zero | Low, but immediate | No product change; no reward entitlement needed; can be added now |
| **Portal distribution** | Publish on Poki/CrazyGames; portal ads/revenue share | Medium | Traffic + reported ~50–60% share (vendor/industry claim, not verified here) | Portal SDK/rules; may conflict with accounts/multiplayer/external links; product changes |
| **Display ads (non-rewarded)** | Banners/interstitials | Low | Very low CPM; UX damage | Not primary; full-screen guidance; ad blockers; skip |
| **Battle pass** | Seasonal progression track | High | Can be high, but content-heavy | PEGI 12 for time-limited offers; content debt; not fit for a small team |
| **Paid lootboxes** | Sell random items | Medium | High but predatory | **Avoid**: PEGI 16 default, DFA proposal bans for minors, gambling/regulatory risk; also conflicts with the existing no-shop/no-monetization non-goals |
| **Affiliate / merch** | Links or physical goods | Low | Low | Low fit; brand/ops overhead |

Revenue-share and CPM figures for AppLixir, Poki, CrazyGames, AdinPlay, Ezoic, NitroPay and Playwire are **vendor/industry claims**, not independently verified contracts. AppLixir's own page states typical **$4–15 CPM**, a **5,000 DAU minimum**, and **TCF 2.4 via Didomi**; Poki's public developer page does not state a share percentage.

## 7. Economics and scale

Formula (generic; cross-checked against vendor calculators):

```
daily revenue = (DAU × views per active user × fill rate ÷ 1,000) × CPM
```

Worked scenarios at **$4 CPM and 80% fill**:

| DAU | Participation | Ads/user/day | Views/day | Estimated revenue/month |
| ---: | ---: | ---: | ---: | ---: |
| 1,000 | 30% | 1 | 300 | ≈ $29 |
| 10,000 | 30% | 1 | 3,000 | ≈ $288 |
| 10,000 | 30% | 5 | 15,000 | ≈ $1,440 |

- At **$10 CPM**, multiply by 2.5; at **$15 CPM**, by 3.75. Thin geographies, low fill and ad blocking can cut the result 2–4×.
- **One ad/day is a hard cap per user.** At $4–15 CPM and 80% fill, one completed view is worth ≈ **$0.003–$0.012**; the brief's ≈$0.004–$0.015 range assumes a somewhat higher effective CPM/fill. Either way, the cap is cents per user per day.
- AdSense pays only after the **$100** threshold (USD); at $29/month a first payout can take months. At 10,000 DAU × 5 ads/day the monthly figure can clear the threshold, but that requires participation and fill that a 1/day design deliberately does not target.
- **Traffic is the main lever.** If current DAU/MAU is small, ads are not a meaningful revenue path yet; a supporter pack/donation may earn more per engaged user.

## 8. Recommendation (provisional — the user decides)

1. **Build the requested rewarded-ad v1 behind an `AdProvider` abstraction**, dark/disabled by default until the owner has an approved AdSense/H5 account, a domain and `ads.txt`. This keeps the game playable and the build green while approvals are pending.
2. **Use a policy-compliant reward:** a lootbox **plus its key**, optionally plus coins (A or C). Disclose the 75/25 odds and link the 1,340-part possible-reward list before the ad. Do not use the stale 12-part uniform copy.
3. **Enforce a server-authoritative rolling 24 h cooldown for accounts.** Failed/dismissed/no-fill/error must not consume it. Make the claim one atomic conditional write; all tabs share it.
4. **Decide guests explicitly.** Recommended: sign-in required to claim (gate before the ad), because the reward cannot be shown and then refused. Accept the revenue trade-off and flag the guest-first tension; alternatively allow a session-local reward with a "sign in to keep it" warning, understanding it is bypassable and lost on reload.
5. **Treat ads as a supplement, not the business model, until traffic is meaningful.** Pair with a **deterministic cosmetic/supporter pack** as the higher-revenue path and add **donations** immediately. Both need product/legal work; the shop also needs an explicit supersession of the existing no-shop/no-monetization non-goals.
6. **Never sell random lootboxes.** Keep the free earned cosmetic box; if a paid offer is added, make it deterministic (specific cosmetic/supporter bundle) and keep it cosmetic-only.
7. **Do not claim server-verified ad views.** The honest model is cooldown + session token + logging, with a documented residual risk of one forged free cosmetic per cooldown.

## 9. External prerequisites (owner actions, not assumptions)

These are **blocking for real ads**, but not for merging a dark/disabled feature:

1. **AdSense account approved** (identity/address verification; payment details).
2. **H5 Games Ads application accepted** — by application; approval is not guaranteed.
3. **Domain decision** — buy/attach a custom domain (recommended) and add the site to AdSense; `*.vercel.app` is a weak long-term review surface.
4. **`ads.txt` at the domain root** with the AdSense-provided seller line; verify it is served as `text/plain`, not swallowed by the SPA rewrite.
5. **Privacy policy, cookie policy, terms and About/How-to-play content** for the site review and privacy compliance.
6. **CMP selection/configuration** for EEA/UK/CH (Google-certified, IAB TCF; TCF v2.3-compliant). Decide whether EEA/UK traffic is in scope at launch.
7. **Real-ad verification** — test ads in development (`data-adbreak-test="on"`), then a real fill/view in production; this is manual, not CI.
8. **Current DAU/MAU and geography** — needed to judge whether ads can clear the $100 threshold; if not, prioritize the paid cosmetic/supporter path.
9. **Legal review** of the privacy/age/odds/lootbox posture; not legal advice from this document.

## 10. Open questions for the user (blocking the spec)

1. **Scope:** ads only, or hybrid ads + deterministic cosmetic/supporter shop? (Or a different path from § 6?)
2. **Reward:** 1 lootbox + 1 key; 1+1+coins; 2+2; or a guaranteed-new-part crate? Confirm the value you want per ad.
3. **Cooldown:** rolling 24 h (recommended) vs calendar day (UTC or local)? Is 1/day a hard cap, and do failed/dismissed/no-fill/error attempts avoid consuming it (recommended)?
4. **Guests:** sign in to claim (recommended), session-local reward with a "sign in to keep it" warning, or no ads for guests?
5. **Audience/age:** general audience, likely minors, or unsure? This determines the personalized-ads/COPPA/GDPR-K/CMP posture and whether ads are appropriate at all.
6. **AdSense/domain readiness:** is there an approved AdSense account? Are you willing to buy/attach a custom domain and publish privacy/terms pages? Or should the feature stay disabled until ready?
7. **Current DAU/MAU (and geography):** below ~5,000 DAU, ads are unlikely to clear the $100 payout in a reasonable time; do you want to proceed anyway as a foundation?

Additional spec-time questions (not user-blocking, but must be pinned): CMP provider and EEA scope; whether the ad menu is visible to guests in a disabled state; the exact reward constants; the cooldown column vs table; whether a guaranteed-new-part reward is worth the per-user odds complexity; the current bundle headroom.

## 11. Sources

### Primary (Google / regulators)

- Google AdSense Help — **Sign up for AdSense H5 Games Ads**: <https://support.google.com/adsense/answer/1705831>
- Google AdSense Help — **Get started with AdSense H5 Games Ads** (formats, full-screen rules): <https://support.google.com/adsense/answer/9959170>
- Google for Developers — **Ad Placement API** (`adBreak`, `adConfig`): <https://developers.google.com/ad-placement/apis>
- Google for Developers — **adBreak()** (callbacks, `placementInfo.breakStatus`): <https://developers.google.com/ad-placement/apis/adbreak>
- Google AdSense Help — **Policies for ad units that offer rewards**: <https://support.google.com/adsense/answer/9121589>
- Google AdSense Help — **Consent management requirements for the EEA, UK and Switzerland**: <https://support.google.com/adsense/answer/13554116>
- Google AdSense Help — **Publisher integration with the IAB Europe TCF** (TCF v2.3 timeline): <https://support.google.com/adsense/answer/9804260>
- Google AdSense Help — **Payment thresholds**: <https://support.google.com/adsense/answer/1709871>
- Google AdSense Help — **Payment timelines**: <https://support.google.com/adsense/answer/7164703>
- PEGI — **PEGI expands age rating criteria with interactive risk categories** (12 March 2026; paid random items → PEGI 16 from June 2026): <https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories>
- PEGI — **PEGI updates age ratings of existing games with paid random items** (from October 2026): <https://pegi.info/news/pegi-updates-age-ratings-existing-games-paid-random-items>
- UK Parliament — written answer on PEGI and loot boxes (20 April 2026): <https://questions-statements.parliament.uk/written-questions/detail/2026-04-10/124518/>
- European Commission — **Proposal for a Digital Fairness Act**, COM(2026) 1100, 11 November 2026: <https://commission.europa.eu/document/download/0575d59f-554f-4a9e-b54b-e6b717175809_en>

### Vendor / industry claims (not independently verified)

- AppLixir — web-first rewarded video; vendor-stated $4–15 CPM, 5,000 DAU minimum, TCF 2.4/Didomi: <https://applixir.com/>
- Poki for Developers — portal distribution: <https://developers.poki.com/> (revenue-share percentage is industry-reported, not stated on the public page)
- CrazyGames for Developers — portal distribution: <https://developers.crazygames.com/>
- AdinPlay (Venatus) — browser-game ad specialist, contact/sales: <https://adinplay.com/>
- Ezoic — <https://www.ezoic.com/>; NitroPay — <https://nitropay.com/>; Playwire — <https://www.playwire.com/> (traffic minimums; market claims)
- Google Ad Manager — <https://admanager.google.com/> (more complex for rewarded web; market claim)
- Stripe Checkout — <https://stripe.com/payments/checkout> (payments path for a future deterministic shop; not researched in depth here)
- Ko-fi — <https://ko-fi.com/>; GitHub Sponsors — <https://github.com/sponsors>

### Internal evidence

- `docs/features/coin-economy/spec.md` — coins/stats, server authority, `economyUpdate`, reconnect.
- `docs/features/spaceship-customization/spec.md` — v1 lootboxes/keys/parts, 12-part catalog (superseded), server authority, guests.
- `docs/features/remote-spaceship-customization/spec.md` — v2/v3 catalog, 1,351 rows, weighted 75/25, duplicates, no part shop, bundle measurements.
- `docs/features/spending-upgrades/spec.md` — no monetization/external payment non-goal.
- `docs/product/vision.md` — guest-first, optional accounts.
- `docs/product/glossary.md` — current definitions of account, appearance, coins, guest, key, lootbox, part, session, upgrade.
- `src/backend/src/game/hub.ts` — +1 lootbox/+1 key on cube completion; account-scoped broadcasts.
- `src/backend/src/game/parts-v3.ts` — 1,351 rows, 1,340 lootable, rare 3/epic 1 weighted draw (75/25).
- `src/backend/src/game/economy.ts` — `COINS_PER_MINI_CUBE = 0.1`, `COINS_PER_CUBE = 5`.
- `src/backend/src/auth/economy-repository.ts` — `grantCustomization` atomic upsert, customization read/write.
- `src/frontend/src/game/engine.ts` — guest-local +1/+1 on completion.
- `src/frontend/scripts/check-bundle-budget.mjs` — 150,000/165,000/300,000 B gzip ceilings.
- `src/frontend/vercel.json` — current rewrite/headers; no CSP.
- `docs/architecture/stack.md`, `docs/architecture/vercel-render-neon.md` — static Vercel SPA, Render backend, Neon Postgres, no new service needed.

## 12. Appendix — corrections and limits

### 12.1 Corrections to the briefed findings

| Briefed finding | Correction | Why it matters |
| --- | --- | --- |
| "12-part uniform catalog" | **Current catalog is v3: 1,351 rows (1,340 lootable), weighted 75% rare / 25% epic; 11 standard parts are never looted.** The 12-part uniform catalog is the superseded v1. | The reward's odds disclosure, perceived value and "duplicate" math would all be wrong if the spec used 12 uniform parts. |
| "EEA/UK/Switzerland: Google requires a CMP … before serving ads" | More precisely: a Google-certified CMP with IAB TCF is required **for personalized ads**; without it, non-personalized/limited ads may still be eligible (or no ads). | Consent is still a launch requirement for EEA/UK/CH targeting, but the technical failure mode is reduced personalization, not necessarily zero fill. |
| "One ad/day caps revenue per user at roughly $0.004–$0.015/day" | At $4–15 CPM and 80% fill, one completed view is ≈ $0.003–$0.012; the cited range implies slightly higher effective CPM/fill. The order of magnitude is unchanged. | Keeps the economics honest; the cap is cents per user/day either way. |
| "A free lootbox needs a key" | Confirmed and slightly stronger: keys are 1:1 with boxes from cube completion and there is no other key source, so a box-only reward is **unusable**. | The reward must be box + key, or a direct part/coin grant. |
| "Strict frontend bundle budget" | Confirmed, with a measured ≈4 KB total headroom at the last catalog measurement; the budget is user-pinned. | The ad menu must be a lazy chunk and the spec must measure the current headroom; do not assume room for a large UI. |
| "No privacy/terms/CMP/ads.txt; no CSP" | Confirmed. | These are real owner/content tasks before AdSense approval, not code-only work. |
| "No shop / no monetization" | Confirmed as **non-goals of accepted features**, not a permanent ban. A paid cosmetic/supporter shop requires a new feature and an explicit supersession. | Prevents treating a monetization pivot as a small add-on. |

### 12.2 What was not verified here

- Whether AdSense will approve this specific site/game, and whether H5 Games Ads will accept the application.
- Actual fill rate, CPM, GEO mix and revenue for CubeClicker; current DAU/MAU; whether the $100 threshold is reachable.
- Vendor contract terms, current CPMs and revenue shares for AppLixir, Poki, CrazyGames, AdinPlay, Ezoic, NitroPay and Playwire (their figures are vendor/industry claims).
- The exact current frontend bundle measurement (the ≈4 KB headroom is from the `remote-spaceship-customization` spec; measure again at spec time).
- Whether a chosen CMP needs server-side configuration/secrets (assumed client-side; re-check before planning).
- Legal advice on privacy, minors, lootbox regulation or payments; this document is product/technical research, not counsel.
- Real ad behavior in this environment (real ads are owner-verified manually; CI uses the fake provider).
