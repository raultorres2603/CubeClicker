---
feature: donation-button
revision: 2
status: draft
created: 2026-11-30
updated: 2026-11-30
---

# Spec — Donation Button (voluntary, external, non-pay)

## Summary

Add one visible, keyboard-accessible link to the game shell that opens an operator-configured
external donations page in a new browser tab, so people who enjoy CubeClicker can choose to send a
donation. The game stays free of ads and of every paid gameplay feature: the link never gates play,
grants no advantage, and CubeClicker itself processes no payment, collects no card data and runs no
checkout. The destination is a single build-time public setting, `VITE_DONATION_URL`; when it is
unset, empty or not an absolute `https://` URL, the link is not rendered at all (a safe no-op). The
only user decision that blocks final content is which provider (Stripe Payment Link, Ko-fi, Buy Me
a Coffee, PayPal.me, GitHub Sponsors, or any other HTTPS page) supplies the URL.

## User stories

- As a player who enjoys the game, I want an obvious, unobtrusive way to support it if I choose, so I
  can donate without feeling that anything is required.
- As a player, I want the game to stay free and identical whether or not I donate, so donations never
  become necessary or advantageous.
- As a keyboard or screen-reader user, I want the support link to be reachable, clearly named and
  announced as opening a new tab, so I can donate without losing my game session.
- As the operator, I want to configure or change the donations destination per environment without
  touching gameplay code, so the provider is my choice and not a code dependency.

## Acceptance criteria

Verification notes: "frontend" = `src/frontend`. Each AC cites its evidence; all tests assert
concrete expected values (no wildcard matchers, no snapshot-only or assertion-free tests). Commands
are the `AGENTS.md` commands.

- **AC-1 — Conditional rendering.** In the welcomed shell (`world.serverId > 0`), exactly one
  `.support-link` anchor renders when `VITE_DONATION_URL` is a valid absolute `https://` URL, and
  zero render when it is unset, empty or invalid (whitespace-only is pinned as empty by AC-3).
  Evidence: `App.test.tsx` stubs the variable for the four cases and asserts
  `document.querySelectorAll('.support-link')` lengths `1, 0, 0, 0`; `UserPanel.test.tsx` asserts an
  omitted or `null` `supportUrl` renders the unchanged exact panel markup.
- **AC-2 — Link markup contract.** The support link is a native anchor with the exact SSR markup
  `<a class="support-link" href="<resolved URL>" target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`;
  it has no `onClick`, no `role` override, no `type` and no nested interactive content. Evidence:
  exact-string assertions in `UserPanel.test.tsx` and `App.test.tsx`; the element's `tagName` is `A`
  and `getAttribute('onclick')` is `null`.
- **AC-3 — Strict URL resolution.** `resolveDonationUrl` returns `new URL(value.trim()).href` for an
  absolute `https://` URL with a host and no username/password (path and query preserved), and
  `null` for every pinned invalid input: missing key, non-string, `''`, whitespace, `http://`,
  `javascript:`, `data:`, protocol-relative `//host/x`, relative `host/x`, scheme-only `https://`,
  a URL carrying a username (`https://support@donate.example.test/give`) and a URL carrying a
  non-sensitive placeholder password with an empty username
  (`https://:placeholder@donate.example.test/give`, which isolates the password branch).
  `DONATION_URL_ENV_VAR` is exactly `'VITE_DONATION_URL'`. Evidence: `donation.test.ts` exact `toBe`
  table.
- **AC-4 — Placement, no new layer.** The link takes the third stack position in `.user-panel`: after
  the `Users on Server` toggle and the optional `Return to my cube` button, and before an open `Crew`
  list. `.support-link` rules declare no `position`, `inset` or `z-index`, so the shell's layer table
  (canvas 0, ambience 2, panels 3, banner 5, reveal 20, toggle 21, auth 100) is unchanged. Evidence:
  `UserPanel.test.tsx` index-order assertions; `game-view.css.test.ts` declaration guard.
