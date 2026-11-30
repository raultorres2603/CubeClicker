# Build log — T5 — Documentation pass

Task: T5 (2026-11-30)
Files changed: `README.md`, `docs/architecture/containerization.md`, `docs/architecture/deployment.md`, `docs/architecture/vercel-render-neon.md`, `docs/product/glossary.md`, `docs/product/vision.md`, `docs/features/donation-button/build-log-T5.md`

What changed & why:

- `README.md`: § Configuration row and § Operations override example with the build-time/restart note; § Deployment `production` bullet, § Deploy flow step 6, § User-side asset checklist (qualifier sentence + optional Variables bullet) and the § Deployment Brevo runbook count sentence corrected for the optional build variable.
- `docs/architecture/deployment.md`: the § Environments and triggers and § Secrets and variables `production` 23-name/15-variable statements carry the exact optional-variable qualifier; § Deploy pipeline's Vercel-build sentence lists `VITE_DONATION_URL` as the optional fourth build value.
- `docs/architecture/vercel-render-neon.md`: the § Architecture "GitHub Environment is the source of truth" paragraph and the § Environment catalog intro (after the `build_sha` sentence) carry the qualifier; the § Vercel project (development) build sentence lists the optional `VITE_DONATION_URL`. The other count restatements stay provisioned-catalog facts and do not contradict the qualifier.
- `docs/architecture/containerization.md`: new § Frontend static delivery bullet (dev passthrough, `prod` build arg, empty = no link, no new service/port/volume/healthcheck/route, `GET /ws` unchanged), `VITE_DONATION_URL` added to the build-time value list, and "no environment variable is added" corrected to "no runtime environment variable ... the optional public `VITE_DONATION_URL` build arg is accepted".
- `docs/product/glossary.md` gains the `support link` term (after `spectating`, before `upgrade`); `docs/product/vision.md` gains the `Free and ad-free` principle bullet.

Decisions:

- Provider-agnostic wording only: the examples use `example.com` / `example.test`; no Ko-fi or real donations URL is documented (the provider remains user-owned).
- The qualifier sentence is exactly AC-10's wording — "The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment)." — and appears at least once in each of `README.md`, `deployment.md` and `vercel-render-neon.md`. No provisioned count (15 variables / 23 names) is rewritten; the optional variable is described as unset by default.
- N2 verification added: `grep -nF '16 variables / 24 names'` over the three files, plus the full-sentence `grep -nF`, in addition to the existing middle-clause greps.
- Test tier note (documented exception): T5 is a documentation pass with no application module, behavior branch or integration boundary. It adds no unit or integration test; the frontend suite is run as the pinned regression pre-gate (`npm test --workspace @cubeclicker/frontend`), the full coverage gate (`npm run coverage`) stays green in both workspaces, and the documentation evidence is the pinned greps plus `git diff --name-only`.
- `docs/features/README.md` is orchestrator-owned and was not edited; the proposed row diff is recorded below.

## Evidence

### `npm test --workspace @cubeclicker/frontend` (exit 0)

```
> test
> vitest run

 ✓ src/ui/AuthForms.test.tsx (60 tests) 1971ms
 ...
 Test Files  84 passed (84)
      Tests  2899 passed (2899)
   Start at  14:17:57
   Duration  4.49s (transform 9.65s, setup 0ms, collect 26.59s, tests 18.94s, environment 12.39s, prepare 8.35s)

exit=0
```

The jsdom canvas `getContext()` stderr lines are pre-existing and non-fatal; all 84 files / 2899 tests pass.

### `npm run coverage` — full gate across both workspaces (exit 0)

```
 Test Files  52 passed (52)
      Tests  2093 passed (2093)
 % Coverage report from v8
All files          |   97.09 |    92.24 |   99.65 |   97.09 |
 Test Files  84 passed (84)
      Tests  2899 passed (2899)
 % Coverage report from v8
All files          |   97.22 |    96.79 |   98.6 |   97.22 |
exit=0
```

(statements / branches / functions / lines; backend then frontend.) Thresholds ≥ 80 stay green in both workspaces; T5 changes no code, no test, no coverage configuration or exclusion.

### Positive greps — `VITE_DONATION_URL` in the four edited deploy docs (exit 0)

