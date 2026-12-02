# Tasks — Donation Button Reposition & Restyle

Dependency overview: T1 → T2 → T3 → T4.

Task types: T1 is the shell-location/markup change (App + UserPanel + the comment-only `donation.ts`
ownership fix, plus their unit/SSR tests). T2 is the bottom-centre placement, support-button restyle,
three-band announcement/panel spacing and the stale CSS-comment rewrite (CSS plus its declaration
guards and base computed-style integration). T3 is the documentation pass (architecture layer table
and glossary; the `docs/features/README.md` row is proposed only). T4 is the final gate: full
repository suite, the Mailpit-primed containerized smoke, scope audit and the manual 375×667 /
768×1024 / 1280×720 proof.

## T1 — Move the support anchor to the bottom-centre shell slot `[seq]`
depends_on: —
files_owned: src/frontend/src/App.tsx, src/frontend/src/App.test.tsx, src/frontend/src/ui/UserPanel.tsx, src/frontend/src/ui/UserPanel.test.tsx, src/frontend/src/donation.ts
verify: `npm run lint`, `npm run typecheck`, `npm test --workspace @cubeclicker/frontend`, `npm run coverage --workspace @cubeclicker/frontend`
acceptance: AC-1, AC-2, AC-6, AC-9, AC-11
status: [x]

Notes: In `UserPanel`, remove the `supportUrl?: string | null` prop (default and doc bullet too) and
the conditional anchor; keep every other prop and the exact markup byte-identical. In `App`, keep the
existing `const [supportUrl] = useState<string | null>(() => resolveDonationUrl())` and stop passing
`supportUrl` to `<UserPanel>`; add
`data-support-link={welcomed && supportUrl ? 'true' : 'false'}` to `<main>` after
`data-reduced-motion`, and render the anchor as the last child before the `.phase-announcement` div
when `welcomed && supportUrl`:
`<a className="support-link" href={supportUrl} target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`.
In `donation.ts`, update only the module doc comment's stale ownership sentence to say that `App`
resolves the URL once per mount and renders the anchor as a direct `<main>` child when welcomed; the
resolver function, its JSDoc, `DONATION_URL_ENV_VAR` and the invalid-input behaviour stay byte-identical
and `donation.test.ts` is not touched (r2 F4).
Tests: in `UserPanel.test.tsx` delete the `SUPPORT_URL`/`supportLink` helpers and the
`UserPanel support link` describe; the exact panel markup tests must stay green. In `App.test.tsx`
update the `shellHtml` helper's `<main>` opening tag and the pinned `data-customization-open`
assertion (line asserting `<main data-customization-open="false" data-reduced-motion="true">`) to
include `data-support-link="false"`; rewrite the `App — donation support link` describe to assert:
exactly one `.support-link` with a valid env value, `link.parentElement.tagName === 'MAIN'`,
`link.nextElementSibling.className === 'phase-announcement'`, `main.getAttribute('data-support-link') === 'true'`,
the exact anchor string/pinned `href`/`target`/`rel`/`aria-label`/text, the accessible-name and focus
evidence `getByRole('link', { name: 'Support CubeClicker (opens in a new tab)' })` and
`link.focus()` moving `document.activeElement` to the link (AC-6's DOM half; T2 owns the CSS
focus-ring/44 px half, r2 F8), zero links and `data-support-link="false"` for unset/empty/non-https,
zero links with a valid URL before welcome, the golden welcomed shell unchanged when unset apart from
the new marker, and the five session command/event fakes
(`join`, `retryConnection`, `purchaseUpgrade`, `openLootbox`, `spectateMember`) receiving zero calls
while the link renders — do not assert the `useSyncExternalStore` framework reads
(`subscribe`, `getSnapshot`, `subscribeMultiplayer`, `getMultiplayerSnapshot`) as zero, because they
are required on every render (r2 F3). Add an assertion that the verify-route shell has no
`data-support-link` attribute. No CSS change in this task; the CSS contract follows in T2.

## T2 — Bottom-centre placement, support-button restyle and three-band spacing rules `[seq]`
depends_on: T1
files_owned: src/frontend/src/ui/game-view.css, src/frontend/src/ui/game-view.css.test.ts
verify: `npm run lint`, `npm run typecheck`, `npm test --workspace @cubeclicker/frontend`, `npm run coverage --workspace @cubeclicker/frontend`
acceptance: AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
status: [x]