- **AC-5 — No gameplay, economy or identity coupling.** Rendering the link calls no session,
  transport or auth method, writes no storage, sends no protocol frame and reads no coins, upgrades,
  parts or identity; the `href` equals the resolver's returned URL exactly (AC-3's
  `new URL(value.trim()).href`, so a bare host gains a trailing `/`; the app appends no parameters).
  Activating it is a plain browser navigation to an external page. Evidence: `App.test.tsx` (the
  session fake's methods are not called by rendering; `getAttribute('href')` equals the resolver
  output for the pinned path URL); `git diff --name-only` shows no backend, protocol, economy or
  persistence file.
- **AC-6 — Accessibility.** The link is keyboard focusable, has a visible focus ring, a minimum 44 px
  target and the accessible name `Support CubeClicker (opens in a new tab)`; the heart glyph is
  decorative CSS `::before` content that contributes no markup text (the name comes from
  `aria-label`), and the visible label is a prefix of the accessible name (label in name). Evidence:
  `UserPanel.test.tsx`
  (`getByRole('link', { name: 'Support CubeClicker (opens in a new tab)' })`, `link.focus()` moves
  `document.activeElement`); `game-view.css.test.ts` pins `min-height: 44px` and the
  `:focus-visible` rule `outline: 2px solid var(--gf-focus); outline-offset: 2px`.
- **AC-7 — Responsive fit.** At `max-width: 720px` the link stays inside the existing width-clamped
  top-right stack: `.support-link` declares `box-sizing: border-box`, `max-width: 100%` and
  `white-space: normal`, no rule hides it in the `max-width: 720px` block, and the accepted
  720px-band `.user-panel` `max-width: 8.5rem` rule wraps the label instead of overflowing (the base
  `.user-panel` rule is `max-width: min(20rem, …)`). Evidence: `game-view.css.test.ts` exact
  declarations; manual containerized pass at 375×667 and 1280×720.
- **AC-8 — Reduced motion.** No `.support-link` rule declares `transition`, `animation` or
  `transform`, so the link adds no motion and needs no entry in either reduced-motion off-switch.
  Evidence: `game-view.css.test.ts` absence guard across the `.support-link`, `:hover`,
  `:focus-visible` and `::before` rules.
- **AC-9 — Configuration plumbing.** `compose.yaml` passes `VITE_DONATION_URL: "${VITE_DONATION_URL:-}"`
  to the `frontend` dev service; `src/frontend/Dockerfile`'s `build` stage declares
  `ARG VITE_DONATION_URL=""` and `ENV VITE_DONATION_URL=${VITE_DONATION_URL}` before
  `npm run build`; `.github/workflows/deploy.yml`'s `Build Vercel frontend` step passes
  `VITE_DONATION_URL: ${{ vars.VITE_DONATION_URL }}`. The workflow line is additive and reads a
  GitHub Environment variable outside the eleven-name Brevo guard, so the guard and the nine-name
  Render sync are unchanged; no new service, image, port, volume, healthcheck or route is added.
  Evidence: pinned `rhysd/actionlint:1.7.12` exit 0, `podman compose config`, `npm run build`,
  `npm run smoke`, and a `prod`-image build-arg grep.
