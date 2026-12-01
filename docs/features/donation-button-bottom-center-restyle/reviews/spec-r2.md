---
feature: donation-button-bottom-center-restyle
phase: spec
round: 2
iteration: 2
verdict: approved
blocking: 0
nonblocking: 3
date: 2026-11-30
---

# Spec Review — r2

## Summary

✅ Approved — revision 2 closes both r1 MAJORs and all nine MINOR/INFO dispositions. The new
`(min-width: 721px) and (max-width: 1024px)` clearance band is arithmetically consistent with the
real panel bases (`1rem` upgrades, `4rem` normal hangar) and gives disjoint vertical bands
(toggle `[1, 3.75]`, announcement `[1.5, 4.5]`, link `[5, 7.75]`, panels from `8.5rem`); the
`calc(60vh - 7.5rem)` / `calc(60vh - 4.5rem)` max-heights genuinely preserve the accepted panel
tops. The jsdom-impossible computed proof is replaced by the existing `mediaRules`/`findRule`
static parser, and the base computed-style assertions remain feasible (reproduced). The accepted
donation invariants — strict resolver, conditional rendering, native anchor, new tab + noopener
noreferrer, accessibility, no payment/gameplay coupling, no new dependency — are intact. Three
non-blocking quality items remain for the build gate; none blocks approval.

## Findings — new in r2 (non-blocking)

| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| N1 | MINOR | `spec.md` AC-5 evidence (lines 157–162); `plan.md` § Interfaces arithmetic (lines 254–260); `tasks.md` T2 (lines 100–104) | The pinned arithmetic is written as constant expressions (`1 + 2.75 ≤ 4.5`, `1.5 + 3 ≤ 5`, `5 + 2.75 ≤ 8.5`, `8.5 − 1 = 7.5`, `8.5 − 4 = 4.5`, `8.5 − 5 = 3.5`, `1024/2 + 136 = 648 < 656`, `1025/2 + 136 = 648.5 < 657`). A test that asserts those literals cannot fail, so it guards nothing; only the exact declaration lists would catch a CSS change, and the gap relationship would not be re-derived. This is the same class as a tautological test, which the project's assertion bar forbids. | Have the guard parse the numeric offsets/`max-height` values from the actual rules (band link `bottom`, band announcement `bottom`, band panel `bottom`/`max-height`, phone panel `bottom`/`max-height`) and compute the gaps/top-edge identities from those parsed values, so the test fails if the declaration list and the arithmetic drift apart. Keep the exact declaration lists too. | open (non-blocking; the exact lists are the primary guard) |
| N2 | INFO | `spec.md` Assumptions (lines 428–431); AC-5(a) (lines 128–133); `plan.md` § Verification manual pass (lines 367–368) | The desktop 1025 px boundary guarantee is `8.5 px` for the `17rem` (272 px) conservative button width. That margin is only 8.5 px and the button's max-content width is an assumption, not a measurement; the pinned manual viewports are 1280×720, 768×1024 and 375×667, so a slightly wider real label could reduce the clearance without any pinned proof noticing. The spec says the manual pass checks "the band boundary", but does not name 1025 px explicitly or record the rendered width. | Make the manual boundary step explicit at 1025 px (resize across 1024/1025, record the rendered `.support-link` width and the panel gap), or add a browser-level/measured max-content assertion; keep the 17rem assumption stated as such. | open (informational) |
| N3 | INFO | `spec.md` Q-5 (lines 408–413); plan.md risk "Reveal spotlight covers the button" (lines 316–318) | Q-5 says "below the reveal spotlight 20 and the customization toggle 21, so a foreground reveal or hangar can cover it". The normal hangar panel is layer 3, i.e. *below* the link (4); only the reveal state (20) and the toggle (21) are above it. The phrasing can be read as the normal hangar panel covering the button, which the layer table and the declared relationships contradict. | Reword to "the reveal spotlight and the customization toggle can cover it; the normal hangar/upgrades panels are layer 3 below it and are kept vertically clear". No behavioral change. | open (informational) |

