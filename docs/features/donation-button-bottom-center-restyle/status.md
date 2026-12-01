---
feature: donation-button-bottom-center-restyle
state: accepted
spec_review_round: 2
build_round: 1
created: 2026-11-30
updated: 2026-12-01
---
# Status — Donation Button Reposition & Restyle

## Summary
Move the existing Support CubeClicker link to the bottom center of the game shell and restyle it as a proper support button instead of the current text link. Raw request gist: "put the support CubeClicker button on bottom side, on center… change the looking to a support button like, based on competence."

## Task board
- [x] T1 — Move the support anchor to the bottom-centre shell slot
- [x] T2 — Bottom-centre placement, support-button restyle and spacing rules
- [x] T3 — Documentation pass
- [x] T4 — Verify & integrate

## Loop log
- 2026-11-30 — created → PLANNING — request: "Can you put the support CubeClicker button on bottom side, on center? Also, I don't like the looking of the button. Change the looking to a support button like, based on competence." — docs/features/donation-button-bottom-center-restyle/status.md
- 2026-11-30 — planning → spec_review — spec/plan/tasks drafted (4 tasks, 12 ACs) — docs/features/donation-button-bottom-center-restyle/spec.md, plan.md, tasks.md
- 2026-11-30 — spec_review → planning — r1 changes_requested (2 MAJOR: 721–990px upgrades-panel overlap; jsdom media-query proof impossible) — reviews/spec-r1.md
- 2026-11-30 — planning → spec_review — r2 revision resolves F1–F9 (+F10/F11); 721–1024px clearance band added; jsdom proof replaced with static guards — spec.md (revision 2), plan.md, tasks.md
- 2026-11-30 — spec_review → awaiting_approval — r2 verdict approved (0 blocking; 3 non-blocking) — reviews/spec-r2.md
- 2026-11-30 — awaiting_approval → building — user approved spec and chose the amber CTA default (Q-1 resolved) — question checkpoint
- 2026-11-30 — building — T1 completed: anchor moved to shell slot + test rewrite; lint/typecheck/test 2897 pass, coverage 97.22/96.79/98.6/97.22 — commits e7f7d93, f9f5d9c, build-log-T1.md
- 2026-11-30 — building — T2 completed: amber bottom-centre button + three-band spacing, 118 CSS tests; test 2908 pass, coverage 97.22/96.79/98.6/97.22 — commits 4256a86, c71a57a, build-log-T2.md
- 2026-11-30 — building — T3 completed: layer-4 row + three-band paragraph and glossary updated; T3 greps green; test 2908 pass — commits 5dcb8ba, 404b6e0, build-log-T3.md
- 2026-12-01 — building → code_review — T4 gate green: 5001 tests, backend 97.09/92.24/99.65/97.09, frontend 97.22/96.79/98.6/97.22, build/budget OK, smoke 29/29 via host workaround, manual 3-viewport pass — commits ed0ec85, 18d4b88, build-log-T4.md
- 2026-12-01 — code_review → accepted — r1 verdict approved (0 blocking; 4 non-blocking backlog: F1 upgrades-panel top-edge wording at 768×1024, F2 host smoke limitation, F3 1024/1025 manual boundary, F4 override guard file scope); docs pass confirmed; feature index row updated — reviews/code-r1.md

## Blockers / open questions
- none. Q-1 resolved: user approved the pinned warm amber support-button treatment.
- Backlog (non-blocking): F1 MINOR — the 721–1024px band's "top-preserving" claim is not literal for the upgrades panel at 768×1024 (content shorter than reduced max-height; link/panel clearance still passes); F2 INFO — documented smoke recipe blocked by host `crun` limitation, 29/29 via `--no-deps` equivalent; F3 INFO — no manual 1024/1025 boundary measurement (static arithmetic covers it); F4 INFO — placement-override guard scans `game-view.css` only (`app.css` has no `.support-link`).