- **AC-10 — Documentation.** All of the following, with the exact optional-variable sentence
  "The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one
  variable per environment (16 variables / 24 names in that Environment)." appearing at least once
  in each of `README.md`, `docs/architecture/deployment.md` and
  `docs/architecture/vercel-render-neon.md`:
  (a) `README.md` § Configuration adds the `VITE_DONATION_URL` row (default empty, build-time,
  absolute `https://` required) and § Operations adds the `VITE_DONATION_URL=https://example.com/donate
  podman compose up` override example with the build-time/restart note.
  (b) The README deployment sections are corrected: § Deployment's `production` bullet;
  § User-side asset checklist (the 15-variable / 23-name count and the Variables list); § Deployment
  Brevo runbook count sentence; and § Deploy flow step 6 lists the optional `VITE_DONATION_URL`
  among the Vercel build environment values.
  (c) `docs/architecture/deployment.md` § Secrets and variables' `production` 23-name/15-variable
  statements and § Deploy pipeline's Vercel-build sentence list the optional `VITE_DONATION_URL`.
  (d) `docs/architecture/vercel-render-neon.md` § Architecture "GitHub Environment is the source of
  truth" (23-name statement), § Environment catalog intro (15/23 counts) and § Vercel project
  (development) build sentence list the optional `VITE_DONATION_URL`.
  (e) `docs/architecture/containerization.md` records the dev passthrough and the `prod` build arg,
  adds the optional build-time value to the frontend delivery statement, and corrects "no
  environment variable is added to the frontend image" to "no runtime environment variable is added;
  the optional public `VITE_DONATION_URL` build arg is accepted"; the WebSocket and health contracts
  are unchanged.
  (f) `docs/product/glossary.md` defines `support link`; `docs/product/vision.md` § Principles states
  the free/ad-free/no-advantage invariant.
  (g) The builder proposes the `docs/features/README.md` row diff for the orchestrator to apply.
  Evidence: the pinned T5 greps in the build log and `git diff --name-only`; the frontend
  documentation-link test only resolves relative links in `docs/architecture/documentation.md` and
  is not documentation evidence for this feature.
- **AC-11 — Scope containment.** Application/config production changes are limited to
  `src/frontend/src/donation.ts`, `src/frontend/src/ui/UserPanel.tsx`,
  `src/frontend/src/ui/game-view.css`, `src/frontend/src/App.tsx`, `compose.yaml`,
  `src/frontend/Dockerfile` and `.github/workflows/deploy.yml`; `src/backend/**`, `package.json`,
  `package-lock.json`, `src/frontend/vite.config.ts`, `src/frontend/nginx.conf`,
  `src/frontend/vercel.json` and `render.yaml` are unchanged. Evidence: `git diff --name-only`.
- **AC-12 — Verification gate.** `npm run lint`, `npm run typecheck`, `npm test`,
  `npm run coverage`, `npm run build` and `npm run smoke` pass with no coverage exclusions and no
  weakened assertions. Evidence: final build log.

## Non-goals

- No payment processing, checkout, Stripe SDK, embedded form or iframe; CubeClicker never receives,
  stores or forwards card or bank data, receipts, refunds or donor identity.
- No donation history, totals, goals, progress meters, donor names or thank-you surfaces in-game.
- No in-app one-time vs recurring choice: the provider's page owns frequency and every payment
  detail; the app passes one unchanged URL.
- No analytics, tracking pixels, conversion events, referrer forwarding (`noreferrer`) or UTM
  parameters.
- No gameplay effect of any kind: no points, coins, keys, lootboxes, parts, upgrades, cosmetics,
  leaderboard weight, ad removal (there are no ads) or paid advantage.
- No account or guest coupling: the link works identically for guests and accounts and requires no
  identity.
- No new backend route, WebSocket message, database column, admin UI or runtime URL switching; the
  URL is build-time configuration.
- No second surface: the link is not added to the auth menu/forms, HUD grid, upgrades panel,
  activity feed, leaderboard or hangar panel (see Q-6).
- No localization; the copy is English like the rest of the shell.
- No new dependency and no CSP change (top-level navigation is not a resource load).

## Boundaries

- ✅ Always: use a native `<a>`; accept only absolute `https://` URLs without credentials; set
  `target="_blank"` and `rel="noopener noreferrer"`; keep the 44 px target and focus ring; keep the
  link hidden when unconfigured; keep donations gameplay-neutral; run lint, typecheck, tests,
  coverage and the feature-appropriate proof before reporting done; use concrete assertions.
