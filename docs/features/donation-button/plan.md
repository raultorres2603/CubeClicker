---
feature: donation-button
revision: 2
---

# Plan — Donation Button (voluntary, external, non-pay)

## Architecture

**One static, build-configured link in the existing top-right chrome stack.** There is no server,
protocol, persistence or state-management work.

- **Configuration (build-time).** `VITE_DONATION_URL` is a public Vite variable. `compose.yaml`
  passes it to the `frontend` dev service (default empty), the `prod` image accepts it as a build-stage
  arg, and `deploy.yml` forwards the optional GitHub Environment value to the Vercel build. Vite's
  `loadEnv` merges prefixed `process.env` values into `import.meta.env`, so no `vite.config.ts`
  `define` entry is added; keeping the key out of `define` also keeps `vi.stubEnv` effective in tests
  (unlike `VITE_API_URL`, which is pinned by `define`).
- **Resolution (pure).** `src/frontend/src/donation.ts` exports `DONATION_URL_ENV_VAR` and
  `resolveDonationUrl(env = import.meta.env)`, which trims, parses with `new URL`, and returns the
  normalized `href` only for an absolute `https:` URL with a host and no username/password; every
  other value returns `null` (feature off).
- **Wiring (shell).** `App` resolves the URL once per mount in a lazy `useState` initializer (the value
  is build-time constant, and App re-renders every frame) and passes it to `UserPanel` as
  `supportUrl`. `UserPanel` already owns the always-visible top-right stack and is rendered only after
  the first `welcome`; the link inherits that gate.
- **Presentation.** `UserPanel` renders the conditional anchor after the `Users on Server` toggle and
  the optional `Return to my cube`, before an open `Crew` list. `.support-link` is styled in
  `game-view.css` as a raised Neon Forge pill matching `.users-badge` (border, radius, raised surface,
  44 px target), with a CSS `::before` heart, hover rim and `:focus-visible` ring. No `position`,
  `z-index`, `transition`, `animation` or `transform` is declared, so the shell layer table and both
  reduced-motion off-switches are untouched.
- **Navigation.** A native `<a href target="_blank" rel="noopener noreferrer">` navigates in a new tab,
  which keeps the current page (WebSocket, presence, guest session) alive. Nothing is fetched,
  embedded or tracked by the app.

Data flow:

```text
process env (compose dev / Docker build arg / GitHub Environment → vercel build)
  → Vite import.meta.env.VITE_DONATION_URL
  → resolveDonationUrl()  (https-only, no credentials; null = off)
  → App useState once per mount
  → UserPanel supportUrl prop
  → <a class="support-link" href target="_blank" rel="noopener noreferrer" aria-label=…>
  → provider page in a new tab (operator-owned; one-time/recurring decided there)
```

State ownership: none shared. The URL is immutable build-time configuration; the link owns no state,
reads no snapshot, writes no storage and sends nothing.

## Interfaces / contracts

- **Resolver**

  ```ts
  export const DONATION_URL_ENV_VAR = 'VITE_DONATION_URL';

  export function resolveDonationUrl(
    env: Record<string, unknown> = import.meta.env as unknown as Record<string, unknown>,
  ): string | null;
  ```

  Rules, in order: non-string → `null`; trim; `''` → `null`; `new URL` failure → `null`;
  `protocol !== 'https:'` → `null`; empty `hostname` → `null`; non-empty `username` or `password` →
  `null`; otherwise `parsed.href` (so a bare host normalizes to a trailing `/`).

- **Component prop.** `UserPanel` gains `supportUrl?: string | null` (default `null`); every existing
  prop and the default markup are unchanged when it is omitted.

- **Markup contract (SSR, exact):**

  ```html
  <a class="support-link" href="https://…" target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>
  ```

- **CSS contract (`game-view.css`):**

  ```css
  .support-link {
    box-sizing: border-box; display: inline-block; max-width: 100%; min-height: 44px;
    padding: 0.5rem 1rem; border: 1px solid var(--gf-rim); border-radius: 999px;
    background: var(--gf-surface-raised); color: var(--gf-text); font: inherit;
    font-size: 0.9rem; letter-spacing: 0.02em; text-align: center; text-decoration: none;
    white-space: normal; cursor: pointer;
  }
  .support-link::before { content: '♥'; color: var(--gf-amber); pointer-events: none; }
  .support-link:hover { border-color: var(--gf-rim-strong); color: var(--gf-rim-strong); }
  .support-link:focus-visible { outline: 2px solid var(--gf-focus); outline-offset: 2px; }
  ```

  No `position`, `inset`, `z-index`, `transition`, `animation` or `transform` anywhere in these rules.