```
$ grep -n "VITE_DONATION_URL" README.md docs/architecture/containerization.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md
README.md:95:| `VITE_DONATION_URL` | _(empty)_ | optional external donations page; only an absolute https:// URL renders the in-game Support CubeClicker link (frontend build-time variable) |
README.md:244:VITE_DONATION_URL=https://example.com/donate podman compose up
README.md:249:`VITE_DONATION_URL` sets the optional external donations page behind the in-game `Support CubeClicker` link. It is a build-time Vite variable: a running dev server must be restarted to pick it up, and the link is hidden unless the value is an absolute `https://` URL; the game stays ad-free and free of paid gameplay features either way.
README.md:300:- `production` is **provisioned** behind the `production` Environment's protection and is reachable only through a manual `workflow_dispatch` with `environment: production`. ... The GitHub `production` Environment holds 23 names (15 variables, 8 secrets): the eleven-name guarded deploy catalog, the nine workflow-read names and the three inert parity names (the optional `VITE_DONATION_URL` is unset by default and adds one variable per environment when set). ... No production resource points at a development host.
README.md:340:6. Vercel builds from `src/frontend` on the same selected checkout with `VITE_CLOUD_DEPLOY=true`, the environment's API/WS URLs and the optional `VITE_DONATION_URL` when set, adds `--meta githubCommitSha`, and deploys the prebuilt output to the production target (`--prod` updates the environment's stable host; no separate alias step).
README.md:351:- Optional: `VITE_DONATION_URL` (unset by default; adds one variable per environment when set).
README.md:353:The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
README.md:379:The table records names and the non-secret production literals only; secret values live in the `production` Environment and are never recorded here. Both environments are provisioned: the live `production` Environment holds all eleven guarded names plus the workflow-read and parity names (23 names: 15 variables, 8 secrets), and the live `development` Environment holds the same 15 variables / 8 secrets (the optional `VITE_DONATION_URL` is unset by default and adds one variable per environment when set). For development, the strict SMTP port guard requires `SMTP_PORT=2525` with `SMTP_SECURE=false`; production carries the same safe `2525`/`false` pair without the guard, and extending the guard to production remains open (Q-2).
docs/architecture/containerization.md:42:- **Resolved by the deployment target (this feature).** ... Production runtime-config injection for the frontend → build-time Vercel build values (`VITE_CLOUD_DEPLOY=true`, `VITE_API_URL`, optional `VITE_WS_URL`, optional `VITE_DONATION_URL`) while the nginx image keeps the local/smoke contract (`docs/architecture/vercel-render-neon.md`). The local-dev path and image neutrality are unchanged.
docs/architecture/containerization.md:63:- **Optional donations URL (`VITE_DONATION_URL`).** `compose.yaml` passes `VITE_DONATION_URL` (default empty) to the existing `frontend` dev service, and `src/frontend/Dockerfile`'s `build` stage accepts `ARG VITE_DONATION_URL=""` and exports it before `npm run build`, so the provider-neutral `prod` image can bake an operator-supplied absolute `https://` donations page into the static bundle. Empty, unset or invalid values render no link (the resolver fails closed). No new service, image, port, volume, healthcheck or route is added, and `GET /ws` on port 8080 is unchanged.
docs/architecture/containerization.md:64:- **Unchanged health, WebSocket, and environment conventions.** The prod image keeps its `GET /` `HEALTHCHECK`; no runtime environment variable is added to the frontend image — the optional public `VITE_DONATION_URL` build arg is accepted (empty by default, baked into the static bundle); the backend WebSocket endpoint (`GET /ws`) and every convention above are unchanged.
docs/architecture/deployment.md:38:- The effective environment is `github.event.inputs.environment || 'development'`, ... The `production` Environment holds 23 names (15 variables, 8 secrets): the eleven-name guarded deploy catalog (7 variables, 4 secrets), the nine workflow-read names and the three inert parity names. The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment). ... A development dispatch requires an empty `build_sha`.
docs/architecture/deployment.md:48:- **Production (provisioned):** 23 names (15 variables, 8 secrets) — ... The live production dispatch validated all eleven names and synced nine (`eleven validated, nine synced`). The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
docs/architecture/deployment.md:62:- The Vercel build receives `VITE_CLOUD_DEPLOY=true`, `VITE_API_URL`, the optional `VITE_WS_URL` and the optional `VITE_DONATION_URL`. Cloud mode fails the build when the API URL is missing/relative or the resolved WS URL is not `wss://`.
docs/architecture/vercel-render-neon.md:38:- **GitHub Environment is the source of truth.** ... The production Environment holds the full 23 names (15 variables, 8 secrets) and the same guarded catalog as development. The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment). ... without blocking `/healthz`.
docs/architecture/vercel-render-neon.md:48:All GitHub values are per Environment; ... The `build_sha` input is a workflow input and adds no name to either Environment: the catalog stays 15 variables / 8 secrets in both environments. The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
docs/architecture/vercel-render-neon.md:159:- The build receives `VITE_CLOUD_DEPLOY=true`, `VITE_API_URL`, `VITE_WS_URL` and the optional `VITE_DONATION_URL`. Cloud mode fails the build when the API URL is missing/relative or the resolved WS URL is not `wss://`.
exit=0
```

(The very long paragraphs are excerpted here with `...` at unchanged clause boundaries; the matched sentences are reproduced verbatim. Exact line numbers were printed by the pinned command, exit 0.)

### Middle-clause greps (exit 0)

```
$ grep -nF 'unset by default; setting it adds one variable per environment' README.md
353:The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
exit=0

