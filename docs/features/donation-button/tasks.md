# Tasks — Donation Button (voluntary, external, non-pay)

Dependency overview: T1 → T2 → T3 → T5 → T6; T4 → T5 → T6 (T4 edits container/deploy config only and runs the containerized proof serially).

Task types: T1–T3 are frontend behavior changes (unit + integration tests plus coverage). T4 is
container/deploy configuration (build, smoke, workflow proof; no application code). T5 is a
documentation pass (README including the deployment sections, the deploy architecture docs, the
containerization reference and the product docs). T6 is the final gate: full repository suite,
containerized smoke, workflow parses, scope audit and the manual proof.

## T1 — Donation URL resolver `[seq]`
depends_on: —
files_owned: src/frontend/src/donation.ts, src/frontend/src/donation.test.ts
verify: `npm run lint`, `npm run typecheck`, `npm test --workspace @cubeclicker/frontend`, `npm run coverage --workspace @cubeclicker/frontend`
acceptance: AC-3
status: [x]

Notes: Create the pure module with `DONATION_URL_ENV_VAR = 'VITE_DONATION_URL'` and
`resolveDonationUrl(env = import.meta.env)`: non-string → `null`; trim; empty → `null`; `new URL`
failure → `null`; protocol must be `https:`; hostname non-empty; no username/password; return
`parsed.href`. Tests pin `DONATION_URL_ENV_VAR` to the exact string and assert `toBe` for: missing key,
non-string (`42`), `''`, `'   '`, `https://donate.example.test/give?monthly=1` (unchanged),
`'  https://donate.example.test/give  '` (trimmed), `https://donate.example.test` (trailing `/`),
`http://donate.example.test/give`, `javascript:alert(1)`, `data:text/html,hi`,
`//donate.example.test/give`, `donate.example.test/give`, `https://`,
`https://support@donate.example.test/give` (username-only) and
`https://:placeholder@donate.example.test/give` (non-sensitive placeholder password with an empty
username, isolating the password branch) — all invalid ones `null`. The password fixture is the
literal word `placeholder` on the reserved `example.test` domain (not a secret; the deployment
connection-string audit excludes colocated `*.test.ts` fixtures). No other file touched.

## T2 — Render the conditional support link in the top-right chrome `[seq]`
depends_on: T1
files_owned: src/frontend/src/ui/UserPanel.tsx, src/frontend/src/ui/UserPanel.test.tsx, src/frontend/src/ui/game-view.css, src/frontend/src/ui/game-view.css.test.ts
verify: `npm run lint`, `npm run typecheck`, `npm test --workspace @cubeclicker/frontend`, `npm run coverage --workspace @cubeclicker/frontend`
acceptance: AC-1, AC-2, AC-4, AC-6, AC-7, AC-8
status: [x]

Notes: Add `supportUrl?: string | null` (default `null`) to `UserPanel`; when truthy render, after the
spectate `Return to my cube` button and before the `open` crew section, exactly:
`<a class="support-link" href={supportUrl} target="_blank" rel="noopener noreferrer" aria-label="Support CubeClicker (opens in a new tab)">Support CubeClicker</a>`.
Keep every other prop/markup byte-identical when the prop is omitted (the existing exact-string tests
must stay green). Add `.support-link` base, `::before { content: '♥'; color: var(--gf-amber); }`,
`:hover` and `:focus-visible` rules in `game-view.css` with the declarations pinned in plan §
Interfaces (44 px target, `box-sizing: border-box`, `max-width: 100%`, `white-space: normal`,
`text-decoration: none`, focus outline `2px solid var(--gf-focus)` / `offset 2px`) and **no**
`position`, `inset`, `z-index`, `transition`, `animation` or `transform`. No rule in the
`max-width: 720px` block hides it. Tests: exact SSR string with and without the prop; index order
(users-badge < optional return < support-link < users-list); `getByRole('link', { name: 'Support
CubeClicker (opens in a new tab)' })`; `link.focus()` sets `document.activeElement`; CSS guard via
`findRule`/`declarations` for the declarations and the absence list.

## T3 — Wire the resolver through the shell `[seq]`
depends_on: T2
files_owned: src/frontend/src/App.tsx, src/frontend/src/App.test.tsx
verify: `npm run lint`, `npm run typecheck`, `npm test --workspace @cubeclicker/frontend`, `npm run coverage --workspace @cubeclicker/frontend`
acceptance: AC-1, AC-5, AC-11
status: [x]

