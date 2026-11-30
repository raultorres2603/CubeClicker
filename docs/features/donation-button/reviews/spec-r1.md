---
verdict: changes_requested
blocking: 1
iteration: 1
---

# Spec Review — r1

## Summary

❌ Changes requested — the package is faithful to the request, keeps the game ad-free and pay-free, fails closed on an unset URL, avoids backend/real-time scope, and pins sound unit/integration/container evidence. One MAJOR remains: the documentation pass omits the deploy/README docs and exact statements that the `deploy.yml`/Dockerfile changes make stale. Two MINOR acceptance/test wording gaps should be fixed in the same revision.

## Findings

| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | MAJOR | `spec.md` § Acceptance criteria AC-10 (lines 91–98), § Documentation impact (lines 214–221); `plan.md` § File inventory (lines 115–120); `tasks.md` T5 (lines 84–105); `docs/architecture/deployment.md:47–49,62`; `docs/architecture/vercel-render-neon.md:33,38,48,159`; `README.md:336,343–348` | The docs pass omits `docs/architecture/deployment.md` and the README deployment sections, and the `vercel-render-neon.md` instruction ("optional environment name") does not name that doc's build-env sentence or its fixed 15-variable/23-name catalog counts. After T4 adds `VITE_DONATION_URL` to the Vercel build step and the `prod` build arg, `deployment.md:62` and `vercel-render-neon.md:159` ("The Vercel build receives `VITE_CLOUD_DEPLOY=true`, `VITE_API_URL` and the optional `VITE_WS_URL`") are incomplete, `README.md:336` ("...with `VITE_CLOUD_DEPLOY=true` and the environment's API/WS URLs") is stale, and enabling the optional name changes the documented environment-variable counts. T5's `files_owned` excludes `deployment.md`, so the builder following the plan will leave these docs wrong. | Add `docs/architecture/deployment.md` and the README deployment bullets to AC-10/T5 `files_owned` and the verification greps; explicitly update `deployment.md:62` and `vercel-render-neon.md:159` and the 15/23-name statements to say the optional `VITE_DONATION_URL` is unset by default and adds one variable per environment when set. | open |
| F2 | MINOR | `spec.md` § Acceptance criteria AC-5 (lines 61–66) vs AC-3 (lines 50–55); `plan.md` § Interfaces / contracts (lines 64–66) | AC-5 says the `href` equals "the configured URL exactly", but AC-3 defines it as `new URL(value.trim()).href`, which normalizes a bare host to a trailing `/` (and may percent-encode). A builder or test asserting raw configured-string equality would reject a valid input, so the acceptance wording contradicts the pinned resolver contract. | Reword AC-5 to "equals the resolver's returned URL exactly" (or pin the normalization explicitly) and keep the T3 test URL normalization-safe. | open |
| F3 | MINOR | `spec.md` § Acceptance criteria AC-3 (lines 50–55), § Assumptions (lines 262–267); `tasks.md` T1 (lines 17–26) | The resolver contract rejects a URL with a password, but the pinned invalid table and T1 exhaustive list only include a username case (`https://support@donate.example.test/give`). An implementation that checks only `username` would pass every pinned test while accepting `https://:secret@host`; the "no password-shaped values" assumption is overbroad for a reserved example test domain and leaves the security property only partially evidenced. | Add one non-sensitive password-carrying case (e.g. `https://user:placeholder@donate.example.test/give`) to the T1/AC-3 table, or explicitly justify and cover the password branch another way; keep the test value non-secret. | open |
| F4 | INFO | `spec.md` § Acceptance criteria AC-7 (lines 75–79); `src/frontend/src/ui/game-view.css:1722–1724`; `src/frontend/src/ui/app.css:170–179` | "the accepted `.user-panel` `max-width: 8.5rem`" is the `@media (max-width: 720px)` override; the base `.user-panel` max-width is `min(20rem, ...)`. The surrounding sentence says "At `max-width: 720px`", so it is not misleading, but the phrase reads as a global value. | Clarify "the 720px-band `.user-panel` `max-width: 8.5rem`". | open (informational) |
| F5 | INFO | `spec.md` § Acceptance criteria AC-2 (lines 45–49); `tasks.md` T2 (lines 35–47), T3 (lines 56–63); `src/frontend/src/App.test.tsx:20–23` | The "no nested interactive content" clause is already enforced by the exact SSR-string assertion, and T3's "`afterEach` already calls `vi.unstubAllEnvs()` — rely on it" note is accurate. Neither is material; the planner's flagged minor is not a defect. | None required; keep the clause as a redundant semantic guard. | open (informational) |
| F6 | INFO | `spec.md` § Open questions Q-1 (lines 225–228); `docs/features/donation-button/status.md` § Blockers | The default hidden behavior is safe and fail-closed: absent/empty/invalid values render nothing, and no gameplay path changes. The trade-off is that the feature is invisible in every environment until the user sets `VITE_DONATION_URL` and, for deployments, the GitHub Environment variable; the spec/README document this, but the final acceptance report should say it explicitly. | Add one line to the final build/acceptance report: "link hidden until the user sets `VITE_DONATION_URL` in the target environment; the provider remains user-owned." | open (informational) |
| F7 | INFO | `spec.md` § Testing strategy (line 98); `src/frontend/src/docs/links.test.ts:8–15,33–36` | The "frontend documentation-link test" only resolves relative links in `docs/architecture/documentation.md`; it does not verify the new README, glossary or vision content. The T5 greps are the actual documentation evidence. | Reword the evidence description to name the T5 greps as the doc check, or drop the implication that the link test covers the new docs. | open (informational) |
| F8 | INFO | `tasks.md` T6 (lines 114–116) | The `git diff --name-only` audit names the key forbidden files but omits `compose.smoke.yaml` (which AC-11/the plan says stays untouched) and the docs that must remain unchanged; a changed `compose.smoke.yaml` would not be called out by the note. | Add `compose.smoke.yaml` to the audit note; the full diff remains the primary evidence. | open (informational) |

