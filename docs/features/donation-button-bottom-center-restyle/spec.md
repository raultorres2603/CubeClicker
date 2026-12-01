---
feature: donation-button-bottom-center-restyle
revision: 2
status: draft
created: 2026-11-30
updated: 2026-11-30
---

# Spec — Donation Button Reposition & Restyle

## Summary

Follow-up to the accepted `donation-button` feature: the existing conditional `Support CubeClicker`
anchor moves from the top-right `.user-panel` stack to the **bottom centre of the game shell**, and
its appearance is replaced with a deliberate, professional **support button** instead of the current
small text-link pill. Everything else about the donation surface stays as accepted: it renders only
when the strict `VITE_DONATION_URL` resolver returns an absolute `https://` URL, opens the
operator-owned page in a new tab with `target="_blank"` and `rel="noopener noreferrer"`, keeps native
anchor semantics, and never gates play, grants advantage or couples to gameplay, identity, storage or
the protocol. The accepted donation spec rejected bottom centre because it "collides with the phase
announcement"; this feature resolves that collision with explicit vertical bands at three width
ranges: desktop (`> 1024px`), a pinned **tablet/small-laptop clearance band**
(`(min-width: 721px) and (max-width: 1024px)`), and phone (`≤ 720px`). In the clearance band the link
lifts above the always-visible bottom-left hangar toggle and the bottom-corner panels lift above the
link, so the persistent layer-4 button never covers the bottom-right upgrades panel (or the hangar
panel/toggle) across the ~721–990 px widths — the spec-review r1 F1 defect. The client guesses "based
on competence" means a competent/professional support-button appearance; one concrete visual default
is pinned and alternatives are listed in Q-1 for the user checkpoint.

## User stories

- As a player, I want the optional support action to sit at the bottom centre of the game as a
  deliberate, easy-to-reach button, so it reads as a first-class but optional part of the shell.
- As a player, I want the support button to stay clear of the phase messages, the hangar toggle and
  the upgrades panel at the pinned desktop (1280×720), tablet (768×1024) and phone (375×667) sizes,
  so it never covers the game's own controls.
- As a keyboard or screen-reader user, I want the support button to remain a native link with a clear
  name and a visible focus ring, so I can donate without losing my session.
- As the operator, I want the restyle to need no new configuration, dependency, payment integration
  or backend change, so the accepted donation plumbing is untouched.

## Supersession of donation-button acceptance criteria

This feature deliberately changes accepted placement and appearance. The prior spec
(`docs/features/donation-button/spec.md`, revision 2) remains the historical record; the following
prior ACs are superseded here and must not be used as acceptance evidence for this feature.

| Prior AC | Status here |
| --- | --- |
| AC-1 — conditional rendering | Carried forward and extended by AC-1: the anchor is now a direct `<main>` child with a `data-support-link` marker. |
| AC-2 — link markup contract | Superseded by AC-2: the anchor string is byte-identical, but it is rendered by `App` directly under `<main>`, not inside `UserPanel`. |
| AC-3 — strict URL resolution | Unchanged resolver; `donation.test.ts` is unchanged; `donation.ts` gains a **comment-only** ownership update (r2 F4). |
| AC-4 — placement / no new layer | Superseded by AC-3 and AC-5: bottom-centre placement, the three width bands and a documented layer 4 replace the `UserPanel` stack position. |
| AC-5 — no gameplay / economy / identity coupling | Carried forward by AC-9. |
| AC-6 — accessibility | Superseded by AC-6: same native link, 44 px target, focus ring and name; the heart is now a decorative CSS badge. |
| AC-7 — responsive fit | Superseded by AC-7: the link no longer wraps inside the top-right stack; it uses a viewport clamp and the bottom-centre spacing rules, including the 721–1024 px clearance band. |
| AC-8 — reduced motion | Superseded by AC-8: the button now has one 90 ms filter transition, disabled by both reduced-motion off-switches. |
| AC-9 — configuration plumbing | Unchanged; `compose.yaml`, `src/frontend/Dockerfile` and `.github/workflows/deploy.yml` are not touched. |
| AC-10 — documentation | Carried forward in substance as AC-10, with new placement/layer/band targets. |
| AC-11 — scope containment | Superseded by AC-11: the file list is smaller (no config/deploy files) plus the comment-only `donation.ts` update, and those other files must stay unchanged. |
| AC-12 — verification gate | Carried forward by AC-12. |