- ⚠️ Ask first: adding any dependency or third-party script; changing the accepted placement of an
  existing panel; adding embeds, analytics or tracking; relaxing the https-only rule; touching the
  deploy workflow beyond the single passthrough line; editing `docs/features/README.md` (orchestrator-
  owned).
- 🚫 Never: gate gameplay or grant advantage through donations; add a checkout or payment SDK;
  handle card data; embed a third-party frame; add tracking pixels or query parameters; commit a real
  donations URL without the user's provider decision; put a secret in the bundle; edit `.env*`;
  weaken assertions or exclude production code from coverage.

## Security considerations

- **User-controlled data:** none at runtime. The only dynamic input is the build-time
  `VITE_DONATION_URL`, owned by the operator, never by players; it is validated before use and never
  rendered as anything but an anchor `href`.
- **URL injection:** the strict resolver rejects `javascript:`, `data:`, `http:` (mixed content),
  protocol-relative and relative values, a scheme-only value and any URL with embedded credentials,
  so a misconfigured or tampered value fails closed to "no link". Nothing is inserted into the DOM
  with `dangerouslySetInnerHTML`.
- **Tabnabbing and referrer leakage:** `rel="noopener noreferrer"` prevents the external page from
  reaching `window.opener` and suppresses the referrer.
- **Secrets:** `VITE_*` values are public build-time configuration and are baked into the bundle;
  the donations URL is public by design. No secret, token or API key is involved, and `.env*` stays
  user-owned.
- **Supply chain:** no new dependency, script, iframe or network request is added; the only new
  outbound action is the user-initiated top-level navigation.
- **Phishing surface:** the destination is operator-owned; players cannot change it. The label names
  the game and the destination opens in a new tab, so the game tab remains visibly alive.
- **Product invariant:** donations cannot become a purchase: there is no cart, no entitlement, no
  server acknowledgement and no state change, so no code path can grant an advantage.

## Testing strategy

- **Unit (frontend, node):** `src/frontend/src/donation.test.ts` — the pure resolver over the pinned
  valid/invalid table and `DONATION_URL_ENV_VAR` equality. No DOM, no timers.
- **Unit / SSR component (frontend, jsdom):** `src/frontend/src/ui/UserPanel.test.tsx` — exact
  markup with and without `supportUrl`, stack order, accessible name, focus; and
  `src/frontend/src/ui/game-view.css.test.ts` — declaration guard for the `.support-link` rules
  (size, wrap, focus ring, decorative glyph, absence of position/z-index/transition/animation/
  transform).
- **Integration (frontend shell, jsdom + SSR):** `src/frontend/src/App.test.tsx` — `vi.stubEnv` for
  present/absent/invalid, one-link count, exact `href`, no session calls, and confirmation that the
  existing golden shell strings are unchanged when the variable is unset.
- **Containerized e2e:** `npm run smoke` — the `prod` image still builds (default empty) and serves;
  the manual pass runs `VITE_DONATION_URL=https://example.com/ podman compose up`, joins as a guest,
  confirms the link, its focus ring, the new-tab behaviour and that the game keeps running, and greps
  the URL from a `prod` image built with `--build-arg VITE_DONATION_URL=…`.
- **Coverage:** `npm run coverage` — thresholds ≥ 80 % statements/branches/functions/lines per
  workspace; the new `donation.ts` and the changed components are included with no exclusions.