## Checklist results

| Area | Result | Notes |
| --- | --- | --- |
| Completeness | ✅ | The request is fully covered: one voluntary external link, no payment processing, no ads, no paid gameplay advantage, provider selection left user-owned. Non-goals and the three-tier boundaries are explicit; no scope invented beyond a static link, build-time config and docs. |
| Testability | ❌ | AC-5's "configured URL exactly" conflicts with AC-3's normalization (F2); AC-3's password branch is untested (F3); AC-10's documentation evidence omits affected docs (F1). Otherwise every AC is binary with concrete evidence. |
| Boundaries | ✅ | Three tiers present; non-goals cover payments, history, analytics, gameplay effects, accounts and backend/protocol scope. `docs/features/README.md` stays orchestrator-owned. |
| Dependency graph | ✅ | T1 → T2 → T3 → T5 → T6 and T4 → T5 → T6; acyclic; every AC is mapped to at least one task; tasks are sized to one builder session. |
| Parallel safety | ✅ | No `[P]` tasks; the serial T4 container/config work has disjoint `files_owned` from T1–T3, and T5/T6 run after their inputs. No shared-file contact. |
| Security | ✅ | Strict `https:`-only, host-present, no-credential resolver; fail-closed on missing/empty/invalid; `noopener noreferrer`; no secrets, payment code, iframe or tracking; no backend changes. F3 is a test-evidence gap, not a design gap. |
| Testing | ✅ | Unit resolver table, jsdom/SSR component tests, CSS declaration guards, App integration, manual containerized pass, `npm run smoke`, coverage ≥ 80% per workspace with no exclusions, and concrete assertions. F3 is the one branch-evidence gap. |
| Consistency | ❌ | AC-5 vs AC-3 wording (F2); the documentation impact list vs the actual `deploy.yml`/Dockerfile change (F1). The rest is consistent with the vision, architecture and containerization docs. |
| Real-time | ✅ | Not applicable: static client-local markup, no protocol/server state; the new-tab default is grounded in the documented non-bfcache `pagehide` → `leave` behavior. |
| Containers | ✅ | `compose.yaml` dev passthrough, Docker `build`-stage arg/env, Vercel build env, no new service/image/port/volume/healthcheck/route; `npm run smoke` keeps the default-empty path. The docs correction is covered by F1. |
| Documentation | ❌ | The five named docs are appropriate, but `docs/architecture/deployment.md` and the README deployment sections are omitted and the exact `vercel-render-neon.md` statements are underspecified (F1). |
| Risks | ✅ | Provider URL change, build-time restart, narrow-screen wrapping and the secret-scanner caution are identified and mitigated. Q-1 remains appropriately user-owned; Q-2–Q-6 are genuinely default-with-notice. |

## Notes / backlog (non-blocking)

- Q-1 (provider/URL) is correctly user-owned; the spec must not invent a provider. The hidden default is a safe, shippable resolution: it fails closed, keeps the game unchanged and lets the user enable the link later without code changes.
- Q-2–Q-6 are product/UX decisions with recorded defaults and alternatives; Q-2 is grounded in the actual `UserPanel` stack, and Q-4's same-tab presence/session risk is verified in `docs/architecture/frontend-rendering.md` § Renderer lifecycle.
- The planner-flagged AC-2 "no nested interactive content" / T3 wording issue is not material; the exact SSR string already pins the content and the T3 `afterEach` note matches `App.test.tsx`.
- `podman compose config` and `js-yaml` are already grounded in prior build logs and CI (`ci.yml` uses the locked `js-yaml` tree), so T4/T6 introduce no new dependency.
- `docs/features/README.md` already has the `donation-button` row (`planning`, 2026-11-30); T5/T6 correctly leave the row update to the orchestrator.

## Rationale

Approved for building only after the documentation plan covers the deploy/README docs the workflow change makes stale (F1) and the two acceptance/test wording gaps (F2, F3) are fixed; the core feature design is sound, safe and contained.