Prior Q-2 (placement) is resolved by this feature's AC-3/AC-5; prior Q-3 (label/glyph) is revisited
only for the glyph treatment (the label and accessible name stay).

## Acceptance criteria

Verification notes: "frontend" = `src/frontend`. Each AC cites its evidence; every test asserts
concrete expected values (no wildcard matchers, no snapshot-only or assertion-free tests). Commands
are the `AGENTS.md` commands. The exact CSS declaration lists referenced below are pinned in
`plan.md` § Interfaces / contracts; the CSS guard asserts them verbatim.

- **AC-1 — Conditional rendering and shell location.** In the welcomed shell (`world.serverId > 0`)
  with a valid `VITE_DONATION_URL`, exactly one `.support-link` anchor renders as a **direct child of
  `<main>`**, immediately before the `.phase-announcement` element; with the variable unset, empty or
  invalid, zero render; before the first `welcome`, zero render even with a valid URL. `<main>`
  carries `data-support-link="true"` exactly when the anchor renders and `data-support-link="false"`
  otherwise; the email-verification route has no `data-support-link` attribute. Evidence:
  `App.test.tsx` asserts `document.querySelectorAll('.support-link')` lengths `1, 0, 0, 0`,
  `link.parentElement.tagName === 'MAIN'`, `link.nextElementSibling.className === 'phase-announcement'`,
  and the `true`/`false` attribute values; `UserPanel.test.tsx` asserts the exact panel markup
  unchanged with the `supportUrl` prop removed.

- **AC-2 — Markup contract.** The support link is a native anchor whose SSR markup is exactly
  `<a class="support-link" href="<resolved URL>" target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`;
  it has no `onClick`, no `role` override, no `type`, no nested interactive content, and its text
  child is exactly `Support CubeClicker`. Evidence: exact-string assertions in `App.test.tsx`
  (one byte-identical occurrence, no appended query), `link.tagName === 'A'`,
  `getAttribute('onclick') === null`, `querySelector('*') === null`.

- **AC-3 — Bottom-centre placement mechanics.** The single base `.support-link` rule's **placement
  declarations** are exactly `position: absolute`,
  `left: calc(1rem + env(safe-area-inset-left, 0px))`,
  `right: calc(1rem + env(safe-area-inset-right, 0px))`,
  `bottom: calc(1rem + env(safe-area-inset-bottom, 0px))`, `z-index: 4`, `width: fit-content`,
  `max-width: calc(100vw - 2rem - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))`
  and `margin-inline: auto` (centred without a transform); the same single rule also carries AC-4's
  visual declarations, and `plan.md` pins the complete declaration list the guard asserts verbatim
  (r2 F7). `bottom` becomes `calc(5rem + env(safe-area-inset-bottom, 0px))` in the 721–1024 px
  clearance band (AC-5) and at `max-width: 720px`; no other rule overrides the base `position`,
  `left`/`right` insets or `z-index`. Layer relationship: the link is layer 4 — above the panel layer
  3 (HUD, upgrades, feed, leaderboard, users panel, phase announcement), below the level banner 5,
  reveal spotlight 20, customization toggle 21 and auth 100. Evidence: `game-view.css.test.ts` exact
  declaration lists (base rule, band rule and phone rule), the `z-index` ordering assertions, and the
  arithmetic checks in AC-5.

- **AC-4 — Support-button visual contract.** The same base `.support-link` rule is a capsule
  (`border-radius: 999px`) with `min-height: 44px`, `padding: 0.55rem 1.15rem`,
  `border: 1px solid var(--gf-rim-warm)`,
  `background: linear-gradient(180deg, var(--gf-amber), var(--gf-amber-deep))`, the warm glow
  `box-shadow: 0 0 18px rgba(255, 179, 92, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)`,
  `color: var(--gf-cta-text)`, `font: inherit`, `font-size: 0.82rem`, `font-weight: 800`,
  `letter-spacing: 0.1em`, `text-transform: uppercase`, `text-decoration: none`,
  `white-space: nowrap`, `cursor: pointer`, and an inline-flex centred row with `gap: 0.45rem`. Its
  decorative `::before` is a 1.35 rem circular badge with `content: '♥'`,
  `background: rgba(26, 18, 6, 0.16)`, `color: var(--gf-cta-text)`, `font-size: 0.85rem`,
  `line-height: 1`, `pointer-events: none`; it contributes no markup text. `:hover` is
  `filter: brightness(1.08)` plus the stronger warm shadow
  `0 0 24px rgba(255, 179, 92, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.34)`; `:active` is
  `filter: brightness(0.94)`; `:focus-visible` is `outline: 2px solid var(--gf-focus)` with
  `outline-offset: 2px`. Evidence: `game-view.css.test.ts` exact declaration lists; the existing
  `theme.test.ts` already pins `GF_CTA_TEXT` at ≥ 4.5:1 on both amber stops, so the dark label ink
  stays contrast-safe without a new colour token.