Notes: Import `resolveDonationUrl` and resolve once per mount with a lazy `useState` initializer
(build-time constant; App re-renders per frame), passing `supportUrl` to `<UserPanel>`. App tests
(jsdom + SSR): `vi.stubEnv('VITE_DONATION_URL', 'https://donate.example.test/give')` → exactly one
`.support-link` whose `href` equals the resolver's returned URL exactly (assert the path URL
`https://donate.example.test/give`, which `new URL().href` does not normalize; the bare-host
trailing-`/` case is pinned in T1), plus `target="_blank"`, `rel="noopener noreferrer"`; unset → zero;
`''` → zero; `http://donate.example.test/give` → zero; SSR html contains the exact anchor once and
`href` has no appended query; session fake methods (`join`, `retryConnection`, `purchaseUpgrade`,
`openLootbox`, `spectateMember`) are not called by rendering; existing golden shell strings unchanged
when the variable is unset. `afterEach` already calls `vi.unstubAllEnvs()` — rely on it.

## T4 — Local/container/deploy configuration `[seq]`
depends_on: —
files_owned: compose.yaml, src/frontend/Dockerfile, .github/workflows/deploy.yml
verify: `npm run lint`, `npm run typecheck`, `podman compose config`, `podman run --rm -v "$PWD:/repo:z" -w /repo docker.io/rhysd/actionlint:1.7.12 .github/workflows/*.yml`, `npm run build`, `npm run smoke`, `npm run coverage --workspace @cubeclicker/frontend`
acceptance: AC-9, AC-11
status: [x]

Notes: Add `VITE_DONATION_URL: "${VITE_DONATION_URL:-}"` to the `frontend` service `environment` in
`compose.yaml`; in `src/frontend/Dockerfile`'s `build` stage add `ARG VITE_DONATION_URL=""` and
`ENV VITE_DONATION_URL=${VITE_DONATION_URL}` immediately before `RUN npm run build -w
@cubeclicker/frontend`; in `deploy.yml` add `VITE_DONATION_URL: ${{ vars.VITE_DONATION_URL }}` to the
`Build Vercel frontend` step env (one line, no other workflow change). The line reads a GitHub
Environment variable outside the eleven-name Brevo guard: the guard and nine-name sync output are
unchanged. No new service, image, port, volume, healthcheck or route; `compose.smoke.yaml`,
`vercel.json` and `render.yaml` stay untouched. The deploy docs that this build-env change makes
stale are updated by T5 (which depends on this task).
Extra proof: `podman build --format docker --build-arg VITE_DONATION_URL=https://example.com/ --target
prod -t cubeclicker-frontend:donation-proof -f src/frontend/Dockerfile .` then
`podman run --rm cubeclicker-frontend:donation-proof sh -c "grep -rl 'example.com' /usr/share/nginx/html/assets/*.js"`
prints at least one asset path. Record `podman compose config` output for the variable and the
actionlint exit.

## T5 — Documentation pass `[seq]`
depends_on: T3, T4
files_owned: README.md, docs/architecture/containerization.md, docs/architecture/deployment.md, docs/architecture/vercel-render-neon.md, docs/product/glossary.md, docs/product/vision.md
verify: `npm test --workspace @cubeclicker/frontend`, `grep -n "VITE_DONATION_URL" README.md docs/architecture/containerization.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md`, `grep -nF 'unset by default; setting it adds one variable per environment' README.md`, `grep -nF 'unset by default; setting it adds one variable per environment' docs/architecture/deployment.md`, `grep -nF 'unset by default; setting it adds one variable per environment' docs/architecture/vercel-render-neon.md`, `! grep -qE 'VITE_CLOUD_DEPLOY=true. and the environment' README.md`, `! grep -qE 'VITE_API_URL. and the optional .VITE_WS_URL' docs/architecture/deployment.md`, `! grep -qE 'VITE_CLOUD_DEPLOY=true., .VITE_API_URL. and .VITE_WS_URL.' docs/architecture/vercel-render-neon.md`, `grep -n "no runtime environment variable" docs/architecture/containerization.md`, `grep -n "### support link" docs/product/glossary.md`, `grep -n "Free and ad-free" docs/product/vision.md`, `git diff --name-only`
acceptance: AC-10
status: [x]

