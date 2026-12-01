---
feature: donation-button-bottom-center-restyle
revision: 2
---

# Plan — Donation Button Reposition & Restyle

## Architecture

**One static, build-configured anchor, moved to a shell-owned bottom-centre slot and restyled as a
primary support button.** There is no server, protocol, persistence or state-management work.

- **Configuration (build-time, unchanged resolver).** `resolveDonationUrl` in
  `src/frontend/src/donation.ts` still returns the normalized `https://` URL or `null`. `App`
  resolves it once per mount in a lazy `useState` initializer and now owns the rendering instead of
  forwarding it to `UserPanel`. `donation.ts` gets a **comment-only** ownership update (the module
  doc comment still says `App` "hands it to `UserPanel` as a prop"): the resolver code and
  `donation.test.ts` stay unchanged. The accepted compose/Dockerfile/deploy plumbing is untouched.
- **Placement (shell-owned).** `App` renders the anchor as a direct child of `<main>`, immediately
  before the `.phase-announcement` element, only when `welcomed && supportUrl` (the welcome gate is
  preserved). `<main>` gains `data-support-link="true" | "false"` (true only while the anchor
  renders), mirroring the existing `data-customization-open` pattern so CSS can lift the
  announcement/panels without `:has()`.
- **Centring without a transform.** The base `.support-link` rule is absolutely positioned inside
  `<main>` with `left`/`right` safe-area insets, `bottom: calc(1rem + safe-area)`,
  `width: fit-content`, `margin-inline: auto` and a viewport clamp. This keeps the button centred
  while leaving `transform` unused, so the press state can be a pure `filter` change.
- **Layer.** The button is layer 4: above the panel layer 3 (so it is never buried by the HUD,
  feed, leaderboard, upgrades, users panel or phase announcement), below the level-complete banner 5,
  reveal spotlight 20, customization toggle 21 and auth 100. The layer table in
  `docs/architecture/frontend-rendering.md` gains the row.
- **Collision resolution (the accepted Q-2 objection + spec-review r1 F1).** The phase announcement
  and the bottom-corner chrome are the only other bottom-surface elements. Three width bands keep
  the interactive link clear of the game's own controls:

  | Band | Link bottom | Announcement bottom | Corner panels |
  | --- | --- | --- | --- |
  | desktop `> 1024px` | `1rem` (base) | `4.5rem` (lifted above the link, 0.75 rem gap) | accepted bases (`1rem` upgrades, `4rem` normal hangar) |
  | clearance `721–1024px` | `5rem` (above the 44 px toggle) | `1.5rem` (accepted base, below the link) | lifted to `8.5rem` with top-preserving max-height reductions (`calc(60vh - 7.5rem)` upgrades, `calc(60vh - 4.5rem)` normal hangar); the reveal spotlight stays the centred overlay |
  | phone `≤ 720px` | `5rem` | `1.5rem` | lifted from `5rem` to `8.5rem` with `3.5rem`-reduced max-heights (`35vh`/`45vh`/`60vh`), top edges preserved |

  Bands inside the 721–1024 px range: toggle `[1, 3.75]rem`, announcement `[1.5, 4.5]rem`, link
  `[5, 7.75]rem`, panels from `8.5rem` — gaps 1.25, 0.5 and 0.75 rem, so the layer-4 link can never
  intercept a panel buy button or the hangar toggle anywhere in the band. The band's per-panel
  max-height reductions are the lifts themselves (`8.5 − 1 = 7.5`, `8.5 − 4 = 4.5`), because the
  band starts from the desktop bases `1rem`/`4rem`; the review's generic `3.5rem` figure is correct
  only for the phone band's shared `5rem` base. Above the band the accepted layouts return and the
  boundary arithmetic (`1025/2 + 136 < 1025 − 368`, ≥ 8 px with the `17rem` conservative width bound)
  keeps the link horizontally clear of the corner panels.
- **Presentation.** The new look is the shell's existing primary-CTA anatomy: a warm amber capsule
  with dark `--gf-cta-text` ink, uppercase bold label, a `♥` heart in a dark circular `::before`
  badge, a warm glow, hover brightness + glow, active brightness press and the shared `gf-focus`
  ring. No icon component, dependency, image or inline style is added.