- **AC-5 — Phase-announcement and bottom-chrome clearance (three bands).** With the link rendered,
  the button and the phase announcement never overlap, neither is removed from the accessibility
  tree, and the interactive link never covers the corner panels or the hangar toggle.
  (a) **Desktop, `min-width: 1025px` (the `min-width: 721px` announcement rule effective above the
  band):** `main[data-support-link='true'] .phase-announcement` moves to
  `bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px))` while the link occupies
  `[1rem, 3.75rem]` (1 rem offset + 44 px minimum height), leaving a 0.75 rem gap; the bottom-corner
  panels keep their accepted placements, and the arithmetic below shows ≥ 8 px horizontal clearance
  at the 1025 px edge.
  (b) **Tablet/small-laptop clearance band, `(min-width: 721px) and (max-width: 1024px)`:** the band
  block is an approved decision (Q-4, review r1 F1). `main[data-support-link='true'] .support-link`
  moves to `bottom: calc(5rem + env(safe-area-inset-bottom, 0px))` (above the 44 px bottom-left
  hangar toggle); `main[data-support-link='true'] .phase-announcement` returns to the accepted base
  `bottom: calc(1.5rem + env(safe-area-inset-bottom, 0px))` (below the link);
  `main[data-support-link='true'] .upgrades-panel` moves to
  `bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px))` with
  `max-height: calc(60vh - 7.5rem)`; `main[data-support-link='true'] .customization-panel:not([data-reveal-active='true'])`
  moves to `bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px))` with
  `max-height: calc(60vh - 4.5rem)`; the desktop reveal spotlight
  (`.customization-panel[data-reveal-active='true']` in the existing `min-width: 721px` block) keeps
  its centred-overlay rule unchanged. Because the band's panel bases are `1rem` (upgrades) and `4rem`
  (hangar), the top-preserving max-height reductions are the per-panel lifts `7.5rem` and `4.5rem`
  (not the phone band's uniform `3.5rem`, which is correct only for the phone's shared `5rem` base).
  Bottom bands inside the band: toggle `[1, 3.75]`, announcement `[1.5, 4.5]`, link `[5, 7.75]`,
  panels from `8.5` — gaps 1.25, 0.5 and 0.75 rem; horizontal panel overlap is irrelevant because the
  vertical bands are disjoint.
  (c) **Phone, `max-width: 720px` (unchanged):** the announcement stays at its accepted `1.5rem`
  bottom, the link's `[5rem, 7.75rem]` band clears the conservative 3 rem announcement height by
  0.5 rem, and `.upgrades-panel`, `.customization-panel` and the reveal state move from `5rem` to
  `bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px))` with their `max-height` values shrunk by
  `3.5rem` (`35vh`, `45vh`, `60vh` → `calc(... - 3.5rem)`), so each panel's accepted top edge is
  preserved while the link clears the panel bottom by 0.75 rem.
  Evidence: `game-view.css.test.ts` static guards pin the exact rules in all three blocks (jsdom does
  not evaluate `@media` rules in `getComputedStyle`, so the block rules are static-parser evidence)
  and compute `1 + 2.75 ≤ 4.5`, `1.5 + 3 ≤ 5`, `1 + 2.75 ≤ 5`, `5 + 2.75 ≤ 8.5`,
  `8.5 − 1 = 7.5`, `8.5 − 4 = 4.5`, `8.5 − 5 = 3.5`, plus the boundary identities for the `17rem`
  (272 px) conservative button bound: `1024/2 + 136 = 648 < 1024 − 16 − 352 = 656`,
  `16 + 352 = 368 < 1024/2 − 136 = 376` and `1025/2 + 136 = 648.5 < 1025 − 368 = 657` (≥ 8 px); the
  manual pass checks the intro, travel and playing states at 375×667, 768×1024 and 1280×720.

