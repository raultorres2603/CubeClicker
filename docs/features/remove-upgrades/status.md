---
feature: remove-upgrades
state: accepted
spec_review_round: 4
build_round: 1
created: 2026-12-02
updated: 2026-12-03
---
# Status — Remove Upgrades feature

## Summary
Remove the Upgrades feature from CubeClicker per the user request: "Let's remove Upgrades feature, I don't like it. Create a branch to handle this removal, please."

## Task board
- [x] T1 — Remove backend runtime upgrade behavior `[P]`
- [x] T2 — Remove backend upgrade persistence API `[P]`
- [x] T3 — Drop the persisted upgrade column `[seq]`
- [x] T4 — Remove frontend upgrade state and UI `[P]`
- [x] T5 — Remove frontend upgrade CSS and update guards `[P]`
- [x] T6 — Prove stale-frame and cross-service behavior `[seq]`
- [x] T7 — Documentation pass `[seq]`
- [x] T8 — Verify & integrate `[seq]`

## Loop log
- 2026-12-02 — created → PLANNING — request: "Let's remove Upgrades feature, I don't like it." — branch `feat/remove-upgrades` created from `main@5385620`.
- 2026-12-03 — planning → spec_review — planner completed spec r1, plan, and 8-task DAG — `docs/features/remove-upgrades/spec.md`, `plan.md`, `tasks.md`.
- 2026-12-03 — spec_review → planning — spec r1 changes_requested (S1–S4 blocking) — `docs/features/remove-upgrades/reviews/spec-r1.md`.
- 2026-12-03 — planning → spec_review — spec r2 addresses S1–S7; review round 2 — `spec.md` (r2), `plan.md` (r2), `tasks.md`.
- 2026-12-03 — spec_review → escalated — r2 changes_requested (S8/S9 MAJOR doc-proof gaps); spec-review budget exhausted — `docs/features/remove-upgrades/reviews/spec-r2.md`.
- 2026-12-03 — escalated → planning — user authorized targeted r3 (budget exception) for S8/S9 and wording nits.
- 2026-12-03 — planning → spec_review — targeted r3 fixes S8–S15; review round 3 (user-authorized exception) — `spec.md` (r3), `plan.md` (r3), `tasks.md`.
- 2026-12-03 — spec_review → escalated — r3 changes_requested (S16 one-line verify-scope false positive on the SMTP row); budget exhausted — `docs/features/remove-upgrades/reviews/spec-r3.md`.
- 2026-12-03 — escalated → spec_review — user authorized patch + confirmation; scoped the T7/T8 migration-count regex to `schema_migrations.*seven names` and documented it — `tasks.md`.
- 2026-12-03 — spec_review → awaiting_approval — spec r4 approved with 0 blocking findings — `docs/features/remove-upgrades/reviews/spec-r4.md`.
- 2026-12-03 — awaiting_approval → building — user approved spec; Q-1 confirmed drop/no-refund; Q-5 confirmed PITR + maintenance/stop — `reviews/spec-r4.md`.
- 2026-12-03 — building — T1 completed and committed (`ee2a777`); backend coverage 97.44% statements / 92.54% branches / 100% functions / 97.44% lines — `build-log-T1.md`.
- 2026-12-03 — building — T4 implementation complete; blocked on the T5-owned `upgradePulseMs` motion mapping; orchestrator authorized the one-line cross-task unblock in `tasks.md` T4 notes.
- 2026-12-03 — building — T4 completed and committed (`818e1dd`); frontend coverage 97.26% statements / 96.81% branches / 98.57% functions / 97.26% lines — `build-log-T4.md`.
- 2026-12-03 — building — T2 completed and committed (`539bd79`); backend coverage 97.45% statements / 92.54% branches / 100% functions / 97.45% lines — `build-log-T2.md`.
- 2026-12-03 — building — T5 hit its step limit near completion; resumed with two remaining selector assertions, verification, build log, and commit.
- 2026-12-03 — building — T5 completed and committed (`16bcc45`); frontend coverage 97.26% / 96.81% / 98.57% / 97.26%; manual 1280×720/768×1024/375×667 hangar checks passed in Chrome — `build-log-T5.md`.
- 2026-12-03 — building — T3 completed and committed (`a5c312d`); backend coverage 97.45% / 92.54% / 100% / 97.45%; approved adjacent `schema-contract-postgres.test.ts` count 37→36 — `build-log-T3.md`.
- 2026-12-03 — building — T6 completed and committed (`f0d8072`); full coverage green; containerized smoke 30/30 including stale purchaseUpgrade rejection; bare wrapper blocked by host `oom_score_adj`, accepted `--no-deps` recipe used — `build-log-T6.md`.
- 2026-12-03 — building — T7 completed and committed (`06a9354`); live docs, deployment policy/cutover wording, and feature-index proposal updated — `build-log-T7.md`.
- 2026-12-03 — building — T8 completed and committed (`8454028`); full gate green, coverage backend 97.45/92.53/100/97.45 and frontend 97.26/96.81/98.57/97.26; smoke 30/30 via accepted `--no-deps` recipe; README reconciliation applied by orchestrator — `build-log-T8.md`.
- 2026-12-03 — building → code_review — all 8 tasks complete with verify evidence; code review round 1 started — `build-log-T1.md` … `build-log-T8.md`.
- 2026-12-03 — code_review → accepted — reviewer verdict approved with 0 blocking findings (5 INFO backlog) — `reviews/code-r1.md`.

## Blockers / open questions
- none — Q-1 (drop column, no refund) and Q-5 (PITR + maintenance/stop) confirmed by the user.