- **Build/deploy contract.** `compose.yaml` frontend environment
  `VITE_DONATION_URL: "${VITE_DONATION_URL:-}"`; `src/frontend/Dockerfile` build stage
  `ARG VITE_DONATION_URL=""` + `ENV VITE_DONATION_URL=${VITE_DONATION_URL}` before `npm run build`;
  `deploy.yml` `Build Vercel frontend` step env `VITE_DONATION_URL: ${{ vars.VITE_DONATION_URL }}`.
  Unset evaluates empty → resolver returns `null` → no link.

## File inventory

| Path | New/Edit | Purpose |
| --- | --- | --- |
| `src/frontend/src/donation.ts` | New | Pure `resolveDonationUrl` + `DONATION_URL_ENV_VAR` |
| `src/frontend/src/donation.test.ts` | New | Exact valid/invalid resolver table |
| `src/frontend/src/ui/UserPanel.tsx` | Edit | Optional `supportUrl`; conditional anchor in the stack |
| `src/frontend/src/ui/UserPanel.test.tsx` | Edit | Markup, order, absence, accessible name, focus |
| `src/frontend/src/ui/game-view.css` | Edit | `.support-link` base/hover/focus/glyph rules |
| `src/frontend/src/ui/game-view.css.test.ts` | Edit | CSS declaration guard incl. no-motion/no-position checks |
| `src/frontend/src/App.tsx` | Edit | Resolve once per mount; pass `supportUrl` |
| `src/frontend/src/App.test.tsx` | Edit | Env-driven presence, href, no session calls |
| `compose.yaml` | Edit | Dev passthrough `VITE_DONATION_URL` (default empty) |
| `src/frontend/Dockerfile` | Edit | `prod` build-stage arg/env for the URL |
| `.github/workflows/deploy.yml` | Edit | Vercel build env passthrough from the GitHub Environment |
| `README.md` | Edit | Configuration row + override example; deployment sections corrected (production 23-name/15-variable count, asset checklist and Variables list, Brevo runbook count, Deploy flow step 6) |
| `docs/architecture/deployment.md` | Edit | § Secrets and variables `production` 23-name/15-variable statements + § Deploy pipeline Vercel-build sentence: optional `VITE_DONATION_URL` unset by default, adds one variable per environment when set |
| `docs/architecture/containerization.md` | Edit | Frontend delivery bullet: dev passthrough, `prod` build arg, build-time value list, corrected "no runtime environment variable" statement |
| `docs/architecture/vercel-render-neon.md` | Edit | § Architecture 23-name statement, § Environment catalog intro 15/23 counts, § Vercel project (development) build sentence |
| `docs/product/glossary.md` | Edit | New term `support link` |
| `docs/product/vision.md` | Edit | Free/ad-free/no-advantage principle |
| `docs/features/README.md` | Proposed only | Feature row state/date; orchestrator-owned, not edited by the builder |

Unchanged on purpose: `src/frontend/vite.config.ts` (no `define` entry), `src/backend/**`,
`package.json`, `package-lock.json`, `src/frontend/nginx.conf`, `src/frontend/vercel.json`,
`render.yaml`, `compose.smoke.yaml`, `docs/architecture/frontend-rendering.md`.

## Documentation contract (T5)

The deploy docs become stale the moment T4 adds the Vercel-build env line and the `prod` build arg.
T5 writes these exact corrections (minimal diffs; only the named sentences change):

- **The qualifier sentence**, verbatim, at least once in each of `README.md`, `deployment.md` and
  `vercel-render-neon.md`: "The optional public build variable `VITE_DONATION_URL` is unset by
  default; setting it adds one variable per environment (16 variables / 24 names in that
  Environment)." The provisioned 15-variable / 23-name counts are otherwise unchanged (the variable
  is not provisioned by default).
- **`deployment.md` § Deploy pipeline** (the `VITE_CLOUD_DEPLOY` sentence): list
  `VITE_DONATION_URL` as the optional fourth build value, unset by default.
- **`vercel-render-neon.md` § Vercel project (development)**: same build-value list correction.
- **`README.md` § Deploy flow step 6**: name the optional `VITE_DONATION_URL` when set alongside
  `VITE_CLOUD_DEPLOY=true` and the API/WS URLs.
- **Count statements**: `deployment.md` § Environments and triggers and § Secrets and variables
  (`production` 23-name/15-variable statements); `vercel-render-neon.md` § Architecture "GitHub
  Environment is the source of truth" and § Environment catalog intro; `README.md` § Deployment
  production bullet, § User-side asset checklist and § Deployment Brevo runbook. Each carries the
  qualifier sentence or a direct pointer to it in the same section; no count is rewritten.
- **`containerization.md`**: line "no environment variable is added to the frontend image" becomes
  "no runtime environment variable is added; the optional public `VITE_DONATION_URL` build arg is
  accepted", and the build-time value list at the deployment-target bullet gains the optional
  variable.

The T5 verify greps pin the qualifier phrase, the variable name per edited file, and the absence of
the old build sentences (see `tasks.md`).

## Key decisions