Notes: Replace the old `.support-link`, `::before`, `:hover` and `:focus-visible` rules with the
exact declaration lists pinned in `plan.md` § Interfaces / contracts (base absolute position with
`left`/`right` safe insets, `bottom: calc(1rem + env(safe-area-inset-bottom, 0px))`, `z-index: 4`,
`width: fit-content`, viewport-clamped `max-width`, `margin-inline: auto`, 44 px minimum, amber
gradient, dark ink, uppercase 0.82 rem label, warm glow, `filter` 90 ms transition; `::before` 1.35 rem
dark circular `'♥'` badge; hover brightness + stronger glow; active brightness 0.94; focus outline
2 px `var(--gf-focus)` offset 2 px; no `animation`, no `transform`). Replace the stale comment above
the `.support-link` rules (current text describes a raised pill with no `position`/`inset`/`z-index`/
`transition`/`animation`/`transform`) with the new contract: absolute bottom-centre, safe-area
offsets, layer 4, `width: fit-content` + `margin-inline: auto`, 90 ms filter transition, both
reduced-motion off-switch memberships and the three-band clearance (r2 F5).
Add `main[data-support-link='true'] .phase-announcement { bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px)); }`
inside the existing `@media (min-width: 721px)` block. Immediately after that block add exactly one
new clearance block:
`@media (min-width: 721px) and (max-width: 1024px)` containing the link lift
(`bottom: calc(5rem + env(safe-area-inset-bottom, 0px))`), the announcement reset
(`bottom: calc(1.5rem + env(safe-area-inset-bottom, 0px))`), the upgrades lift
(`bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px)); max-height: calc(60vh - 7.5rem)`) and the
normal-hangar lift
(`main[data-support-link='true'] .customization-panel:not([data-reveal-active='true'])` with
`bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px)); max-height: calc(60vh - 4.5rem)`); the band
must contain no reveal-state rule, so the 721px centred reveal spotlight stays the accepted overlay.
Inside the existing `@media (max-width: 720px)` block add `.support-link { bottom: calc(5rem + env(safe-area-inset-bottom, 0px)); }`
plus the three `main[data-support-link='true']` panel rules that lift `.upgrades-panel`,
`.customization-panel` and `.customization-panel[data-reveal-active='true']` to
`calc(8.5rem + env(safe-area-inset-bottom, 0px))` and reduce their max-heights by `3.5rem`
(`calc(35vh - 3.5rem)`, `calc(45vh - 3.5rem)`, `calc(60vh - 3.5rem)`). Add `.support-link` to both
existing reduced-motion off-switch selector lists (OS `@media (prefers-reduced-motion: reduce)` and
the single `main[data-reduced-motion='true']` block); do not add any other media block.
Tests in `game-view.css.test.ts`: replace the old `support link chrome` describe with exact
declaration-list guards for the five base rules, the phone link override, the 721px announcement lift
and the four clearance-band rules; add layer assertions (`z-index: 4`, `4 > 3`, `4 < 5`,
`4 < 20/21/100`); pin the media-scoped rules through the existing static parser —
`findRule(mediaRules('@media (min-width: 721px)'), "main[data-support-link='true'] .phase-announcement")`
and `mediaRules('@media (min-width: 721px) and (max-width: 1024px)')` with exact declaration lists,
plus an assertion that the band block's only `data-reveal-active` occurrence is the hangar lift's
`:not(...)` (no reveal-state rule) and that the band block appears after the exact
`@media (min-width: 721px) {` block (source order for the announcement reset).
Do **not** assert the media-scoped announcement/band values through `withGameStyles`
`getComputedStyle`: jsdom does not evaluate `@media` rules (spec-review r1 F2); keep the
`withGameStyles` case for the computed **base** `.support-link` declarations (`position: absolute`,
`z-index: 4`, `min-height: 44px`, `display: inline-flex`, `border-radius: 999px`,
`box-sizing: border-box`). Add the clearance arithmetic `1 + 2.75 <= 4.5`, `1.5 + 3 <= 5`
(announcement budget), `5 + 2.75 <= 8.5`, `1 + 2.75 <= 5`, `8.5 - 1 = 7.5` and `8.5 - 4 = 4.5` (band
top-edge preservation), `8.5 - 5 = 3.5` (phone max-height preservation), and the boundary identities
for the 17 rem conservative width: `1024 / 2 + 136 = 648 < 1024 - 16 - 352 = 656`,
`16 + 352 = 368 < 1024 / 2 - 136 = 376` and `1025 / 2 + 136 = 648.5 < 1025 - 368 = 657` (>= 8 px). Extend `OS_REDUCED_SELECTOR_PARTS` and
`SESSION_REDUCED_SELECTOR_PARTS` with `.support-link` and assert the exact block declarations; add
absence guards for `animation` on `.support-link`/`::before` and a link-scoped hiding guard: no
`display: none` on `.support-link` or on any `main[data-support-link='true']` rule, while keeping the
accepted `main[data-customization-open='true'] .upgrades-panel { display: none; }` (r2 F6). Keep the
existing single-720/single-721/single-short-viewport block counts green and add exactly one
`(min-width: 721px) and (max-width: 1024px)` block.