- **AC-6 — Accessibility.** The button is a keyboard-focusable native link with a visible focus ring,
  a minimum 44 px target and the accessible name `Support CubeClicker (opens in a new tab)`; the
  visible label is a prefix of the accessible name (label in name); the heart badge is decorative
  CSS `::before` content and contributes no markup text. Evidence: `App.test.tsx` (T1)
  `getByRole('link', { name: 'Support CubeClicker (opens in a new tab)' })`, `link.focus()` moves
  `document.activeElement`; `game-view.css.test.ts` (T2) pins `min-height: 44px` and the
  `:focus-visible` declarations.

- **AC-7 — Responsive fit and safe areas.** The base `left`/`right`/`bottom` offsets include
  `env(safe-area-inset-*)`; the `max-width` clamp subtracts `2rem` plus both horizontal safe-area
  insets, so the button never exceeds the viewport; `white-space: nowrap` keeps the label on one line
  at 375 px; no rule hides the link in the `max-width: 720px` block or in the 721–1024 px clearance
  band; at 375×667 the button is fully visible between the hangar toggle (below) and the lifted
  panels (above), at 768×1024 it is clear of the lifted upgrades/customization panels, and at
  1280×720 it is clear of the bottom-left hangar toggle and the bottom-right upgrades panel; at
  1025 px and above the corner panels return to their accepted bases and the AC-5 horizontal
  arithmetic keeps the link clear of them. Evidence: `game-view.css.test.ts` exact declarations and
  the link-specific absence guard (the accepted
  `main[data-customization-open='true'] .upgrades-panel { display: none; }` rule is kept, r2 F6);
  manual containerized pass at all three viewports.

- **AC-8 — Reduced motion.** `.support-link` declares no `animation`; its only motion is the 90 ms
  `filter` transition. Both existing off-switches — the OS
  `@media (prefers-reduced-motion: reduce)` block and the session
  `main[data-reduced-motion='true']` block — include `.support-link` and set
  `animation: none; transition: none`, so the press/hover brightness change is instantaneous under
  reduced motion. Evidence: `game-view.css.test.ts` block membership and exact declarations; an
  absence guard for `animation` on `.support-link` and `::before`.

- **AC-9 — No gameplay, economy or identity coupling.** Rendering the button calls none of the
  session command/event methods (`join`, `retryConnection`, `purchaseUpgrade`, `openLootbox`,
  `spectateMember`); the framework reads (`subscribe`, `getSnapshot`, `subscribeMultiplayer`,
  `getMultiplayerSnapshot` via `useSyncExternalStore`) are unchanged and are not asserted as zero
  (r2 F3). It writes no storage, sends no protocol frame and reads no coins, upgrades, parts or
  identity; the `href` equals the resolver's returned URL exactly (the app appends no parameters);
  activation is a plain new-tab browser navigation that keeps the WebSocket and presence alive.
  Evidence: `App.test.tsx` records zero calls on those five fakes while the link renders; the exact
  `href` assertion; `git diff --name-only` shows no backend, protocol, economy or persistence file.

- **AC-10 — Documentation.** (a) `docs/architecture/frontend-rendering.md` § Game shell layering
  contains the exact row prefix `| Support link | 4 |` and one paragraph containing the exact values
  `bottom: calc(1rem + env(safe-area-inset-bottom, 0px))`, `5rem`, `4.5rem`, `8.5rem`, `3.5rem`,
  `(min-width: 721px) and (max-width: 1024px)`, `7.5rem` and `4.5rem`, describing the three bands and
  that the tablet band lifts the corner panels to keep them clear of the link.
  (b) `docs/product/glossary.md` § support link contains the exact phrase
  `bottom centre of the game shell` and no longer contains `top-right chrome`, and it describes the
  professional support button.
  (c) The builder proposes the `docs/features/README.md` row for
  `donation-button-bottom-center-restyle` in the build log; the builder does not edit that file.
  Evidence: the pinned T3 greps in the build log and `git diff --name-only`.

- **AC-11 — Scope containment.** Application production changes are limited to
  `src/frontend/src/App.tsx`, `src/frontend/src/ui/UserPanel.tsx`,
  `src/frontend/src/ui/game-view.css`, plus a **comment-only** update to the module doc comment of
  `src/frontend/src/donation.ts` (the stale ownership sentence; no resolver code changes and
  `donation.test.ts` unchanged); `compose.yaml`, `src/frontend/Dockerfile`,
  `.github/workflows/deploy.yml`, `src/backend/**`, `package.json`, `package-lock.json`,
  `src/frontend/vite.config.ts`, `src/frontend/nginx.conf`, `src/frontend/vercel.json` and
  `render.yaml` are unchanged. Evidence: `git diff --name-only`; `git diff` on
  `src/frontend/src/donation.ts` shows changed lines only inside the module doc comment.