| # | Decision | Rationale | Alternatives considered |
| --- | --- | --- | --- |
| 1 | Native `<a>` styled as a control | It is a navigation, not an action: correct semantics, keyboard/middle-click/new-tab behaviour, no event handler | `<button onClick={window.open}>` (worse semantics, popup blockers) |
| 2 | Top-right chrome stack inside `UserPanel` | The only always-visible corner not owned by gameplay data; no new absolute placement, layer or collision; optional prop keeps existing markup/tests unchanged | Intro auth menu (guests mid-session must reload); HUD footer (crowds stats/left rail); hangar corner (collides with the sheet); upgrades panel (implies pay-to-win); bottom centre (phase announcement) |
| 3 | `target="_blank"` + `rel="noopener noreferrer"` | Keeps the page and socket alive: a same-tab navigation fires `pagehide` → `leave` and ends presence; also no referrer leakage | Same tab (presence drop, guest session loss) |
| 4 | Build-time `VITE_DONATION_URL`, empty default | Configurable per environment without code; unset fails closed to no link; no runtime fetch or admin UI | Hardcoded constant (provider change = code change, no per-environment config) |
| 5 | Strict https-only, no credentials | Blocks `javascript:`/`data:` injection and mixed content; prevents credential leakage in an `href` | Accept any URL (unsafe); http allowed (mixed content) |
| 6 | Optional `supportUrl` prop on `UserPanel` | No wrapper/placement refactor of accepted CSS; existing exact-string tests stay green when the prop is omitted | New positioning wrapper (moves accepted placements); generic `children` slot (weaker contract) |
| 7 | CSS `::before` heart, no icon component | Decorative by construction, no new icon export or pinned icon count churn | New `HeartIcon` (touches `icons.tsx` + its pinned fourteen-icon test) |
| 8 | No `vite.config.ts` `define` entry | Vite already merges `VITE_`-prefixed `process.env`; a `define` literal would break `vi.stubEnv` in App tests | Mirror the API/WS `define` bridge (needs test churn, blocks stubbing) |
| 9 | Deploy workflow passthrough, value user-owned | Keeps the GitHub Environment the source of truth; unset/empty is inert; enabling later needs no code change | Defer the workflow line (deployed enablement would need a code change) |
| 10 | No embed, SDK, analytics or tracking | Provider page owns everything; no third-party code, no CSP surface, no purchase flow in the app | iframe/embedded widget (third-party code, CSP, privacy), donation totals (server state) |

## Risks & mitigations

- **Provider page changes or disappears** → the operator updates the build-time URL; the app never
  proxies or caches the destination. No app code change is required for a URL move.
- **Value baked at build time** → changing it needs a dev-server restart or a new build/deploy;
  documented in `README.md`, same model as `VITE_PERF_OVERLAY`.
- **Deploy variable unset in an environment** → the link is hidden there (expected, safe default);
  the docs call the variable optional and the workflow line evaluates empty.
- **Narrow screens** → `max-width: 100%` + `white-space: normal` inside the existing 720px-band
  8.5 rem clamped stack (base rule `min(20rem, …)`); guarded by declarations and a 375×667 manual
  check.
- **Test-credential-looking URL** → use reserved `example.test` names; the only credential-shaped
  fixture is the non-secret password-only `https://:placeholder@donate.example.test/give` (empty
  username, literal password `placeholder`), asserted rejected and never used or logged (the
  connection-string audit already excludes colocated `*.test.ts` fixtures).
- **Deploy-doc counts drift** → the optional variable is unset by default and not provisioned, so
  the docs state the 15-variable/23-name counts are unchanged until it is set and add the exact
  "adds one variable per environment (16 variables / 24 names)" qualifier; T5 greps pin the
  qualifier and the old build sentences must be gone.
- **SSR attribute-order drift** → the builder pins the exact string by running the test and adjusts
  the order if the installed React emits differently (same approach as `upgrades-buy-icon`).
- **Perception of in-game advertising** → one non-animated link in existing chrome, no promotional
  copy; Q-2/Q-6 let the user move it to the menu or remove it entirely.
- **Extensions that ignore `target` or force navigation** → presence ends and a guest loses the
  session; documented as an environmental edge, not preventable in-app.
- **Scope creep toward payment features** → AC-5/AC-11 and the three-tier boundaries forbid any
  checkout, entitlement, analytics or server coupling.

## Open questions

See `spec.md` § Open questions: Q-1 provider/URL (user decision, content-only), Q-2 placement, Q-3
label/glyph, Q-4 target semantics, Q-5 configuration source, Q-6 second surface. All except Q-1 are
default-with-notice and recorded above as decisions.

## Assumptions

See `spec.md` § Assumptions. Notably: Vite exposes prefixed `process.env` values, `UserPanel` owns the
top-right stack and is welcome-gated, `pagehide` sends `leave`, no CSP blocks top-level navigation,
English-only copy, and test URLs use reserved example domains.