- **Navigation.** A native `<a href target="_blank" rel="noopener noreferrer">` keeps the current
  page (WebSocket, presence, guest session) alive. Nothing is fetched, embedded or tracked.

Data flow:

```text
process env (compose dev / Docker build arg / GitHub Environment → Vercel build)   [unchanged]
  → Vite import.meta.env.VITE_DONATION_URL                                          [unchanged]
  → resolveDonationUrl()  (https-only, no credentials; null = off)                  [unchanged]
  → App useState once per mount
  → welcomed && supportUrl ? <a class="support-link" …> : null
  → <main data-support-link="true|false"> + game-view.css positioning/layers
  → provider page in a new tab (operator-owned; one-time/recurring decided there)
```

State ownership: none shared. The URL is immutable build-time configuration; the anchor owns no
state, reads no snapshot, writes no storage and sends nothing. The `data-support-link` marker is
derived, not stored.

## Interfaces / contracts

- **`UserPanel` prop removal.** `supportUrl?: string | null` is removed; every other prop and the
  default markup are unchanged. The component no longer renders any anchor.

- **`donation.ts` comment-only contract (r2 F4).** The module doc comment's ownership sentence
  becomes: `App` resolves the URL once per mount and renders the anchor as a direct `<main>` child
  when welcomed. The resolver function, its JSDoc, `DONATION_URL_ENV_VAR` and the invalid-input
  behaviour are unchanged.

- **`App` shell contract.** `<main>` gains the marker, and the anchor renders as the last child
  before the live region:

  ```tsx
  <main
    data-customization-open={customizationOpen ? 'true' : 'false'}
    data-reduced-motion={snapshot.reducedMotion ? 'true' : 'false'}
    data-support-link={welcomed && supportUrl ? 'true' : 'false'}
  >
    …
    {welcomed && supportUrl ? (
      <a
        className="support-link"
        href={supportUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Support CubeClicker (opens in a new tab)"
      >
        Support CubeClicker
      </a>
    ) : null}
    <div className="phase-announcement" role="status" aria-live="polite">
      …
    </div>
  </main>
  ```

  The anchor's SSR string stays exactly
  `<a class="support-link" href="<resolved URL>" target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`.