## T3 — Documentation pass `[seq]`
depends_on: T2
files_owned: docs/architecture/frontend-rendering.md, docs/product/glossary.md
verify: `npm run lint`, `npm run typecheck`, `npm test --workspace @cubeclicker/frontend`, `grep -nF '| Support link | 4 |' docs/architecture/frontend-rendering.md`, `grep -nF 'bottom: calc(1rem + env(safe-area-inset-bottom, 0px))' docs/architecture/frontend-rendering.md`, `grep -nF '4.5rem' docs/architecture/frontend-rendering.md`, `grep -nF '8.5rem' docs/architecture/frontend-rendering.md`, `grep -nF '3.5rem' docs/architecture/frontend-rendering.md`, `grep -nF '(min-width: 721px) and (max-width: 1024px)' docs/architecture/frontend-rendering.md`, `grep -nF '7.5rem' docs/architecture/frontend-rendering.md`, `grep -nF 'bottom centre of the game shell' docs/product/glossary.md`, `! grep -nF 'top-right chrome' docs/product/glossary.md`, `git diff --name-only`
acceptance: AC-10
status: [x]

Notes: In `docs/architecture/frontend-rendering.md` § Game shell layering add the row
`| Support link | 4 | .support-link (bottom-centre; above the panel layer, below the level banner) |`
and a short paragraph pinning: the anchor is a direct `<main>` child, absolutely positioned at
`bottom: calc(1rem + env(safe-area-inset-bottom, 0px))`, centred with left/right safe insets,
`width: fit-content` and `margin-inline: auto`; at `max-width: 720px` it moves to `5rem`; while
`main[data-support-link='true']`, the phase announcement moves to `4.5rem` above the desktop link;
at `(min-width: 721px) and (max-width: 1024px)` (the clearance band, Q-4/r2 F1) the link lifts to
`5rem`, the announcement returns to `1.5rem`, and the upgrades/customization panels lift to `8.5rem`
with max-heights reduced by `7.5rem` and `4.5rem`, preserving their accepted top edges, while the
reveal spotlight stays the centred overlay; on the phone band the upgrades/customization/reveal
surfaces move to `8.5rem` with max-heights reduced by `3.5rem`. State explicitly that the band
exists so the persistent layer-4 button never covers the always-visible corner panels on tablet and
small-laptop widths. Use those literal strings so the T3 greps match. In `docs/product/glossary.md`
§ `support link` replace "top-right chrome" with the exact phrase `bottom centre of the game shell`
and mention the professional support-button pill; keep the no-payment/no-advantage/no-account text.
Do **not** edit `docs/features/README.md` or `status.md`; record the proposed row diff in the build
log for the orchestrator:
`| donation-button-bottom-center-restyle | Donation Button Reposition & Restyle (bottom-centre support button) | <state> | 2026-11-30 |`.
Also record the acceptance-report line: "the existing `VITE_DONATION_URL` value renders the restyled
bottom-centre button; no configuration or provider change was made."

## T4 — Verify & integrate `[seq]`
depends_on: T1, T2, T3
files_owned: —
verify: `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`, `podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit`, `podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke`, `git diff --name-only`
acceptance: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12
status: [x]

Notes: Run the full gate and record raw output. Run the repository's CI/README smoke recipe and
record both commands in the build log: pre-start Mailpit with
`podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit`, then
`podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke` (equivalently `npm run smoke`
after the pre-start); a cold one-shot smoke can fail 9/12 without the pre-start (r2 F9). Confirm
AC-11 with `git diff --name-only`: only `src/frontend/src/App.tsx`,
`src/frontend/src/ui/UserPanel.tsx`, `src/frontend/src/ui/game-view.css`, the comment-only
`src/frontend/src/donation.ts`, their test files and the T3 docs changed; confirm the `donation.ts`
diff touches only the module doc comment. `compose.yaml`, `compose.smoke.yaml`,
`src/frontend/Dockerfile`, `.github/workflows/deploy.yml`, `src/backend/**`, `package.json`,
`package-lock.json`, `src/frontend/vite.config.ts`, `src/frontend/nginx.conf`,
`src/frontend/vercel.json`, `render.yaml`, `README.md`, `docs/architecture/containerization.md`,
`docs/architecture/deployment.md`, `docs/product/vision.md`, `docs/features/README.md` and
`docs/features/donation-button-bottom-center-restyle/status.md` are unchanged. Manual containerized
pass: `VITE_DONATION_URL=https://ko-fi.com/raultorres26 podman compose up` and join as a guest; at
1280×720 confirm the bottom-centre amber pill with the heart badge, the announcement above it during
intro and a travel, the untouched hangar toggle/upgrades panel, the focus ring, the new-tab
navigation and a live socket/presence; at 768×1024 confirm the pill above the hangar toggle, the
announcement below it, the upgrades/normal-hangar panels above it with every row reachable, and the
centred reveal spotlight unchanged; at 375×667 confirm the pill above the hangar toggle, the
announcement below it, the upgrades/customization/reveal panels above it, and every row reachable by
scrolling; repeat with the empty value (`VITE_DONATION_URL= podman compose up`) at all three
viewports and confirm no pill and the accepted layout; then run the Mailpit pre-start and
`npm run smoke` (default empty) green. Record the screenshots, the smoke commands/output and the
proposed `docs/features/README.md` row in the build log.