## r1 finding closure

| Finding | Status | Evidence |
| --- | --- | --- |
| F1 (MAJOR, 721–1024 px collision) | **fixed** | `spec.md` AC-5(b), AC-7, Q-4, Summary; `plan.md` collision table, key decision 6, risk "Band boundary"; `tasks.md` T2/T4. The band block (`plan.md` lines 198–218) sets link `bottom: calc(5rem + env(safe-area-inset-bottom, 0px))`, announcement `1.5rem`, upgrades `8.5rem` + `calc(60vh - 7.5rem)`, normal hangar `8.5rem` + `calc(60vh - 4.5rem)`. Verified against `src/frontend/src/ui/app.css:131-142,858-873,957-970` (announcement `1.5rem`, hangar base `4rem` + `60vh`, toggle `1rem` + 44 px, upgrades base `1rem`) and `src/frontend/src/ui/game-view.css:393-399` (upgrades `60vh`): `8.5 + (60vh−7.5) = 1 + 60vh` and `8.5 + (60vh−4.5) = 4 + 60vh`, so the tops are preserved; bands are disjoint (toggle top `3.75`, link `[5,7.75]`, panels from `8.5`). The 768×1024 manual proof is pinned (`spec.md` lines 157–163, 319–324; `plan.md` lines 367–370; T4 lines 164–166). `Q-4` records the new media block as an approved decision, satisfying the "Ask first: adding a media block" boundary. |
| F2 (MAJOR, jsdom cannot read `@media` computed styles) | **fixed** | `spec.md` § Testing strategy lines 305–313 and AC-5 evidence lines 157–158; `tasks.md` T2 lines 90–99. Media-scoped rules are pinned via the existing static parser (`src/frontend/src/ui/game-view.css.test.ts:70-94` `findRule`/`mediaRules`), including `findRule(mediaRules('@media (min-width: 721px)'), "main[data-support-link='true'] .phase-announcement")` and the band block; computed assertions are limited to the base `.support-link` declarations. I reproduced the jsdom behaviour independently: a base rule returns `position: absolute`, `z-index: 4`, `min-height: 44px`, `display: inline-flex`, `border-radius: 999px`, `box-sizing: border-box`, while a `@media (min-width: 721px)` `bottom: 4.5rem` rule returns `bottom: auto` at `innerWidth` 1024. No impossible or weakened proof remains. |
| F3 (MINOR, AC-9 overbroad) | **fixed** | `spec.md` AC-9 (lines 194–202) now names exactly the five command/event methods (`join`, `retryConnection`, `purchaseUpgrade`, `openLootbox`, `spectateMember`) and records `useSyncExternalStore` reads as unchanged; T1 lines 44–48 repeats the five fakes and forbids zero-asserting the framework reads. |
| F4 (MINOR, stale `donation.ts` comment) | **fixed** | `spec.md` AC-11 (lines 216–224) allows the comment-only `donation.ts` edit and requires `donation.test.ts` unchanged; `plan.md` lines 78–81/270 pins the comment contract; `tasks.md` T1 lines 28–31 and T4 lines 152–155 require the diff to touch only the module doc comment. `src/frontend/src/donation.ts:6-7` is the only stale sentence. |
| F5 (MINOR, stale `game-view.css` comment) | **fixed** | `spec.md` Testing strategy/AC-8; `plan.md` lines 181–185; `tasks.md` T2 lines 64–68 require rewriting the old `.support-link` comment (currently `src/frontend/src/ui/game-view.css:268-276`) to the new absolute/layer-4/filter-transition/reduced-motion/three-band contract. |
| F6 (MINOR, hiding-rule guard vs accepted `display: none`) | **fixed** | `spec.md` AC-7 (lines 181–184) scopes the absence guard to the link; `tasks.md` T2 lines 106–108 explicitly keeps the accepted `main[data-customization-open='true'] .upgrades-panel { display: none; }` (`game-view.css:1834-1836`). |
| F7 (MINOR, AC-3 "declares exactly") | **fixed** | `spec.md` AC-3 (lines 91–99) now says the base rule's **placement** declarations are exactly the pinned subset, states the same rule carries AC-4's visual declarations, and defers the complete list to `plan.md` § Interfaces / contracts (lines 113–179), which the guard asserts verbatim. |
| F8 (MINOR, AC-6 task mapping) | **fixed** | `spec.md` AC-6 (lines 165–171) labels the `App.test.tsx` name/focus assertions "(T1)" and the `game-view.css.test.ts` ring/44 px assertions "(T2)"; T1 acceptance (line 17) includes AC-6, T2 acceptance (line 55) includes AC-6, and T1/T2 notes (lines 39–42, 96–100) match. |
| F9 (MINOR, bare smoke recipe) | **fixed** | `spec.md` AC-12 (lines 226–229) and § Testing strategy (lines 314–319) pin the Mailpit pre-start (`podman compose -f compose.yaml -f compose.smoke.yaml up -d mailpit`) before `run --rm smoke`; `plan.md` lines 349–351 and T4 lines 143/147–151 repeat both commands. Matches the repository recipe in `README.md:329` and `.github/workflows/ci.yml:45-47`. |
| F10 (INFO, amber purchase perception) | **fixed** | `spec.md` Q-1 (lines 376–387) now requires the checkpoint to explicitly compare the amber default with the neutral/graphite alternatives and records the trade-off; `plan.md` lines 319–321 repeats it. |
| F11 (INFO, status missing Q-1) | **fixed** | `docs/features/donation-button-bottom-center-restyle/status.md:26-27` now lists Q-1 as the pending user checkpoint; `spec.md` lines 366–367 correctly leaves `status.md` orchestrator-owned. |