$ grep -nF 'unset by default; setting it adds one variable per environment' docs/architecture/deployment.md
38: ... The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment). ...
48: ... The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
exit=0

$ grep -nF 'unset by default; setting it adds one variable per environment' docs/architecture/vercel-render-neon.md
38: ... The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment). ...
48: ... The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
exit=0
```

### N2 — exact `16 variables / 24 names` count greps (exit 0)

```
$ grep -nF '16 variables / 24 names' README.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md
README.md:353:The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
docs/architecture/deployment.md:38: ... (16 variables / 24 names in that Environment). ...
docs/architecture/deployment.md:48: ... (16 variables / 24 names in that Environment).
docs/architecture/vercel-render-neon.md:38: ... (16 variables / 24 names in that Environment). ...
docs/architecture/vercel-render-neon.md:48: ... (16 variables / 24 names in that Environment).
exit=0

$ grep -nF 'The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).' README.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md
README.md:353:The optional public build variable `VITE_DONATION_URL` is unset by default; setting it adds one variable per environment (16 variables / 24 names in that Environment).
docs/architecture/deployment.md:38:<same full line as the line-38 match in the middle-clause block above>
docs/architecture/deployment.md:48:<same full line as the line-48 match in the middle-clause block above>
docs/architecture/vercel-render-neon.md:38:<same full line as the line-38 match in the middle-clause block above>
docs/architecture/vercel-render-neon.md:48:<same full line as the line-48 match in the middle-clause block above>
exit=0
```

The full-sentence grep matched every line the middle-clause grep matched (same line numbers, exit 0); the deployment/vercel-render-neon matched lines are byte-identical to the ones printed in the block above, so they are referenced rather than re-printed.

Every one of the three files contains the full qualifier sentence (README once, the two architecture docs twice each); no file matches only the middle clause.

### Negative greps — stale sentences are gone (exit 0)

```
$ ! grep -qE 'VITE_CLOUD_DEPLOY=true. and the environment' README.md
exit=0

$ ! grep -qE 'VITE_API_URL. and the optional .VITE_WS_URL' docs/architecture/deployment.md
exit=0

$ ! grep -qE 'VITE_CLOUD_DEPLOY=true., .VITE_API_URL. and .VITE_WS_URL.' docs/architecture/vercel-render-neon.md
exit=0
```

Sanity check — the same three patterns match the pre-edit blobs, so the negative greps are meaningful:

```
$ git show HEAD:README.md | grep -nE 'VITE_CLOUD_DEPLOY=true. and the environment'
336:6. Vercel builds from `src/frontend` on the same selected checkout with `VITE_CLOUD_DEPLOY=true` and the environment's API/WS URLs, ...
$ git show HEAD:docs/architecture/deployment.md | grep -nE 'VITE_API_URL. and the optional .VITE_WS_URL'
62:- The Vercel build receives `VITE_CLOUD_DEPLOY=true`, `VITE_API_URL` and the optional `VITE_WS_URL`. ...
$ git show HEAD:docs/architecture/vercel-render-neon.md | grep -nE 'VITE_CLOUD_DEPLOY=true., .VITE_API_URL. and .VITE_WS_URL.'
159:- The build receives `VITE_CLOUD_DEPLOY=true`, `VITE_API_URL` and `VITE_WS_URL`. ...
```

### Containerization, glossary and vision greps (exit 0)

```
$ grep -n "no runtime environment variable" docs/architecture/containerization.md
64:- **Unchanged health, WebSocket, and environment conventions.** The prod image keeps its `GET /` `HEALTHCHECK`; no runtime environment variable is added to the frontend image — the optional public `VITE_DONATION_URL` build arg is accepted (empty by default, baked into the static bundle); the backend WebSocket endpoint (`GET /ws`) and every convention above are unchanged.
exit=0

$ grep -n "### support link" docs/product/glossary.md
178:### support link
exit=0