- **CSS contract (`src/frontend/src/ui/game-view.css`).** The following rules are pinned; the CSS
  guard asserts each declaration list verbatim. The `.support-link` base rule (placement + visual
  declarations; AC-3's placement subset is the position/inset/layer lines, AC-4's visuals the rest):

  ```css
  .support-link {
    position: absolute;
    left: calc(1rem + env(safe-area-inset-left, 0px));
    right: calc(1rem + env(safe-area-inset-right, 0px));
    bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
    z-index: 4;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    box-sizing: border-box;
    width: fit-content;
    max-width: calc(100vw - 2rem - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
    min-height: 44px;
    margin-inline: auto;
    padding: 0.55rem 1.15rem;
    border: 1px solid var(--gf-rim-warm);
    border-radius: 999px;
    background: linear-gradient(180deg, var(--gf-amber), var(--gf-amber-deep));
    box-shadow: 0 0 18px rgba(255, 179, 92, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28);
    color: var(--gf-cta-text);
    font: inherit;
    font-size: 0.82rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    transition: filter var(--motion-ui-button-press-ms) ease;
  }

  .support-link::before {
    content: '♥';
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 1.35rem;
    height: 1.35rem;
    border-radius: 50%;
    background: rgba(26, 18, 6, 0.16);
    color: var(--gf-cta-text);
    font-size: 0.85rem;
    line-height: 1;
    pointer-events: none;
  }

  .support-link:hover {
    filter: brightness(1.08);
    box-shadow: 0 0 24px rgba(255, 179, 92, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.34);
  }

  .support-link:active {
    filter: brightness(0.94);
  }

  .support-link:focus-visible {
    outline: 2px solid var(--gf-focus);
    outline-offset: 2px;
  }
  ```

  The stale comment above the old `.support-link` rules (currently describing a raised pill with
  "no `position`, `inset`, `z-index`, `transition`, `animation` or `transform`") is replaced in T2
  (r2 F5) with the new contract: absolute bottom-centre, safe-area offsets, layer 4,
  `width: fit-content` + `margin-inline: auto`, 90 ms filter transition, both reduced-motion
  off-switch memberships, and the three-band clearance.

  Inside the existing `@media (min-width: 721px)` block (after the reveal rule), add:

  ```css
  main[data-support-link='true'] .phase-announcement {
    bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px));
  }
  ```

  Immediately **after** that 721px block, add the new clearance band (a single block; it must
  follow the 721 block because its announcement reset wins on source order at equal specificity):

  ```css
  @media (min-width: 721px) and (max-width: 1024px) {
    main[data-support-link='true'] .support-link {
      bottom: calc(5rem + env(safe-area-inset-bottom, 0px));
    }

    main[data-support-link='true'] .phase-announcement {
      bottom: calc(1.5rem + env(safe-area-inset-bottom, 0px));
    }

    main[data-support-link='true'] .upgrades-panel {
      bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px));
      max-height: calc(60vh - 7.5rem);
    }

    main[data-support-link='true'] .customization-panel:not([data-reveal-active='true']) {
      bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px));
      max-height: calc(60vh - 4.5rem);
    }
  }
  ```

  The band block contains no reveal-state rule — the only `data-reveal-active` occurrence is inside
  the hangar lift's `:not(...)` — so the desktop reveal spotlight in the 721px block stays the
  accepted centred overlay (`z-index: 20`, above the link).

  Inside the existing `@media (max-width: 720px)` block (after the reveal bottom-sheet rule), add:

  ```css
  .support-link {
    bottom: calc(5rem + env(safe-area-inset-bottom, 0px));
  }

  main[data-support-link='true'] .upgrades-panel {
    bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px));
    max-height: calc(35vh - 3.5rem);
  }

  main[data-support-link='true'] .customization-panel {
    bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px));
    max-height: calc(45vh - 3.5rem);
  }

  main[data-support-link='true'] .customization-panel[data-reveal-active='true'] {
    bottom: calc(8.5rem + env(safe-area-inset-bottom, 0px));
    max-height: calc(60vh - 3.5rem);
  }
  ```

  Inside both reduced-motion off-switch selector lists, add `.support-link` (the OS block and the
  `main[data-reduced-motion='true']` block each already declare `animation: none; transition: none`).
  No other media block is added: the existing `(max-height: 760px)`,
  `(max-width: 720px) and (max-height: 600px)` and `prefers-reduced-motion` blocks stay, and there
  must be exactly one `(max-width: 720px)` block, one `(min-width: 721px)` block and one
  `(min-width: 721px) and (max-width: 1024px)` band block.

  Arithmetic pinned by the tests: desktop link band `[1, 3.75]rem` with the announcement at
  `4.5rem` (0.75 rem gap); band link band `[5, 7.75]rem`, toggle `[1, 3.75]rem` (1.25 rem gap),
  announcement `[1.5, 4.5]rem` (0.5 rem gap), panels from `8.5rem` (0.75 rem gap) and
  `8.5 − 1 = 7.5`, `8.5 − 4 = 4.5` for the top-edge preservation; phone link band `[5, 7.75]rem`,
  panels from `8.5rem` and `8.5 − 5 = 3.5` for the max-height preservation; boundary identities for
  the 17 rem (272 px) conservative button width: `1024/2 + 136 = 648 < 1024 − 16 − 352 = 656`,
  `16 + 352 = 368 < 1024/2 − 136 = 376` and `1025/2 + 136 = 648.5 < 1025 − 368 = 657` (≥ 8 px).

## File inventory