- **AC-12 — Verification gate.** `npm run lint`, `npm run typecheck`, `npm test`,
  `npm run coverage`, `npm run build` and `npm run smoke` pass with no coverage exclusions and no
  weakened assertions; the smoke step records the repository's Mailpit pre-start before `npm run
  smoke` (CI/README recipe, r2 F9). Evidence: final build log.

## Non-goals

- No payment processing, checkout, Stripe SDK, embedded form or iframe; no card or bank data; no
  donation history, totals, goals, progress meters, donor names or thank-you surfaces.
- No analytics, tracking pixels, conversion events or UTM parameters.
- No gameplay, economy or identity effect of any kind; the button stays identical for guests and
  accounts and never gates play or grants advantage.
- No change to the strict `VITE_DONATION_URL` resolver, the launch URL semantics or the
  compose/Dockerfile/workflow configuration plumbing.
- No new surface: the button is not added to the auth menu, HUD grid, upgrades panel, activity feed,
  leaderboard or hangar panel.
- No change to the phase announcement's copy, `role="status"`/`aria-live` semantics, empty-state
  treatment or base (no-link) placement; only its vertical offset when the link is present changes.
- No change to the hangar toggle, the upgrades panel or the customization panel content/placement at
  1280×720; only the 721–1024 px band and the phone band move the panel bottoms/max-heights while the
  link renders, and the desktop reveal spotlight stays the accepted centred overlay.
- No new dependency, icon-set addition (`icons.tsx` untouched), localization, CSP change, backend
  route, WebSocket message, database column or runtime URL switching.
- No redesign of unrelated chrome, no 3D/renderer/quality-tier work and no CSS `:has` dependency.

## Boundaries

- ✅ Always: use a native `<a>`; accept only absolute `https://` URLs without credentials; set
  `target="_blank"` and `rel="noopener noreferrer"`; keep the 44 px target and the `gf-focus` ring;
  hide the link when unconfigured; keep donations gameplay-neutral; keep the link as a direct
  `<main>` child with `data-support-link`; keep the AC-5 spacing rule in all three bands; pin exact
  CSS declarations; run lint, typecheck, tests, coverage, build and smoke (with the Mailpit
  pre-start) before reporting done; use concrete assertions.
- ⚠️ Ask first: changing the chosen visual default after the user checkpoint; changing the approved
  `(min-width: 721px) and (max-width: 1024px)` clearance band or its pinned values; adding another
  breakpoint or media block; adding an icon component or dependency; moving other accepted chrome
  (the hangar toggle, the upgrades panel or the phase-announcement copy); editing
  `docs/features/README.md` (orchestrator-owned) or `status.md` (orchestrator-owned).
- 🚫 Never: gate gameplay or grant advantage through donations; add a checkout, payment SDK,
  embed, tracking or query parameters; hide the phase announcement from the accessibility tree;
  place the link over a gameplay control at the pinned viewports; weaken assertions, use wildcard
  matchers or exclude production code from coverage; touch the backend, protocol, economy,
  persistence or the accepted configuration plumbing; put a secret in the bundle; edit `.env*`.

## Security considerations

- **User-controlled data:** none at runtime. The only dynamic input remains the operator-owned,
  build-time `VITE_DONATION_URL`, validated by the unchanged strict resolver and rendered only as an
  anchor `href`. The new `data-support-link` attribute is a static boolean marker, not user content.
- **URL injection and tabnabbing:** unchanged. The resolver still rejects `javascript:`, `data:`,
  `http:`, protocol-relative and relative values and any URL with credentials; the anchor keeps
  `rel="noopener noreferrer"` so the external page cannot reach `window.opener` and the referrer is
  suppressed.
- **Secrets:** no secret is involved; `VITE_*` values are public build-time configuration and `.env*`
  stays user-owned. The new CSS colours are literals/tokens, not data.
- **Supply chain:** no new dependency, script, iframe or network request; the only outbound action
  remains the user-initiated top-level navigation. The heart is CSS `::before` content, so no icon
  package is added.
- **Phishing / product invariant:** the destination is operator-owned and players cannot change it;
  the button has no price, cart, entitlement or server acknowledgement, so no code path can turn a
  donation into a purchase or advantage.
- **Focus safety:** the focus ring uses the existing `--gf-focus` channel and a 2 px outline with
  offset on the canvas background; the restyle does not remove or hide it.

