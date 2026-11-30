---
feature: donation-button
state: accepted
spec_review_round: 2
build_round: 1
created: 2026-11-30
updated: 2026-11-30
---
# Status — Donation Button

## Summary
Optional external donation button for CubeClicker; the game stays free of ads and any kind of paid feature, and donations are entirely voluntary. Raw request gist: "add a button to be able to receive donations… just want to receive donations if people want to."

## Task board
- [x] T1 — Donation URL resolver
- [x] T2 — Conditional support link in top-right chrome
- [x] T3 — Wire resolver through the shell
- [x] T4 — Local/container/deploy configuration
- [x] T5 — Documentation pass
- [x] T6 — Verify & integrate

## Loop log
- 2026-11-30 — created → PLANNING — request: "add a button to be able to receive donations" — docs/features/donation-button/status.md
- 2026-11-30 — planning → spec_review — spec/plan/tasks drafted (6 tasks) — docs/features/donation-button/spec.md, plan.md, tasks.md
- 2026-11-30 — spec_review → planning — r1 changes_requested (1 MAJOR: docs pass misses deployment/README deploy docs) — reviews/spec-r1.md
- 2026-11-30 — planning → spec_review — r2 revision addresses F1–F3 and INFO items; fixture consistency completed — spec.md (revision 2), plan.md, tasks.md
- 2026-11-30 — spec_review → awaiting_approval — r2 verdict approved (0 blocking; 2 MINOR backlog) — reviews/spec-r2.md
- 2026-11-30 — awaiting_approval → building — user approved — question checkpoint
- 2026-11-30 — building — T1 completed: resolver + 17 tests; lint/typecheck/test/coverage 97.22/96.78/98.6/97.22 — commit 8652d97, build-log-T1.md
- 2026-11-30 — building — T2 completed: conditional link + 9 tests; UserPanel 100% coverage, aggregate unchanged — commit 1c428c7, build-log-T2.md
- 2026-11-30 — building — T3 completed: shell wiring + 6 tests; frontend coverage 97.22/96.79/98.6/97.22 — commit e057e20, build-log-T3.md
- 2026-11-30 — building — T4 completed: build env passthrough + actionlint + build-arg grep proof; smoke 29/29 with host workaround (podman exec oom_score_adj limitation) — commit 4193e43, build-log-T4.md
- 2026-11-30 — building — T5 completed: six docs updated, count/qualifier greps and negative greps green; full coverage backend 97.09/92.24/99.65/97.09, frontend 97.22/96.79/98.6/97.22 — commit 1fe1c7d, build-log-T5.md
- 2026-11-30 — building → code_review — T6 gate green: all ACs, coverage, actionlint, smoke 29/29 (host workaround), Chrome manual pass with screenshots — commit 12a6975, build-log-T6.md
- 2026-11-30 — code_review → accepted — r1 verdict approved (0 blocking); docs pass T5 confirmed; feature index row updated — reviews/code-r1.md
- 2026-11-30 — accepted — post-acceptance config: `VITE_DONATION_URL=https://ko-fi.com/raultorres26` set in GitHub Environments `development` and `production`; no repo change, no deploy triggered — gh variable set/read-back
- 2026-11-30 — accepted — local host env configured: `~/.config/environment.d/90-cubeclicker-donation.conf` + `~/.bashrc`; fresh-shell `podman compose config` resolves the URL — host config only, repo untouched

## Blockers / open questions
- none. Q-1 resolved: provider is Ko-fi; `VITE_DONATION_URL=https://ko-fi.com/raultorres26` is set in GitHub Environments `development` and `production` (16 variables each) and in the local user environment (`environment.d` + `~/.bashrc`). The deployed link appears after the next deploy; new local terminals pass the value automatically.