| Path | New/Edit | Purpose |
| --- | --- | --- |
| `src/frontend/src/App.tsx` | Edit | Render the anchor as a `<main>` child; add `data-support-link`; stop passing `supportUrl` to `UserPanel` |
| `src/frontend/src/App.test.tsx` | Edit | Shell-location/attribute/conditional tests; accessible name/focus; golden helper update; exact anchor and zero session-command-call checks |
| `src/frontend/src/ui/UserPanel.tsx` | Edit | Remove the `supportUrl` prop, the anchor and its doc bullet |
| `src/frontend/src/ui/UserPanel.test.tsx` | Edit | Remove the support-link describe/helpers; keep exact panel markup tests |
| `src/frontend/src/donation.ts` | Edit (comment only) | Correct the stale "hands it to `UserPanel` as a prop" ownership comment; resolver code unchanged |
| `src/frontend/src/ui/game-view.css` | Edit | `.support-link` placement/visual/spacing rules; rewritten comment; announcement lift; 721–1024 clearance band; phone-band overrides; reduced-motion membership |
| `src/frontend/src/ui/game-view.css.test.ts` | Edit | Exact declaration guards (base/band/phone), layer 4, three-band clearance arithmetic and boundary identity, reduced-motion lists, base computed-style integration |
| `docs/architecture/frontend-rendering.md` | Edit | § Game shell layering: layer-4 row + bottom-centre three-band rule paragraph |
| `docs/product/glossary.md` | Edit | § support link placement/appearance correction |
| `docs/features/README.md` | Proposed only | Feature row for `donation-button-bottom-center-restyle`; orchestrator-owned, not edited |

Unchanged on purpose: `src/frontend/src/donation.test.ts`,
`src/frontend/src/ui/icons.tsx` and `icons.test.tsx`, `src/frontend/src/ui/app.css`,
`src/frontend/src/ui/CustomizationToggle.tsx`, `src/frontend/src/ui/UpgradesPanel.tsx`,
`compose.yaml`, `compose.smoke.yaml`, `src/frontend/Dockerfile`, `.github/workflows/deploy.yml`,
`src/backend/**`, `package.json`, `package-lock.json`, `src/frontend/vite.config.ts`,
`src/frontend/nginx.conf`, `src/frontend/vercel.json`, `render.yaml`, `README.md`,
`docs/architecture/containerization.md`, `docs/architecture/deployment.md`, `docs/product/vision.md`,
`docs/features/donation-button-bottom-center-restyle/status.md` (orchestrator-owned).

## Key decisions