## Checklist results

| Area | Result | Notes |
| --- | --- | --- |
| Completeness | ✅ | The user's bottom-centre + professional support-button ask is covered by AC-1–AC-8; the r1 mid-width collision is resolved by AC-5/AC-7/Q-4; non-goals exclude payment, analytics, gameplay/identity coupling, new surfaces and new dependencies. |
| Testability | ✅ | Every AC pins concrete evidence: exact declaration lists, exact counts/strings, static media-parser guards, a 768×1024 manual proof, and a Mailpit-primed smoke. F2's impossible proof is gone. N1 (constant arithmetic) is a test-quality backlog item, not an untestable AC. |
| Boundaries | ✅ | Three tiers present; Q-4 records the new media block as an approved decision; `docs/features/README.md` and `status.md` stay orchestrator-owned. |
| Dependency graph | ✅ | T1 → T2 → T3 → T4; acyclic; `depends_on` points earlier; every AC mapped (T1 AC-1/2/6/9/11, T2 AC-3/4/5/6/7/8, T3 AC-10, T4 all); sizing is one builder session each. |
| Parallel safety | ✅ | No `[P]` tasks. T1 (App/UserPanel/donation.ts + tests), T2 (game-view.css + test), T3 (two docs), T4 (no files) own disjoint file sets. |
| Security | ✅ | Strict `VITE_DONATION_URL` resolver unchanged; https-only with no credentials; native anchor with `target="_blank"` and `rel="noopener noreferrer"`; no payment SDK/iframe/tracking/secret/new dependency; the new `data-support-link` marker is static. |
| Testing | ✅ | Unit resolver re-run, App/UserPanel SSR + jsdom, exact CSS guards for base/phone/band, static 721-block/band guards, layer-4 ordering, base computed-style integration, manual 375×667/768×1024/1280×720, coverage ≥ 80 % per workspace with no exclusions, `npm run build`, and the Mailpit-pre-start smoke. |
| Consistency | ✅ | Aligns with `docs/product/vision.md` § Principles (free/ad-free/no paid advantage), `docs/architecture/frontend-rendering.md` layering with the new `Support link \| 4` row, the accepted donation invariants, and the existing `app.css`/`game-view.css` base rules. |
| Real-time | ✅ | None: static client-local markup, no protocol message, server route, shared state, lifecycle/reconnection change or identity coupling; `target="_blank"` keeps the WebSocket/presence alive. |
| Containers | ✅ | No new service, image, stage, port, volume, healthcheck or route; `compose.yaml`, Dockerfile, workflow, `nginx.conf`, `vercel.json`, `render.yaml` unchanged; `GET /ws` on 8080 unchanged. F9 is a proof-recipe fix only. |
| Documentation | ✅ | T3 updates `docs/architecture/frontend-rendering.md` (layer row + three-band paragraph with the exact AC-10 values) and `docs/product/glossary.md` (bottom-centre/professional pill, remove "top-right chrome"); the feature-index row is proposed only; README/config/deploy/container docs correctly stay unchanged. |