## Testing strategy

- **Unit (frontend, node):** `src/frontend/src/donation.test.ts` is unchanged but re-run — the strict
  resolver table (valid/invalid, credentials, normalization) remains the URL guard.
- **Unit / SSR component (frontend, jsdom):** `src/frontend/src/ui/UserPanel.test.tsx` — the exact
  panel markup with the `supportUrl` prop removed (no anchor inside `.user-panel`); and
  `src/frontend/src/ui/game-view.css.test.ts` — exact `.support-link` declarations (base, band and
  phone rules), the heart badge, hover/active/focus states, the layer-4 order, the three-band AC-5
  arithmetic and boundary identity, the phone-band panel rules, the clearance-band panel rules, and
  the reduced-motion membership/absence guards.
- **Integration (frontend shell, jsdom + SSR):** `src/frontend/src/App.test.tsx` — `vi.stubEnv` for
  present/absent/empty/invalid, one-link count, direct `<main>` child and next-sibling position,
  `data-support-link` true/false, exact `href`/attributes, accessible-role name and focus, zero
  session command/event calls, golden shell unchanged when unset apart from the new marker, and zero
  links before welcome with a valid URL.
- **Integration (CSS cascade):** the `withGameStyles` case in `game-view.css.test.ts` mounts the real
  link markup and asserts the **computed base** `.support-link` declarations (`position: absolute`,
  `z-index: 4`, `min-height: 44px`, `display: inline-flex`, `border-radius: 999px`,
  `box-sizing: border-box`). jsdom's `getComputedStyle` does **not** evaluate `@media` rules
  (spec-review r1 F2: a `@media (min-width: 721px)` sheet returns `bottom: auto` at
  `innerWidth` 1024), so the media-scoped rules — the `min-width: 721px` announcement lift and the
  721–1024 px clearance band — are proven by the existing static parser instead:
  `findRule(mediaRules('@media (min-width: 721px)'), "main[data-support-link='true'] .phase-announcement")`
  and `mediaRules('@media (min-width: 721px) and (max-width: 1024px)')` with exact declaration lists.
- **Containerized e2e:** `npm run build` (bundle-budget gate) and the containerized smoke with the
  repository's Mailpit pre-start:
  `podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit` then
  `podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke` (equivalently the pre-start
  followed by `npm run smoke`; the one-shot run never starts Mailpit and a cold run can fail 9/12,
  r2 F9), recorded in the build log. The manual pass runs
  `VITE_DONATION_URL=https://ko-fi.com/raultorres26 podman compose up`, joins as a guest, and checks
  the placeholder-free bottom-centre button, the spacing against the phase announcement during intro
  and travel, the hangar toggle and upgrades/customization panels at 375×667, 768×1024 and 1280×720,
  the band boundary, the focus ring, the new-tab navigation, and that the game tab's
  WebSocket/presence stays alive; the empty-value layout is checked at 768×1024 too.
- **Coverage:** `npm run coverage` — thresholds ≥ 80 % statements/branches/functions/lines per
  workspace; the changed `App.tsx`/`UserPanel.tsx`/`donation.ts` are included with no exclusions.