| # | Decision | Rationale | Alternatives considered |
| --- | --- | --- | --- |
| 1 | Move the anchor out of `UserPanel` into `App` as a direct `<main>` child | Placement is shell-level chrome, not a crew-list stack item; the anchor string stays byte-identical and the welcome gate is preserved with `welcomed && supportUrl` | Keep it inside `UserPanel` and absolutely position it (an out-of-context child of a top-right stack; conflicts with the panel's `align-items: flex-end`) |
| 2 | `data-support-link` (`"true"` / `"false"`) on `<main>` | Gives CSS a deterministic hook for the announcement/panel spacing, mirrors `data-customization-open`, and avoids a `:has()` dependency the repo does not use | `:has(.support-link)` (modern but untested here); CSS sibling selectors (panels precede the anchor); a wrapper element (extra DOM) |
| 3 | Absolute bottom-centre with `left`/`right` insets + `width: fit-content` + `margin-inline: auto` | Centres without `transform`, keeps the press state a pure `filter` change, and clamps to the viewport/safe areas | `left: 50%; transform: translateX(-50%)` (press transform must preserve the translate; extra complexity in the reduced-motion guard) |
| 4 | Layer 4 (above panels 3, below banner 5) | The persistent support action must not be buried by any panel surface, but must not cover the celebratory banner, reveal, toggle or auth overlays | Layer 3 (paints under a later panel at mid widths); layer 21 (would cover the reveal/toggle) |
| 5 | Desktop `> 1024px`: button at `1rem`, announcement lifted to `4.5rem` when present | Keeps the button at the true bottom edge as requested, while the transient announcement clears it with a 0.75 rem gap and no new transform; the corner panels return to their accepted bases and the boundary arithmetic keeps them horizontally clear | Button above the announcement (interactive element would move up into the corner-panel band); hide during announcements (phase coupling, rejected) |
| 6 | Tablet/small-laptop clearance band `721–1024px`: link at `5rem`, announcement back to `1.5rem`, corner panels lifted to `8.5rem` with top-preserving max-height reductions; reveal spotlight stays centred (r2 F1) | Removes the real persistent layer-4 overlap with the upgrades panel (≈ 721–990 px) and the hangar toggle/panel near 721 px; the link can never intercept a panel buy button; top-edge preservation avoids new leaderboard/feed collisions and the scroll containers keep every row reachable | Accept the overlap (rejected by review); hide the link at these widths (removes the surface); uniform `3.5rem` max-height reduction (lowers the accepted top edges by 4 rem/1 rem at these bases); a second breakpoint (out of scope) |
| 7 | Phone `≤ 720px`: button at `5rem` above the hangar toggle; panels lift to `8.5rem` with `3.5rem`-smaller max-heights | The 44 px toggle plus the 44 px button cannot share the bottom row at 375 px; preserving each panel's top edge avoids new leaderboard/feed collisions while the scroll containers keep every row reachable | Button at the bottom edge (overlaps the toggle); icon-only toggle (changes accepted chrome); hide the button (removes the surface) |
| 8 | Amber primary-CTA anatomy and a `::before` heart badge | A deliberate, product-grade support button; reuses the already contrast-pinned `GF_CTA_TEXT`/amber pair and the `--motion-ui-button-press-ms` token; no icon/dependency churn | Keep the glass pill (the current look the user rejected); add an icon component (touches `icons.tsx` and its pinned export test); provider-brand colours (brand/dependency surface) |
| 9 | Filter-only press (`hover`/`active` brightness) | A real state change with no transform or layout movement; reduced motion only has to disable the 90 ms transition | `transform: scale/translate` (needs a transform off-switch in both reduced-motion blocks; interacts with centring) |
| 10 | No config/container/documentation-plumbing change; `donation.ts` comment-only fix | The accepted `VITE_DONATION_URL` resolver and passthrough already work; this is a CSS/TSX change plus the stale-comment correction | Re-plumbing the URL (unnecessary, would reopen the accepted deployment work); leaving the stale comment (contradicts the code) |

## Risks & mitigations

- **Band panel content shrinks by 7.5 rem (upgrades) / 4.5 rem (normal hangar)** → the panels are
  already scroll containers (`overflow-y: auto`), the top edges stay fixed, and the 768×1024 manual
  pass checks every row is reachable; the exact `max-height` values are pinned by
  `game-view.css.test.ts`.
- **Band boundary at 1024/1025 px** → the band's vertical separation makes horizontal panel overlap
  irrelevant inside the band; above it the corner panels return to their accepted bases and the
  pinned arithmetic (`1025/2 + 136 < 1025 − 368`) leaves ≥ 8 px horizontal clearance to both panels
  for the 17 rem conservative button width. The 768×1024 manual proof covers the band's hardest
  width; 1280×720 covers desktop.
- **Source-order dependency for the band's announcement reset** → the band block is placed after the
  existing `min-width: 721px` block and the CSS guard pins both the block order (`indexOf` of the two
  exact media selectors) and the exact declaration list, so a later refactor cannot silently drop
  the reset.
- **Reveal spotlight covers the button** → the button stays at layer 4 below the reveal 20; the
  reveal is a foreground, dismissible task and the button returns on dismissal; it never covers the
  reveal or toggle. Q-5 records the alternative.
- **Amber CTA reads as a purchase** → the label is `Support CubeClicker`, there is no price, coin,
  cart or entitlement, and Q-1's checkpoint explicitly compares the amber default with the neutral
  alternatives; the product invariant and AC-9 stay intact.
- **Test churn in exact shell strings** → the golden helper gains one attribute and the pinned
  `data-customization-open` assertion is updated; the anchor string itself is unchanged, so no
  assertion is weakened and no snapshot is introduced.
- **jsdom cannot evaluate `@media` in `getComputedStyle`** → the media-scoped rules (the 721px
  announcement lift and the whole clearance band) are proven by the static parser with exact
  declaration lists; computed-style assertions are limited to the base `.support-link` declarations.
- **SSR attribute-order drift** → the anchor adds no attributes, so the accepted string is stable;
  the builder still confirms it with a test run.
- **CSS specificity with the new compound rules** → the `main[data-support-link='true'] …` selectors
  are (0,2,1), the hangar lift is (0,3,1) via `:not(...)`, and all win over the base (0,1,0) rules
  regardless of source order; the band's announcement reset ties the 721px rule and wins by source
  order, which the guard pins.
- **Reduced-motion regression** → `.support-link` is added to both existing off-switch lists (no new
  block), and the single-OS-block/single-session-block guards stay green.
- **Scope creep toward payment features** → AC-9/AC-11 and the three-tier boundaries forbid any
  checkout, entitlement, analytics or server coupling.

## Verification

Automated (all commands from `AGENTS.md`):

```bash
npm run lint
npm run typecheck
npm test
npm run coverage   # thresholds >= 80 statements/branches/functions/lines per workspace
npm run build      # fresh Vite build + bundle-budget gate
# Mailpit pre-start (CI/README recipe), then the containerized smoke:
podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit
podman compose -f compose.yaml -f compose.smoke.yaml run --rm smoke   # equivalently: npm run smoke
```

Frontend pre-gates during T1/T2: `npm run test --workspace @cubeclicker/frontend` and
`npm run coverage --workspace @cubeclicker/frontend`.

Containerized manual pass (recorded in the build log with screenshots):

1. `VITE_DONATION_URL=https://ko-fi.com/raultorres26 podman compose up` (the value is already in the
   local shell; an explicit override keeps the proof deterministic) and open
   `http://localhost:5173`; join as a guest.
2. At 1280×720: the amber `Support CubeClicker` pill is centred at the bottom edge with the heart
   badge; during the intro and a travel the phase announcement appears above it with visible
   clearance; the bottom-left hangar toggle and bottom-right upgrades panel are untouched; Tab reaches
   the button with the cyan focus ring; Enter opens the Ko-fi page in a new tab while the game tab's
   socket stays connected and presence is kept.
3. At 768×1024 (the r2 F1 band proof): the pill sits above the hangar toggle with the phase
   announcement below it; the upgrades panel and the normal hangar panel start above the pill; open
   the hangar and confirm the panel stays above the pill and every row is reachable by scrolling;
   trigger a lootbox reveal and confirm the centred spotlight is unchanged and dismissible.
4. At 375×667: the pill sits above the hangar toggle, the announcement sits below it, the upgrades
   panel starts above it, and opening the hangar/reveal keeps the panel above the pill; all rows stay
   reachable by scrolling.
5. Repeat with the empty value (`VITE_DONATION_URL= podman compose up`): no pill, and the shell layout
   is identical to the accepted one at 1280×720, 768×1024 and 375×667.
6. Run the Mailpit pre-start and `npm run smoke` (default empty value) and record both commands and
   their output in the build log.

## Open questions

See `spec.md` § Open questions: Q-1 "based on competence" visual default (user checkpoint; the
checkpoint explicitly compares the amber default with the neutral alternatives), Q-2 phone placement
above the hangar toggle, Q-3 label/name, Q-4 tablet/small-laptop clearance band (approved decision
after spec-review r1 F1), Q-5 stacking under the reveal/hangar. All except Q-1 are default-with-notice
and recorded above as decisions. `status.md` is orchestrator-owned and lists Q-1 as the pending user
checkpoint.

## Assumptions

See `spec.md` § Assumptions. Notably: the client's phrase is read as a professional support-button
look; the announcement is transient and non-interactive; the band/phone panels are scroll containers;
the mandated viewports are 375×667, 768×1024 and 1280×720; the button's max-content width is at most
17 rem (272 px) for the boundary arithmetic; Vite/`vi.stubEnv` behavior, SSR attribute order and the
no-CSP navigation assumption are unchanged from the accepted donation feature; and
`VITE_DONATION_URL=https://ko-fi.com/raultorres26` is already configured in both GitHub Environments
and the local shell.