- **Commands:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`,
  `npm run smoke`; workspace pre-gates `npm test --workspace @cubeclicker/frontend` and
  `npm run coverage --workspace @cubeclicker/frontend`; pinned
  `docker.io/rhysd/actionlint:1.7.12` for the workflow change.
- **Assertion bar:** concrete expected values, exact strings and exact counts; no wildcard matchers,
  no snapshot-only tests and no assertion-free tests.

## Real-time impact

None. The link is static client-local markup: it adds no protocol message, no server route, no shared
state, no server authority, no connection-lifecycle change and no reconnection behaviour. It is
identical for guests and accounts and carries no identity, so there is no identity-vs-no-accounts
conflict. The single real-time-adjacent decision is navigation: `target="_blank"` keeps the current
tab alive, so the WebSocket and presence continue; a same-tab navigation would fire the non-bfcache
`pagehide`, send `leave` and end presence immediately (and lose a guest's in-memory session), which
is why Q-4 defaults to a new tab.

## Containerization impact

Small and convention-following, per `docs/architecture/containerization.md`:

- `compose.yaml` passes `VITE_DONATION_URL` (default empty) to the existing `frontend` dev service;
  `podman compose up` is otherwise unchanged.
- `src/frontend/Dockerfile`'s `build` stage accepts `ARG VITE_DONATION_URL=""` and exports it before
  `npm run build`, so the provider-neutral `prod` image can be built with a donations URL.
- `.github/workflows/deploy.yml` passes the optional GitHub Environment variable to the Vercel build;
  absent or empty means no link, and the existing eleven-name deploy guard is untouched.
- No new service, image tag, port, volume, healthcheck or route; the backend WebSocket endpoint
  (`GET /ws` on port 8080) and the frontend health/delivery contract are unchanged; `npm run smoke`
  needs no new service.

## Documentation impact

- `README.md` — § Configuration row and override example, plus the deployment sections that become
  stale when the Vercel build gains the optional variable: § Deployment production bullet,
  § Deploy flow step 6, § User-side asset checklist (counts and Variables list) and the
  § Deployment Brevo runbook count sentence.
- `docs/architecture/deployment.md` — § Secrets and variables `production` 23-name/15-variable
  statements (the optional variable is unset by default and adds one variable per environment when
  set) and § Deploy pipeline's Vercel-build sentence (add the optional `VITE_DONATION_URL`).
- `docs/architecture/vercel-render-neon.md` — § Architecture `GitHub Environment is the source of
  truth` and § Environment catalog intro count statements plus § Vercel project (development)
  build sentence.
- `docs/architecture/containerization.md` — frontend static-delivery bullet: dev passthrough and
  `prod` build arg; add the optional build-time value to the build-time value list and correct
  "no environment variable is added to the frontend image" to "no runtime environment variable ...
  the optional public `VITE_DONATION_URL` build arg is accepted".
- `docs/product/glossary.md` — new term `support link` (alphabetical: after `spectating`, before
  `upgrade`); `docs/product/vision.md` — free/ad-free principle bullet.
- `docs/features/README.md` — proposed row update only (orchestrator-applied).
- `docs/architecture/frontend-rendering.md` needs no change because no layer, loop or bundle rule
  changes.
- The final build/acceptance report must state: "link hidden until the user sets
  `VITE_DONATION_URL` in the target environment; the provider remains user-owned." (spec-review r1
  F6).

## Open questions

- **Q-1 (user decision; blocks final content only) — provider and final URL.** The implementation is
  provider-agnostic: any absolute `https://` page works. Candidates: Stripe Payment Link, Ko-fi, Buy
  Me a Coffee, PayPal.me, GitHub Sponsors. Until the user picks one, `VITE_DONATION_URL` stays unset
  and the link stays hidden; no other decision blocks implementation.
- **Q-2 (default with notice) — placement.** Proposed default: the top-right chrome stack under the
  `Users on Server` pill (the only always-visible corner not owned by gameplay data; no new layer,
  no collision with the HUD, leaderboard, feed, banner, hangar sheet, upgrades panel or phase
  announcement). Alternatives: the intro auth menu (every player sees it at session start, but a
  guest who wants to donate mid-session must reload and lose the session); HUD footer (crowds the
  player's stats and the left rail); above the bottom-left hangar toggle (collides with the open
  hangar sheet); inside or above the upgrades panel (risks implying pay-to-win); bottom centre
  (collides with the phase announcement). If overridden, AC-4, the plan and T2 change.