Notes: README § Configuration gains the row
`| VITE_DONATION_URL | _(empty)_ | optional external donations page; only an absolute https:// URL renders the in-game Support CubeClicker link (frontend build-time variable) |`
and § Operations' override block gains `VITE_DONATION_URL=https://example.com/donate podman compose up`
with one sentence that it is build-time (restart the dev server), the link is hidden unless the
value is an absolute `https://` URL, and the game stays ad-free/paid-feature-free either way.
README deployment sections: § User-side asset checklist gains the qualifier sentence (exact wording
above) plus an optional Variables bullet `VITE_DONATION_URL` (unset by default; adds one variable per
environment when set); § Deployment's `production` bullet and the § Deployment Brevo runbook count
sentence each gain the short parenthetical "(the optional `VITE_DONATION_URL` is unset by default and
adds one variable per environment when set)"; § Deploy flow step 6 becomes
"...with `VITE_CLOUD_DEPLOY=true`, the environment's API/WS URLs and the optional
`VITE_DONATION_URL` when set, adds `--meta githubCommitSha`...".
`docs/architecture/deployment.md`: append the same qualifier sentence to the `production`
23-name/15-variable statements in § Environments and triggers and § Secrets and variables; in
§ Deploy pipeline change the Vercel sentence to "The Vercel build receives `VITE_CLOUD_DEPLOY=true`,
`VITE_API_URL`, the optional `VITE_WS_URL` and the optional `VITE_DONATION_URL`." (the remainder of
the sentence is unchanged).
`docs/architecture/vercel-render-neon.md`: append the qualifier sentence in § Architecture's
"GitHub Environment is the source of truth" paragraph and in the § Environment catalog intro (after
the `build_sha` sentence); change the § Vercel project (development) build sentence to "The build
receives `VITE_CLOUD_DEPLOY=true`, `VITE_API_URL`, `VITE_WS_URL` and the optional
`VITE_DONATION_URL`."; the other count restatements in the same doc (production Environment intro,
runbook prerequisites, setup step, local-vs-cloud row) stay as provisioned-catalog facts and must
not contradict the qualifier. `docs/architecture/containerization.md`: add a § Frontend static
delivery bullet (dev passthrough, prod build arg, empty = no link, no new
service/port/volume/healthcheck/route, `GET /ws` unchanged), add `VITE_DONATION_URL` to the
build-time value list at the deployment-target bullet, and correct "no environment variable is added
to the frontend image" to "no runtime environment variable is added; the optional public
`VITE_DONATION_URL` build arg is accepted (empty by default, baked into the static bundle)".
Add the `support link` glossary term (alphabetical: after `spectating`, before `upgrade`) with the
no-payment/no-advantage definition and an `example.test`-style example. Add one Principles bullet to
`vision.md`: `**Free and ad-free:** no ads and no paid gameplay advantage; donations are voluntary
and never gate play, grant advantage or introduce a purchase flow.` Do **not** edit
`docs/features/README.md`; put the proposed row diff (state/date) in the build log for the
orchestrator. Record the F6 acceptance-report line: "link hidden until the user sets
`VITE_DONATION_URL` in the target environment; the provider remains user-owned."

## T6 — Verify & integrate `[seq]`
depends_on: T1, T2, T3, T4, T5
files_owned: —
verify: `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`, `npm run smoke`, `podman run --rm -v "$PWD:/repo:z" -w /repo docker.io/rhysd/actionlint:1.7.12 .github/workflows/*.yml`, `node -e "JSON.parse(require('node:fs').readFileSync('src/frontend/vercel.json','utf8'));console.log('vercel.json: valid JSON')"`, `node -e "const yaml=require('js-yaml');yaml.load(require('node:fs').readFileSync('render.yaml','utf8'));console.log('render.yaml: valid YAML')"`, `git diff --name-only`
acceptance: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12
status: [x]

Notes: Run the full gate and record raw output. Confirm AC-11 with `git diff --name-only`: no
`src/backend/**`, `package.json`, `package-lock.json`, `src/frontend/vite.config.ts`,
`src/frontend/nginx.conf`, `src/frontend/vercel.json`, `render.yaml`, `compose.smoke.yaml`,
`docs/architecture/frontend-rendering.md` or `docs/features/README.md` changes. Manual containerized
pass: `VITE_DONATION_URL=https://example.com/ podman compose up`, join as a guest, confirm one
`Support CubeClicker` link under `Users on Server`, tab to it (visible focus ring), activate it
(opens a new tab; the game tab's socket stays connected and presence is kept), and check 375×667 and
1280×720 for wrapping/overlap; repeat `podman compose up` without the variable and confirm no link.
Then `npm run smoke` (default empty) stays green. Record the proposed `docs/features/README.md` row
diff and the F6 acceptance-report line: "link hidden until the user sets `VITE_DONATION_URL` in the
target environment; the provider remains user-owned."
