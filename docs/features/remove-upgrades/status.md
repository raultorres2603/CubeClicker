---
feature: remove-upgrades
state: building
spec_review_round: 4
build_round: 0
created: 2026-12-02
updated: 2026-12-03
---
# Status — Remove Upgrades feature

## Summary
Remove the Upgrades feature from CubeClicker per the user request: "Let's remove Upgrades feature, I don't like it. Create a branch to handle this removal, please."

## Task board
- [ ] T1 — Remove backend runtime upgrade behavior `[P]`
- [ ] T2 — Remove backend upgrade persistence API `[P]`
- [ ] T3 — Drop the persisted upgrade column `[seq]`
- [ ] T4 — Remove frontend upgrade state and UI `[P]`
- [ ] T5 — Remove frontend upgrade CSS and update guards `[P]`
- [ ] T6 — Prove stale-frame and cross-service behavior `[seq]`
- [ ] T7 — Documentation pass `[seq]`
- [ ] T8 — Verify & integrate `[seq]`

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

## Blockers / open questions
- none — Q-1 (drop column, no refund) and Q-5 (PITR + maintenance/stop) confirmed by the user.
