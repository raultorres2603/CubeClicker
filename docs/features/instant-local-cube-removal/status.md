---
feature: instant-local-cube-removal
state: planning
spec_review_round: 0
build_round: 0
created: 2026-12-03
updated: 2026-12-03
---
# Status — Instant local cube removal

## Summary
Make the clicked cube disappear on the next frame (local optimistic removal) while keeping particles and the existing travel/shatter animation for remote shots. User chose "Instant local disappearance (Recommended)" after the click-lag diagnosis (current path: 180 ms bolt travel + 140 ms shatter ≈ 320 ms).

## Task board
- (spec/plan/tasks not yet authored; queued behind `remove-upgrades` because both features touch `src/frontend/src/game/session.ts`, `engine.ts`, and `src/frontend/src/render/scene.ts`)

## Loop log
- 2026-12-03 — created → PLANNING — decision: instant local cube disappearance; planning queued to avoid file conflicts with `remove-upgrades`.

## Blockers / open questions
- Queued: start planner after `remove-upgrades` clears the shared frontend files (or explicitly sequence the edits).
- Animation policy: local clicked tile instant; remote shots keep current animation; particles preserved.