- **Q-3 (default with notice) — label and glyph.** Proposed default: visible `Support CubeClicker`
  with a CSS heart glyph and the accessible name `Support CubeClicker (opens in a new tab)`.
  Alternatives: `Donate`, `Tip the developer`, an icon-only heart (compact but less clear), no glyph.
- **Q-4 (default with notice) — target semantics.** Proposed default: `target="_blank"` plus
  `rel="noopener noreferrer"`. Alternative: same tab, which would end presence immediately through
  `pagehide`/`leave` and drop a guest's session.
- **Q-5 (default with notice) — configuration source.** Proposed default: build-time
  `VITE_DONATION_URL` (empty → hidden), passed by compose (dev), the `prod` build arg and the deploy
  workflow. Alternative: a hardcoded constant, which removes the env plumbing but makes a provider
  change a code change and prevents per-environment configuration.
- **Q-6 (default with notice) — second surface.** Proposed default: no auth-menu/forms placement; one
  link in the game chrome only. Alternative: also add a line to the auth menu and login/register
  forms for discoverability, which adds surfaces and test churn.

## Assumptions

- Vite exposes `process.env` variables prefixed `VITE_` through `import.meta.env` in dev and build
  (confirmed in the installed Vite `loadEnv`), so no `vite.config.ts` `define` entry is needed and
  `vi.stubEnv` keeps working in tests because the key is not `define`-pinned like `VITE_API_URL`.
- `UserPanel` owns the top-right chrome stack and already renders nothing before the first
  `welcome`; the link inherits that gate, so no link exists in the auth menu or pre-game.
- The non-bfcache `pagehide` sends `leave` (`docs/architecture/frontend-rendering.md` § Renderer
  lifecycle), which is why a new tab is the default.
- No CSP in `src/frontend/nginx.conf` or `src/frontend/vercel.json` blocks a top-level navigation to
  an external origin (navigation is not a resource fetch).
- The provider page accepts a plain anonymous HTTPS GET and requires no per-user token or signature.
- The project is English-only; there is no i18n layer to update.
- React SSR emits attributes in JSX order; the builder confirms the pinned string with a test run and
  adjusts the order if the installed React version differs.
- Test URLs use reserved `example.test`/`example.com` names. The one credential-shaped fixture is
  the non-secret placeholder password in `https://:placeholder@donate.example.test/give`; it carries
  an empty username and the literal password `placeholder` on a reserved test domain, so it isolates
  the password branch from the separate username-only case
  (`https://support@donate.example.test/give`). It is asserted rejected and never used or logged, and
  the deployment connection-string audit already excludes colocated `*.test.ts` fixtures, so no
  secret scanner has a real value to flag.

## Revision history

- r1 — 2026-11-30 — initial draft (planning phase).
- r2 — 2026-11-30 — spec-review r1 response. F1 (MAJOR): AC-10 rewritten to cover
  `docs/architecture/deployment.md` and the README deployment sections, naming the exact stale
  Vercel-build sentences (`deployment.md` § Deploy pipeline; `vercel-render-neon.md` § Vercel
  project (development)), the 15-variable/23-name count statements, and the exact
  unset-by-default/adds-one-variable-per-environment sentence; `plan.md` and T5's `files_owned` and
  greps extend accordingly. F2: AC-5 now says the `href` equals the resolver's returned URL exactly
  (normalization pinned by AC-3). F3: AC-3/T1 add a non-sensitive password-only fixture
  (`https://:placeholder@donate.example.test/give`: empty username, password `placeholder` on
  `example.test`) and the assumption is restated. F4: AC-7 names the
  720px-band `max-width: 8.5rem` rule. F6: the acceptance-report line is recorded in
  § Documentation impact and T6. F7: AC-10 evidence is the T5 greps, not the frontend docs-link
  test. F8: T6's scope audit gains `compose.smoke.yaml` and the must-stay-unchanged docs. F5: no
  change (the reviewer confirmed it is not a defect).