$ grep -n "Free and ad-free" docs/product/vision.md
18:- **Free and ad-free:** no ads and no paid gameplay advantage; donations are voluntary and never gate play, grant advantage or introduce a purchase flow.
exit=0
```

### `git diff --check` on the six files (exit 0)

```
$ git diff --check -- README.md docs/architecture/containerization.md docs/architecture/deployment.md docs/architecture/vercel-render-neon.md docs/product/glossary.md docs/product/vision.md
exit=0
```

No whitespace errors.

### `git diff --name-only` and status audit

```
$ git diff --name-only
README.md
docs/architecture/containerization.md
docs/architecture/deployment.md
docs/architecture/vercel-render-neon.md
docs/features/README.md
docs/product/glossary.md
docs/product/vision.md
```

```
$ git status --porcelain
 M README.md
 M docs/architecture/containerization.md
 M docs/architecture/deployment.md
 M docs/architecture/vercel-render-neon.md
 M docs/features/README.md
 M docs/product/glossary.md
 M docs/product/vision.md
?? docs/features/donation-button/plan.md
?? docs/features/donation-button/reviews/
?? docs/features/donation-button/spec.md
?? docs/features/donation-button/status.md
?? docs/features/donation-button/tasks.md
```

- The six owned docs are exactly T5's `files_owned`; this build log is added in the same task commit.
- `docs/features/README.md` is a pre-existing orchestrator-owned modification (present before T5; not touched here and not committed by T5). It stays uncommitted.
- `plan.md`, `spec.md`, `tasks.md`, `status.md` and `reviews/` are untracked orchestrator/planner artifacts, not T5 deliverables; they stay uncommitted.
- No source, config, workflow, dependency, `.env*` or feature-index change was made by T5.

Post-commit scope check (the task commit is isolated from the orchestrator's pre-existing index edit):

```
$ git show --name-only --format='%s' HEAD
docs: document optional donation link configuration

README.md
docs/architecture/containerization.md
docs/architecture/deployment.md
docs/architecture/vercel-render-neon.md
docs/features/donation-button/build-log-T5.md
docs/product/glossary.md
docs/product/vision.md

$ git diff --name-only
docs/features/README.md
```

The single remaining working-tree modification is the orchestrator-owned `docs/features/README.md` edit that predates T5; the T5 commit contains exactly the six owned docs plus this build log.

## Proposed `docs/features/README.md` row diff (orchestrator-applied)

T5 completes the documentation pass; T6 (verify & integrate) still follows, so the row state stays `building` at this point:

```diff
-| donation-button | Donation Button (optional external contributions; no ads, no pay features) | planning | 2026-11-30 |
+| donation-button | Donation Button (optional external contributions; no ads, no pay features) | building | 2026-11-30 |
```

On acceptance the orchestrator updates the same row to `accepted` with the acceptance date (the row's title column is unchanged). No other feature row is touched.

## F6 acceptance-report line

"link hidden until the user sets `VITE_DONATION_URL` in the target environment; the provider remains user-owned."

## Acceptance audit

- **AC-10 — Documentation: met.** (a) README § Configuration has the `VITE_DONATION_URL` row (default `_(empty)_`, build-time, absolute `https://` required) and § Operations has the `VITE_DONATION_URL=https://example.com/donate podman compose up` override with the build-time/restart, hidden-unless-valid and ad-free/paid-feature-free note (grep lines 95, 244, 249). (b) README deployment sections are corrected: `production` bullet (line 300), Deploy flow step 6 (line 340), User-side asset checklist qualifier sentence and optional Variables bullet (lines 351, 353), Brevo runbook count sentence (line 379). (c) `deployment.md` § Environments and triggers and § Secrets and variables carry the qualifier (lines 38, 48) and § Deploy pipeline's Vercel sentence lists the optional variable (line 62). (d) `vercel-render-neon.md` § Architecture (line 38) and § Environment catalog intro after the `build_sha` sentence (line 48) carry the qualifier, and § Vercel project (development) lists the optional variable (line 159); the remaining count restatements stay provisioned-catalog facts, consistent with the qualifier. (e) `containerization.md` records the dev passthrough and `prod` build arg, adds the optional build-time value, and states "no runtime environment variable is added; the optional public `VITE_DONATION_URL` build arg is accepted" (lines 42, 63, 64); `GET /ws` and the health contract are unchanged. (f) `glossary.md` defines `support link` (line 178) and `vision.md` states the free/ad-free/no-advantage invariant (line 18). (g) The `docs/features/README.md` row diff is proposed above, not applied. All T5 greps (positive, count, negative) and `git diff --name-only` are recorded above. The exact qualifier sentence appears at least once in each of `README.md`, `deployment.md` and `vercel-render-neon.md`.

## Deviations from spec

None. No provisioned count was rewritten; the optional variable is documented as unset by default, and all example URLs use reserved `example.com` / `example.test` names.