## Previous round verification

All r1 findings are closed (table above). No r1 disposition regressed:
- F1's fix does not change the desktop > 1024 px layout or the no-link layout (band rules are gated on `main[data-support-link='true']`).
- F2's fix keeps the base computed-style assertions and moves only the media-scoped ones to the static parser.
- F4's comment-only `donation.ts` allowance does not change the resolver or `donation.test.ts`.
- F6's link-scoped guard preserves the accepted customization-open upgrades hide.
- F9's Mailpit pre-start is now in the spec, plan and T4 verify.
- F11's status note now lists Q-1.

## Notes / backlog (non-blocking)

- **N1 (MINOR)** — Make the pinned arithmetic derive its numbers from the parsed CSS declarations; a literal `expect(1 + 2.75 <= 4.5)` is tautological and adds no coverage. The exact declaration lists already pin the values, so this is a quality improvement, not a gate stop.
- **N2 (INFO)** — The 1025 px boundary margin is 8.5 px under the 17rem width assumption; the manual pass should explicitly resize across 1024/1025 and record the rendered link width and the gap.
- **N3 (INFO)** — Q-5's "reveal or hangar can cover it" should distinguish the layer-20 reveal / layer-21 toggle from the layer-3 normal hangar/upgrades panels; no behavior change.
- **Verification method** — Static review of `spec.md` (revision 2), `plan.md` (revision 2), `tasks.md`, the r1 review, the accepted donation spec/status, `docs/architecture/frontend-rendering.md`, `docs/product/vision.md`, `docs/product/glossary.md`, `docs/architecture/documentation.md`, and the current frontend sources/tests (`App.tsx`, `App.test.tsx`, `UserPanel.tsx`, `UserPanel.test.tsx`, `donation.ts`, `game-view.css`, `game-view.css.test.ts`, `app.css`, `theme.ts`, `theme.test.ts`). I independently re-ran the jsdom media-query probe (base computed values resolve; `@media` `bottom` stays `auto`), recomputed the band arithmetic against `app.css:131-142,858-873,957-970` and `game-view.css:393-399,1754-1853`, and checked the Mailpit recipe against `README.md:329` and `.github/workflows/ci.yml:45-47`. No build, container, deploy or provider call was performed.

## Rationale

The r2 revision is buildable as specified. F1 is genuinely resolved: the new 721–1024 px band lifts the link above the hangar toggle and the corner panels above the link with top-preserving max-heights that match the real `1rem`/`4rem` bases, and the band is gated on the link marker so the accepted no-link layout is untouched. F2 is genuinely resolved: the media-scoped rules are pinned with the existing static parser and only the base declarations use `getComputedStyle`, which jsdom supports. F3–F11 are all addressed without weakening the accepted donation invariants or expanding scope. The three remaining items are test-quality/wording improvements and are safe to handle in the build loop; none blocks the build.
