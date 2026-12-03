---
feature: remove-upgrades
phase: code
iteration: 1
verdict: approved
blocking: 0
nonblocking: 5
---
# Code Review — r1

## Summary
✅ approved — the removal is complete and independently reproducible: the upgrade domain, UI/CSS, wire frames, persistence methods, metrics, and live-doc claims are gone; the base economy, idle accrual, speed window, multi-tab sync, reconnect welcome, migration `008` data preservation, container path, and dependency set are all intact. Lint, typecheck, the full test suite, coverage, build, and the accepted containerized smoke recipe all passed on this reviewer run; the only failures were the documented host conditions (`VITE_DONATION_URL` goldens and the bare smoke wrapper's `crun`/`oom_score_adj` health gate), and the pinned `--no-deps` smoke recipe passed 30/30 including the stale `purchaseUpgrade` check.

## Acceptance verification
| AC | Met? | Evidence |
| --- | --- | --- |
| AC-1 | ✅ | Six module paths absent (`src/backend/src/game/upgrades.ts`, its test, `src/frontend/src/game/upgrades.ts`, its test, `src/frontend/src/ui/UpgradesPanel.tsx`, its test). Reviewer-run pinned production grep returned zero (`A1_EXIT=1`). |
| AC-2 | ✅ | `App.test.tsx:636-648` renders the welcomed shell and asserts no `Upgrades` heading, `.upgrades-panel`, upgrade icon, or `Buy` button. `app.css.test.ts:638-650` and `game-view.css.test.ts:3100-3117` scan both stylesheets for zero upgrade identifiers/wording; all CSS guards pass. |
| AC-3 | ✅ | Backend `protocol.test.ts:802-814` rejects `purchaseUpgrade` and `upgradesUpdate` at the client codec; frontend `protocol.test.ts:575-592` rejects the client frame and the server frame (`parseServerMessage`). `ClientMessage`/`ServerMessage`/`Placement`/`ErrorCode` no longer contain the upgrade members; typecheck/lint pass. See C1 for the backend `parseServerMessage` wording nuance. |
| AC-4 | ✅ | `app.test.ts:1832-1889`: 100 seeded coins, `last_seen_at` pinned to 0, stale `purchaseUpgrade` yields exactly `{"type":"error","code":"bad_message"}`, no following frame in 50 ms, row still `{100,0,0,0}`, `/metrics` counts `type="invalid"` 1 with no `purchaseUpgrade`/`upgradesUpdate`. Reviewer smoke check passed the guest variant exactly. |
| AC-5 | ✅ | `engine.test.ts:1900-1910` asserts one mini-cube click = exactly `0.1` coins and 1 click; `hub.test.ts` two-tab case asserts the exact `economyUpdate` text `"coins":0.1,"clicks":1` and the stored row. No upgrade input remains in either path. |
| AC-6 | ✅ | `hub.test.ts` completion cases assert `creditDeltas.at(-1)` is exactly `{coins:10,cubesDestroyed:1}` and `{coins:5,cubesDestroyed:1}`; `engine.test.ts:1925-1990` asserts `12.4`/`7.4` totals with the 5/10 completion component. |
| AC-7 | ✅ | `engine.test.ts:1954-1990` covers grid 3 at exactly `15_000` ms (qualifies) and `15_001` ms (does not); `hub.test.ts` repeats the `15_001` boundary and the inclusive `15_000` boundary through the real hub handler. |
| AC-8 | ✅ | `economy.test.ts:83-108` asserts `0`, `0.6`, `1.2`, `288`, and `288` beyond cap with the single-argument `idleCoins`; `app.test.ts` join test asserts `5 + 1.2 = 6.2`; `idleMultiplier` and the upgrade argument are absent. |
| AC-9 | ✅ | `migration-008.test.ts` PostgreSQL suite executed (8 tests): seeds `coins 3.25`, `clicks 9`, faces 4, cubes 2, revision 1, lootboxes 2, keys 3, parts, appearance, `last_seen_at`, and `upgrades {"mini_cube_value":2}`; after `008` the column count is 0 and every other value is byte-for-byte unchanged (no refund). Re-running the body is idempotent; a fresh `001`–`008` run accepts the post-drop row. `schema.sql:42-56` and `REQUIRED_TABLES` have no `upgrades`; contract/bootstrap PG tests pass. |
| AC-10 | ✅ | `economy-repository.test.ts` asserts both implementations expose no upgrade methods and `creditWithRevision` returns revisions 1 then 2 with `findEconomySnapshot` reading the same revision; `migration-007.test.ts` applies only the pinned `001`–`007` stage and keeps the revision assertions. |
| AC-11 | ✅ | `hub.test.ts` two-tab case asserts exactly one byte-identical `{"type":"economyUpdate","coins":0.1,"clicks":1,...}` per tab, the stored row, and zero `upgradesUpdate` frames; `metrics.test.ts` pins the exact received/encoded/frames-sent label lists without upgrade labels. |
| AC-12 | ✅ | `app.test.ts:1862-1863` asserts the welcome economy is authoritative and has no `upgrades` property; `session.test.ts:5208-5218` and `engine.test.ts:1914-1920` assert `'upgrades' in snapshot === false` before and after credits; hub rejoin tests keep the authoritative welcome totals. See C2 for the indirect hub assertion. |
| AC-13 | ✅ | Reviewer-run `env -u VITE_DONATION_URL npm test`: backend 52/52 files, 2032/2032 tests; frontend 82/82 files, 2840/2840 tests; exit 0. This includes clicking/removal batching, rotation, completion/travel, leaderboard, activity, presence/leave, customization/lootbox, auth, the welcomed-shell suite, and the docs link test. |
| AC-14 | ✅ | `app.css.test.ts` and `game-view.css.test.ts` pin the customization base `bottom: calc(4rem + env(...))`, the 721–1024 band (`5rem`, `1.5rem`, `8.5rem`, `calc(60vh - 4.5rem)`), the phone rule (`8.5rem`, `calc(45vh - 3.5rem)`), and zero `.upgrades-panel`/`data-customization-open` rules. All pass. |
| AC-15 | ✅ | `metrics.test.ts` pins exactly 29 metrics, the exact label lists, and a rendered `/metrics` body with no `purchaseUpgrade`, `upgradesUpdate`, or `cubeclicker_upgrade_revision_rejections_total`; `app.test.ts` asserts the live scrape contains neither upgrade string. |
| AC-16 | ✅ | Reviewer-run `rg -ni "upgrad"` over `glossary.md`, `vision.md`, `frontend-rendering.md`, and `realtime.md` returned zero; the feature-term negative over `README.md docs/product docs/architecture` returned zero; both deployment docs contain the owner-approved destructive-drop exception and the full Q-5 cutover sentence; historical seven-at-provisioning, current eight, and future re-provisioning eight checks pass. The only live `upgrade` occurrences are WebSocket-handshake wording and the recorded dormant-column exception. Historical upgrade feature directories, `005`, `006`, and root `README.md` are unchanged. |
| AC-17 | ✅ | `git diff --name-only` for compose, smoke compose, both Dockerfiles, `vercel.json`, `deploy.yml`, and `render.yaml` is empty. Reviewer smoke stack: backend `GET /healthz` returned `{"status":"ok"}`, both clients received `hello` over `/ws`, the backend logged `migrated:0` and listened after migrations, and the container DB records `001`–`008` with no `user_economy.upgrades` column (independent `psql` query). Stale-frame smoke check passed with exactly `{"type":"error","code":"bad_message"}` and zero `upgradesUpdate` on both clients. The deployment docs carry the Q-5 PITR/stop/no-old-backend/resume-smoke order. |
| AC-18 | ✅ | Reviewer-run `env -u VITE_DONATION_URL npm run coverage` exit 0: backend 97.45% statements / 92.54% branches / 100% functions / 97.45% lines; frontend 97.26% / 96.81% / 98.57% / 97.26%. Both `vitest.config.ts` files are unchanged by the feature, exclude only tests plus the one composition-root entrypoint, and keep the 80% thresholds. No exclusions were added. |
| AC-19 | ✅ | `git diff --name-only 5385620..HEAD` for all four dependency files is empty. |

## Findings
| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| C1 | INFO | `src/backend/src/game/protocol.test.ts:802-814` | AC-3's literal `parseServerMessage('{"type":"upgradesUpdate","upgrades":{}}')` negative cannot exist in the backend because the backend exports only `parseClientMessage`; the backend covers the removed client frame and its second assertion feeds the removed server frame to the client codec. The frontend `parseServerMessage` negative at `protocol.test.ts:583-589` proves the server-frame contract. No behavior gap. | No code action for this feature; a future spec wording clarification can say "frontend `parseServerMessage`, backend client codec" if desired. | backlog |
| C2 | INFO | `src/backend/src/game/hub.test.ts:4355-4372` | AC-12's hub half is exercised as authoritative welcome totals on rejoin, but the explicit `'upgrades' in welcome === false` assertion lives in `app.test.ts:1863` and the snapshot absence in `session.test.ts`/`engine.test.ts`, not in `hub.test.ts`. The contract is proven; the file-level evidence annotation is indirect. | Optional: add an explicit no-upgrades property assertion to the hub rejoin/welcome test; no functional change needed. | backlog |
| C3 | INFO | `docs/features/README.md:75` vs `docs/features/remove-upgrades/status.md:3` | The uncommitted orchestrator reconciliation already marks `remove-upgrades` as `accepted` while `status.md` is still `code_review` and this review is in progress. The row content is correct, but the ledger state is ahead of the gate. | Orchestrator-owned: keep the row and the status consistent at acceptance; no builder edit. | backlog |
| C4 | INFO | `src/frontend/src/ui/` (untracked directory entry) | A pre-existing untracked, zero-file empty directory under `src/frontend/src/ui` has a malformed newline-containing name that embeds old `UpgradesPanel` source text (including `UPGRADE_CATALOG`/`upgradeCost`). It is not a module, is not tracked, is outside the feature diff, and is disclosed in `build-log-T8.md`. It cannot affect the build or the pinned greps. | Separate cleanup task if desired; no action in this feature. | backlog |
| C5 | INFO | `src/backend/dist/game/upgrades.js` | A stale ignored `dist` artifact from a prior compile remains locally; `dist` is git-ignored and `.dockerignore`-excluded, and the container image builds a fresh `dist`, so it is neither committed nor shipped and the pinned source grep is clean. | Optional local clean/rebuild; no feature action. | backlog |

## Verification performed
- `npm run lint` → exit 0.
- `npm run typecheck` → exit 0.
- `env -u VITE_DONATION_URL npm test` → exit 0; backend 52 files/2032 tests, frontend 82 files/2840 tests.
- `env -u VITE_DONATION_URL npm run coverage` → exit 0; backend 97.45/92.54/100/97.45, frontend 97.26/96.81/98.57/97.26. The run includes the PostgreSQL suites (`migration-008` 8 tests, `migration-007` 10 tests, `schema-bootstrap-postgres` 7 tests, `schema-contract-postgres` 4 tests); nothing was skipped.
- `npm run build` → exit 0; `Bundle budget OK` (total gzip 286,078 / 300,000 budget).
- `npm run smoke` → exit 1 before assertions at the compose `db` health gate (`crun: write to /proc/self/oom_score_adj: Permission denied`), matching the documented host limitation.
- Accepted plan recipe: `podman compose ... up -d --no-deps db mailpit` → 0; `build frontend-prod` → 0; `up -d --no-deps backend frontend frontend-prod` → 0; `run --rm --no-deps smoke` → **SMOKE PASS (30/30 checks)**, including `stale purchaseUpgrade: ... exactly error bad_message; 0 upgradesUpdate frames on A and B in 200ms`.
- Independent container DB check via a throwaway `postgres:16-alpine` client: `schema_migrations` has `001`–`008`; `information_schema.columns` for `user_economy` lists no `upgrades`. Backend logs show `db_startup_completed` with `migrated:0` and listening on `8080` after the migration/bootstrap phase.
- Pinned production greps `A1` (upgrade domain identifiers), `A2` (upgrade frames/methods), and `A3` (frontend upgrade selectors) → all zero.
- Pinned documentation audits: `A4`/`A5` → zero; `add-only except`, `owner-approved destructive`, all four Q-5 phrases, historical seven, current eight, and future eight → present in the required docs; `forward-only and add-only` and the stale future seven wording → zero.
- Diff scope: every changed path outside `docs/features/remove-upgrades/**` is one of the T1–T7 owned sources/tests/docs; container, dependency, `005`, `006`, root `README.md`, `.opencode`, `docs/features/project-glossary/plan.md`, the three historical upgrade feature directories, and `docs/features/README.md` are unchanged versus `5385620` (the README/status/tasks changes are orchestrator worktree edits only).
- `git diff --check` (base..HEAD and worktree) → clean.
- Test-quality scan of the changed test diff: no `expect.anything`/`any`/`objectContaining`/`arrayContaining`/`stringContaining`/`stringMatching`, no `toMatchObject` stand-ins, no snapshots, no assertion-free tests, and no argument-unchecked `toHaveBeenCalled()`.
- No coverage exclusion or threshold change; no dependency change; no container/deploy change.

## Checklists
| Checklist | Result | Notes |
| --- | --- | --- |
| Security | ✅ | The only upgrade-shaped input is an unknown client frame rejected by the codec before any handler/SQL/broadcast; SQL remains parameterized; the destructive drop is owner-approved and documented; no secrets or dependency changes; the container path is unchanged. |
| Quality | ✅ | Removal is complete in tracked production code; the shared frame, customization band, focus/reduced-motion rules, and safe-area placements remain; no drive-by refactors or dead upgrade selectors. C4/C5 are pre-existing local artifacts, not diff/deployed code. |
| Testing | ✅ | Concrete-value assertions throughout; the full suite, coverage (both workspaces ≥ 80), PostgreSQL migration/data-preservation suites, and containerized smoke were independently rerun; no weak matchers, snapshots, assertion-free tests, or coverage gaming. C1/C2 are evidence-annotation nuances, not behavior gaps. |

## Previous round verification
| Finding | Status | Evidence |
| --- | --- | --- |
| — | n/a | This is code review iteration 1; there is no prior code-review round to verify. |

## Documentation pass and feature index
- The documentation pass covers every changed behavior: `docs/product/glossary.md` and `vision.md` now describe the base loop and `points` vs `coins`; `realtime.md`, `observability.md`, and `frontend-rendering.md` describe the post-removal contract; `deployment.md` and `vercel-render-neon.md` carry the eight-migration state, the owner-approved destructive-drop exception, and the Q-5 PITR/maintenance cutover/rollback wording.
- `docs/features/README.md` contains the `remove-upgrades` row and marks `spending-upgrades`, `upgrades-panel-bottom-right`, and `upgrades-buy-icon` as `superseded` with the removal reference (uncommitted orchestrator reconciliation; the builder did not edit the file at HEAD). C3 notes the `accepted`-before-gate state.
- `status.md` and `tasks.md` (uncommitted orchestrator updates) show all T1–T8 complete, `state: code_review`, and `build_round: 1`.
- Historical feature artifacts and historical migrations remain unchanged; only the seven T7-owned live docs changed.

## Notes / backlog (non-blocking)
- **C1** — Future spec-wording clarification for the backend codec evidence; no implementation change.
- **C2** — Optional explicit `hub.test.ts` welcome no-upgrades assertion.
- **C3** — Orchestrator to keep the README row and `status.md` state aligned at acceptance.
- **C4/C5** — Optional cleanup of a pre-existing untracked malformed directory and a stale ignored local `dist` file; neither is tracked, shipped, or part of the feature diff.
- **Owner checkpoints:** Q-1 (drop column, no refund) and Q-5 (PITR checkpoint + Render maintenance/stop before the CI migration) are confirmed and reflected in the docs; the deployed cutover itself is an owner action, not a builder action.
- **Build-round budget:** not consumed — 0 blocking findings, so no rebuild round is required.