- **Commands:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`,
  `npm run smoke`; workspace pre-gates `npm test --workspace @cubeclicker/frontend` and
  `npm run coverage --workspace @cubeclicker/frontend`.
- **Assertion bar:** concrete expected values, exact strings, exact counts and exact declaration
  lists; no wildcard matchers, no snapshot-only tests and no assertion-free tests.

## Real-time impact

None. The button is static client-local markup: no protocol message, no server route, no shared
state, no server authority, no connection-lifecycle or reconnection change. It is identical for
guests and accounts and carries no identity, so there is no identity-vs-no-accounts conflict.
`target="_blank"` keeps the current tab alive, so the WebSocket and presence continue; a same-tab
navigation would still fire the non-bfcache `pagehide`, send `leave` and end presence, which is why
the accepted new-tab default is retained. The restyle and re-positioning do not touch the renderer,
the session or the transport.

## Containerization impact

None, per `docs/architecture/containerization.md` and the accepted donation-button feature:

- No new service, image, Dockerfile stage, port, volume, healthcheck or route; `GET /ws` on port
  8080 and the frontend `GET /` health signal are unchanged.
- The already-accepted `VITE_DONATION_URL` dev passthrough (`compose.yaml`), `prod` build arg
  (`src/frontend/Dockerfile`) and GitHub Environment → Vercel build line are unchanged; the restyle
  is static CSS/TSX that ships in the same images.
- The manual proof uses the unchanged `podman compose up`; `npm run smoke` runs with the default
  empty value and needs no new service (the pre-start Mailpit service already exists in
  `compose.smoke.yaml`).
- Containerization is explicitly out of scope beyond verifying that the unchanged environment still
  builds and serves.

## Documentation impact

- `docs/architecture/frontend-rendering.md` — § Game shell layering gains the `Support link | 4` row
  and the bottom-centre placement/spacing paragraph with the three bands (exact values in AC-10),
  including the 721–1024 px band's panel lift and top-preserving max-height reductions.
- `docs/product/glossary.md` — § support link changes "top-right chrome" to "bottom centre of the
  game shell" and describes the professional support-button treatment.
- `docs/features/README.md` — proposed row only (orchestrator-applied); the builder does not edit it.
- `status.md` — orchestrator-owned; not edited by planning or building. Q-1 remains the pending user
  checkpoint the orchestrator tracks there (r2 F11).
- `README.md`, `docs/architecture/containerization.md`, `docs/architecture/deployment.md` and the
  product vision need no change: the variable, its deployment plumbing and the free/ad-free invariant
  are unchanged.
- The final acceptance report must state: "the existing `VITE_DONATION_URL` value renders the
  restyled bottom-centre button; no configuration or provider change was made."

## Open questions

- **Q-1 (user checkpoint; blocks final content only) — "based on competence".** The phrase is
  ambiguous; the client reads it as "competent/professional support-button look". Chosen default: the
  warm amber primary-CTA anatomy pinned in AC-4 (amber gradient, dark ink, uppercase label, heart in
  a dark circular badge) so it reads as a deliberate product button rather than a text link. The
  checkpoint must explicitly compare this amber default with the neutral alternatives — especially
  because the amber CTA can read as a purchase against the free/ad-free/no-purchase product
  invariant (r2 F10) — and the user's choice is recorded before final content. Alternatives:
  (a) keep the graphite-glass pill but enlarge it and give it a warm rim and a larger heart;
  (b) a dark neutral button with a heart and uppercase label; (c) an icon-only circular heart button
  with the same accessible name (most compact, least explicit); (d) provider-brand colours (e.g.
  Ko-fi blue) — no brand assets or dependency are added by default. Changing the default changes
  AC-4 and T2 only.
- **Q-2 (default with notice) — phone placement above the hangar toggle.** Chosen default: at
  `max-width: 720px` the button sits at `5rem` from the bottom, above the accepted 44 px bottom-left
  hangar toggle, and the mobile panel band lifts from `5rem` to `8.5rem` with `3.5rem`-reduced
  max-heights so the panels' top edges stay put. Alternatives: shrink the hangar toggle to icon-only
  to free the bottom row (changes accepted chrome, out of scope); put the button at the bottom edge
  and move the toggle (collides); hide the button while the announcement has text (phase coupling,
  rejected). If overridden, AC-5/AC-7 and T2 change.
- **Q-3 (default with notice) — label and name.** Chosen default: visible `Support CubeClicker` and
  accessible name `Support CubeClicker (opens in a new tab)`, unchanged from the accepted feature.
  Alternatives: `Donate`, `Support the game`, `Buy me a coffee`; any change must keep label-in-name.
- **Q-4 (default with notice; approved decision after spec-review r1 F1) — tablet/small-laptop
  clearance band.** Chosen default: at `(min-width: 721px) and (max-width: 1024px)` the link lifts to
  `5rem` and the always-visible bottom-corner panels lift to `8.5rem` with top-preserving max-height
  reductions (`calc(60vh - 7.5rem)` upgrades, `calc(60vh - 4.5rem)` normal hangar), while the
  desktop reveal spotlight stays the accepted centred overlay. This resolves the persistent layer-4
  link overlap with the upgrades panel (≈ 721–990 px) and the near-721 px hangar-toggle edge overlap
  instead of accepting them. Alternatives: accept the overlap (rejected — contradicts the feature's
  own "never covers the game's own controls" story and the responsive principle); hide the link at
  these widths (removes the surface); add another breakpoint (out of scope). If overridden after
  approval, AC-3/AC-5/AC-7, AC-10 and T2/T3 change.
- **Q-5 (default with notice) — stacking under the reveal and hangar.** Chosen default: the button
  stays rendered and at layer 4, below the reveal spotlight 20 and the customization toggle 21, so a
  foreground reveal or hangar can cover it; it never covers them. The desktop/tablet centred reveal
  spotlight may cover the bottom-centre link while a lootbox reveal is open (a dismissible foreground
  task), and the link returns on dismissal. Alternative: hide the button while the hangar/reveal is
  open (adds a gameplay-UI coupling, rejected).

## Assumptions

- The client's "based on competence" is a guess at "a competent/professional support-button
  appearance"; Q-1 carries the default and alternatives, and no other meaning is assumed.
- The phase announcement is transient (intro and travel only), `pointer-events: none`, and remains
  the shell's single `role="status"` live region; only its vertical offset changes while the link is
  present.
- The mobile and band upgrades, customization and reveal panels are scroll containers
  (`overflow-y: auto`), so reducing their `max-height` keeps every row reachable while preserving
  their accepted top edges.
- The mandated viewports for the responsive proof are 375×667, 768×1024 and 1280×720; the 721–1024 px
  band is a pinned, tested range rather than a redesigned layout, and `> 1024 px` is the desktop
  band.
- The button's rendered max-content width (uppercase 0.82 rem label + heart badge + gap + padding +
  border) is at most `17rem` (272 px), so at the 1025 px desktop edge the horizontal clearance to
  each corner panel is ≥ 8 px (pinned arithmetic in AC-5); a wider label/font would change Q-3 and
  the arithmetic.
- Vite exposes `process.env` variables prefixed `VITE_` through `import.meta.env`, and
  `vi.stubEnv` keeps working because `VITE_DONATION_URL` is not pinned by `vite.config.ts` `define`
  (the accepted donation-button assumption, unchanged).
- React SSR emits the anchor's attributes in JSX order, so the accepted exact anchor string stays
  byte-identical; the builder confirms it with a test run.
- The CSS `::before` heart avoids a new icon component (and the pinned `icons.tsx` export table).
- No CSP in `src/frontend/nginx.conf` or `src/frontend/vercel.json` blocks a top-level navigation to
  an external origin; the restyle adds no resource load.
- The project is English-only; there is no i18n layer to update.
- `VITE_DONATION_URL=https://ko-fi.com/raultorres26` is already configured in both GitHub
  Environments (`development`, `production`) and in the user's local shell; the link renders when set
  and the build keeps the empty default.

