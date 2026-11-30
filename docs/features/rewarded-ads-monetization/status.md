---
feature: rewarded-ads-monetization
state: accepted
spec_review_round: 3
build_round: 1
created: 2026-11-28
updated: 2026-11-30
---
# Status — Rewarded Ads & Donations

## Summary
Opt-in, once-per-day rewarded ad for signed-in accounts granting 1 lootbox + 1 key + 25 coins, plus one outbound donation link; no shop. All 15 tasks are complete, the T15 full gate is green, code review r1 approved (0 blocking; 2 MINOR + 3 INFO backlog), the feature-index row is applied, and commit `3decc68` is created (no push). The feature remains dark until the owner completes AdSense/H5 approval, domain, CMP and legal review. Raw request gist: "I want to earn some money from people plays it… adding some ads… played if user wants to gain a free lootbox… ads have cooldown… can't play more than 1 ad per day… investigate… BEFORE implementing it… We can gain money in different ways."

## Task board
T1 [x] backend ads constants/config; T2 [x] protocol both mirrors; T3 [x] migration 008/schema; T4 [x] repository claim/replay; T5 [x] metrics catalog; T6 [x] hub claim/placement/fan-out (281 targeted / 2,233 tests; coverage 97.07/92.49/99.66/97.07); T7 [x] frontend ads core (118 tests; coverage 97.34/96.82/98.69/97.34; bundle 102,833/287,443); T8 [x] pending claim/counters (45 tests; coverage 97.39/96.89/98.75/97.39); T10 [x] session claim lifecycle (267 targeted / 3,150 tests; coverage 97.34/96.96/98.77/97.34); T12 [x] static/legal/build gate (23 targeted tests; dark build + negative checker evidence; coverage 97.34/96.96/98.77/97.34); T9 [x] free-lootbox UI (291 targeted tests; coverage 97.39/96.72/98.6/97.39; bundle 104,697/154,647/289,309, total headroom 10,691 B); T11 [x] App/HUD/Perf wiring (107 targeted tests; coverage 97.41/96.75/98.61/97.41; panel chunk 3,646 B gzip, total 295,550/300,000 B); T13 [x] smoke checks (local 36/36, deployed 15/15, `/ads.txt` + six pages); T1–T15 [x]. T15 full gate: lint/typecheck/tests green (backend 2,233 tests; frontend 3,260), coverage 97.07/92.49/99.66/97.07 and 97.41/96.75/98.61/97.41, build 107,291/154,647/295,550 B gzip (panel chunk 3,646 B lazy), smoke 36/36, negative checker proven; commit `3decc68`. Docs gate complete; `docs/features/README.md` row applied; accepted 2026-11-30 with 2 MINOR + 3 INFO backlog.

## Loop log
- 2026-11-28 — created → planning — intake + pre-implementation research checkpoint — docs/features/rewarded-ads-monetization/research.md
- 2026-11-28 — planning — user checkpoint decisions: ads + donations (no shop); reward 1 lootbox + 1 key + coins; hard cap 1 ad/day; signed-in accounts only; general audience; owner will apply for AdSense + buy domain; build disabled until approval — research.md § 10
- 2026-11-28 — planning — decisions applied; planner drafting spec.md/plan.md/tasks.md — research.md § 10; status.md decisions
- 2026-11-28 — planning → spec_review — `spec.md` revision 1 authored (31 ACs); independent spec review r1 dispatched — docs/features/rewarded-ads-monetization/spec.md
- 2026-11-28 — spec_review → planning — `changes_requested` (F1 BLOCKER + F2–F12 MAJOR; 10 MINOR); spec revision r2 in progress — docs/features/rewarded-ads-monetization/reviews/spec-r1.md
- 2026-11-28 — planning — spec revision 2 addresses review r1 F1–F22 (AC-1..AC-34) — docs/features/rewarded-ads-monetization/spec.md
- 2026-11-28 — planning — plan r2 (T1–T15) and tasks T1–T15 complete; pre-review help-route fix (`/help.html`) applied to spec/plan/tasks — docs/features/rewarded-ads-monetization/{plan,tasks}.md
- 2026-11-28 — planning → spec_review — spec review r2 dispatched against spec r2a + plan r2 + tasks T1–T15 — docs/features/rewarded-ads-monetization/spec.md
- 2026-11-28 — spec_review → escalated — spec review r2 `changes_requested` (3 blocking: `AD_REWARD_ENABLED` empty/missing rule, production CMP gate, coverage-exclusion wording); 2-round budget exhausted — docs/features/rewarded-ads-monetization/reviews/spec-r2.md
- 2026-11-28 — escalated → planning — user authorized one extra narrow revision + review round (budget exception); spec r3 in progress — reviews/spec-r2.md
- 2026-11-28 — planning → spec_review — spec r3 / plan r3 / tasks r3 address review r2 F1–F11; final authorized review r3 dispatched — docs/features/rewarded-ads-monetization/spec.md
- 2026-11-28 — spec_review → awaiting_approval — spec review r3 `approved` (0 blocking, 11 MINOR backlog); user approval checkpoint — docs/features/rewarded-ads-monetization/reviews/spec-r3.md
- 2026-11-29 — awaiting_approval → building — user approved spec r3; batch T1/T3/T5 dispatched in parallel — reviews/spec-r3.md; tasks.md
- 2026-11-29 — building — T1/T3/T5 complete with green targeted + coverage evidence (T1 29 tests; T3 61 tests; T5 2,125 tests); T2/T4/T7 in progress — build-log-T1/T3/T5.md
- 2026-11-30 — building — T1–T8 complete (T2 protocol, T4 repository, T6 hub, T7 frontend ads core, T8 pending claim); T10 session in progress — build-log-T1…T8.md
- 2026-11-30 — building → code_review — T1–T15 complete; T15 full gate green; commit `3decc68` created (no push); code review r1 dispatched — build-log-T15.md
- 2026-11-30 — code_review → accepted — code review r1 `approved` (0 blocking; 2 MINOR + 3 INFO backlog); docs gate complete; `docs/features/README.md` row applied — reviews/code-r1.md

## Blockers / open questions
- Accepted 2026-11-30. Review history: spec r1 changes requested (12 binding), r2 changes requested (3), r3 approved (0 blocking; 11 MINOR backlog); code r1 approved (0 blocking; 2 MINOR + 3 INFO backlog).
- Q-1 resolved: `AD_REWARD_COINS = 25` approved. Q-4 resolved: measured total headroom 4,450 B (295,550/300,000); panel is a 3,646 B lazy chunk; no budget change. Q-2: donation URL owner-supplied. Q-3: CMP provider/EEA scope. Q-5: AdSense/H5 approval + custom domain + real `ads.txt`. Q-6: legal/age review.
- Backlog: code-r1 F1 MINOR (session attributes unrelated error frames to a pending claim; guard/correlation follow-up), F2 MINOR (observability doc says `unavailable` vs `error`), INFO (success copy re-renders on panel reopen; manual real-ad evidence owner-owned; historical `research.md:305` still says “no exclusions”).
- External owner actions: approved AdSense account + accepted H5 Games Ads application + custom domain; `ads.txt` at the domain root; CMP configuration; legal review of privacy/terms/help copy.
- Current DAU/MAU unknown; ad revenue is expected to be small until traffic grows. Real ads stay dark behind config until AdSense/H5 approval and the domain are ready.