## Revision history

- r1 — 2026-11-30 — initial draft (planning phase).
- r2 — 2026-11-30 — spec-review r1 response.
  F1 (MAJOR): added the approved `(min-width: 721px) and (max-width: 1024px)` clearance band (link at
  `5rem`; the announcement returns to `1.5rem`; upgrades/hangar lift to `8.5rem` with top-preserving
  `calc(60vh - 7.5rem)` / `calc(60vh - 4.5rem)`; the desktop reveal spotlight stays centred), rewrote
  AC-3/AC-5/AC-7 and Q-4, added the boundary and band arithmetic, the 768×1024 manual proof, and the
  T2/T3 documentation values; the phone band's `3.5rem` reduction is kept (correct for its `5rem`
  base) and the per-panel band reductions are explained.
  F2 (MAJOR): replaced the impossible `withGameStyles` computed-style proof for the media-scoped
  announcement lift with the static parser guard and stated the jsdom `@media` limitation in
  § Testing strategy and T2; the base `.support-link` computed assertions stay.
  F3: AC-9 reworded to the five session command/event methods, with the `useSyncExternalStore`
  framework reads recorded as unchanged. F4: AC-11/T1 allow the comment-only `donation.ts`
  ownership-comment update. F5: T2 now rewrites the stale `game-view.css` `.support-link` comment.
  F6: the hiding-rule guard is scoped to `.support-link` and the new `main[data-support-link='true']`
  rules, keeping the accepted customization-open upgrades hide. F7: AC-3 now pins the placement
  subset and defers the complete single-rule list to `plan.md`, matching AC-4. F8: T1 acceptance
  gains AC-6 for the `App.test.tsx` name/focus evidence; T2 keeps the CSS ring/44 px evidence.
  F9: the Mailpit pre-start is pinned before the smoke in § Testing strategy, T4 and the plan
  verification. F10: Q-1 now requires the checkpoint to compare the amber default with the neutral
  alternatives explicitly. F11: `status.md` stays orchestrator-owned; Q-1 is recorded here as the
  pending user checkpoint and the orchestrator's status already lists it.
