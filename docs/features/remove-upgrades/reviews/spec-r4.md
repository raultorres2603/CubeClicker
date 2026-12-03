---
feature: remove-upgrades
phase: spec
iteration: 4
verdict: approved
blocking: 0
nonblocking: 0
---
# Spec Review — r4

## Summary
✅ approved — the user-authorized S16 patch is correct and complete. T7 (`tasks.md:146`) and T8
(`tasks.md:180`) now use `! rg -n "apply the seven numbered migrations|schema_migrations.*seven names"
docs/architecture/vercel-render-neon.md`; on the current docs that pattern returns only the stale
future re-provisioning line `vercel-render-neon.md:211`, does not match the correct SMTP row `these
seven names` at `vercel-render-neon.md:146`, returns zero after the intended eight-migration edit,
and leaves the historical `migrated with the seven numbered migrations` and the current-eight
checks intact. The rest of the r3 package is unchanged and no new blocking issue is introduced.
Q-1 (drop/no-refund) and Q-5 (pre-migration PITR + Render maintenance/stop cutover) remain explicit
owner checkpoints.

## Findings
| # | Severity | Location | Finding | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| — | — | — | No open findings in this S16 confirmation round. | — | — |

## S16 verification (r4 scope)
| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | T7 and T8 use the scoped zero-residual check, not the over-broad form | ✅ | `tasks.md:146` and `tasks.md:180` both contain `! rg -n "apply the seven numbered migrations\|schema_migrations.*seven names" docs/architecture/vercel-render-neon.md` (zero). A repo-wide fixed-string search for the old `apply the seven numbered migrations\|seven names` form finds it only in the historical finding record `reviews/spec-r3.md`; no live task instruction retains it. |
| 2 | The scoped check does not match the correct SMTP row `these seven names` at `vercel-render-neon.md:146` | ✅ | Running the scoped pattern on the current doc returns exactly one hit: line 211. Each alternative alone also returns only line 211; running either alternative against `sed -n '146p' docs/architecture/vercel-render-neon.md` exits 1 (no match). The scoping also removes the old form's extra false positives on the unrelated deployment-name rows (lines 149, 175, 184, 324, 338), which all remain untouched. |
| 3 | The scoped check still catches the stale future re-provisioning phrase at line 211 | ✅ | Current doc: `apply the seven numbered migrations` alone matches line 211, and `schema_migrations.*seven names` alone matches line 211 (the line reads "verify `schema_migrations` has the seven names"). On a simulated post-T7 copy where only line 211 becomes "apply the eight numbered migrations" / "eight names", the scoped negative returns zero (rg exit 1). |
| 4 | Historical and current-eight checks remain intact | ✅ | `rg -n "migrated with the seven numbered migrations"` still requires `deployment.md:84` and `vercel-render-neon.md:164`, and the scoped negative does not match line 164. `rg -n "current migration set is eight"` (both docs) and `rg -n "apply the eight numbered migrations\|eight names"` (`vercel-render-neon.md`, future step) remain in both T7 and T8; the simulated edit satisfies them. |
| 5 | T7 notes explain the scoping | ✅ | `tasks.md:167` states: "The zero-residual migration check is scoped to `apply the seven numbered migrations\|schema_migrations.*seven names` so the correct SMTP row `these seven names` in `vercel-render-neon.md` line 146 is not treated as a stale migration count." |
| 6 | No other T7/T8 verification weakened or altered | ✅ | All r3-cited proofs remain present in both tasks: the four-doc `upgrad` audit, the feature-term negative, `add-only except`, `owner-approved destructive`, zero `forward-only and add-only`, the four Q-5 phrases, the historical seven / current eight / future eight checks, the line-by-line `git diff --stat` review, the historical-artifact empty diff, and T8's full gate, empty-diff scope list, and both-deployment-docs-present check. The only line-count change is the one inserted note line: the R3-cited T7-notes migration paragraph `tasks.md:156-166` is now `156-167`, and T8's verify moves `179 → 180`; T7's verify stays at `146`. |
| 7 | The package is the same r3 package apart from S16 | ✅ | `spec.md` (revision 3) and `plan.md` (revision 3) retain their pre-r3-review mtimes (11:02 / 10:59 vs the r3 review at 11:17) and their r3 content (AC-16, Q-1/Q-5, inventory, verification approach) is unchanged. `tasks.md`/`status.md` carry the 11:24 patch/round-4 update. No new task, dependency, `files_owned`, acceptance mapping, or scope change is observed. |

## Checklist results
| Area | Result | Notes |
| --- | --- | --- |
| Completeness | ✅ | The r3 package's inventory, AC coverage, and task graph are intact; S16 was the only open item and is now fixed. |
| Testability | ✅ | The docs gate is now binary: the scoped negative cannot false-positive on the SMTP row, still fails on the stale line 211 wording, and the positive historical/current/future checks are unchanged. |
| Boundaries | ✅ | Three tiers and non-goals unchanged; Q-1/Q-5 remain owner gates. |
| Dependency graph | ✅ | T1→T2→T3; T4→T5; T6 after T1/T3/T4/T5; T7 after T1–T6; T8 after all; acyclic and every AC mapped. |
| Parallel safety | ✅ | `files_owned` remain pairwise disjoint; only T1/T4 and T2/T5 run in parallel and touch separate workspaces/files. |
| Security | ✅ | Stale `purchaseUpgrade` is rejected at the codec before any handler/SQL/broadcast; parameterized SQL and the revision guard remain; Q-1/Q-5 are the destructive/deploy gates; no secrets or dependency changes. |
| Testing | ✅ | Unit, integration, migration-PG, containerized smoke, coverage ≥ 80% per workspace, assertion bar, and the docs audits remain as r3 specified; the docs proof no longer has the S16 false positive. |
| Consistency | ✅ | Historical seven-at-provisioning, current eight, future re-provisioning eight, the destructive-drop exception, and the Q-5 cutover wording are mutually consistent across `spec.md`, `plan.md`, `tasks.md`, `deployment.md`, and `vercel-render-neon.md`. |
| Real-time | ✅ | Server authority, lifecycle, reconnect/resync without upgrades, stale-client `bad_message`, multi-tab economy sync, ordering, and guest/account identity remain explicit and unchanged. |
| Containers | ✅ | No service/image/port/env/healthcheck/deployable-target change; `GET /healthz` and `GET /ws` unchanged; `008` rides the existing startup migration phase; provider-neutral images; Q-5 cutover documented. |
| Documentation | ✅ | The scoping note makes the per-occurrence migration-count proof implementable without editing the correct SMTP row; the remaining doc checks are intact. |
| Feature-index ownership | ✅ | `docs/features/README.md` remains an orchestrator-owned historical ledger exempt from AC-16; the builder does not edit it, and T8 checks the path is unchanged. |
| Scope | ✅ | Removal-only; no replacement progression, refund, dependency, container, or deploy-target change. |
| Q-1 owner gate | ✅ | Explicit checkpoint: destructive `user_economy.upgrades` drop with no coin refund; T3 stops before writing/applying `008` if the owner chooses retention/refund. |
| Q-5 owner gate | ✅ | Explicit checkpoint: pre-migration Neon PITR/branch checkpoint and Render maintenance/stop before the CI migration; the brief-error alternative requires owner approval and only changes T7/AC-17 wording. |

## Previous round verification (r3 → r4)
| Finding | Status | Evidence |
| --- | --- | --- |
| S16 (over-broad `…\|seven names` zero-residual check) | fixed | T7/T8 now use `apply the seven numbered migrations\|schema_migrations.*seven names`; it returns only `vercel-render-neon.md:211` on the current doc, misses the SMTP row at line 146, returns zero on the simulated post-T7 eight-migration doc, keeps the historical line 164 allowed, and the scoping is documented at `tasks.md:167`. |
| S8/S9 substantive content (r2→r3 fixes) | regression-free | All `add-only except`, `owner-approved destructive`, `forward-only and add-only` zero-residual, Q-5 phrase, historical-seven, current-eight, and future-eight checks are still present in both T7 and T8. |
| S10–S15 (task annotations, exact counts, historical refs, feature index) | regression-free | T2 owns AC-10; T3 owns AC-9 and AC-17 (migration half); T4/T5 pin the motion/CSS counts; T8's empty-diff list keeps `005`, `006`, `.opencode`, `README.md`, the historical artifacts, `docs/features/README.md`, `status.md`, and `reviews`; the feature index remains orchestrator-owned. |

## Notes / backlog (non-blocking)
- **Owner checkpoints (required before their gates):** Q-1 — destructive `user_economy.upgrades` drop
  with no coin refund; confirm before T3 writes/applies `008`. Q-5 — pre-migration Neon PITR/branch
  checkpoint plus Render maintenance/stop before the CI migration; confirm before the deployed
  cutover. These are the only owner checkpoints; the code/migration/verification package does not
  need owner input beyond them.
- **Carried-forward r3 task-note nits (MINOR, typecheck/counts catch them):** T4 does not name the
  dedicated `expect(MOTION.upgradePulseMs).toBe(260)` assertion at `motion.test.ts:213`; T5 says
  "three assertions" in `theme.test.ts` when it is two expectations plus the import.
- **Spec formatting (INFO):** the `Documentation impact` table rows for `docs/architecture/deployment.md`,
  `docs/architecture/vercel-render-neon.md`, and `docs/features/README.md` carry an extra third cell
  in a two-column table; render-only fix.
- **Regex-order observation (INFO, no action):** `schema_migrations.*seven names` assumes
  `schema_migrations` precedes `seven names`. The current and intended line 211 has that order, both
  alternatives independently catch it, and T7 pins the exact line plus the line-by-line diff review,
  so the check is adequate for this change.
- **Historical record:** the old over-broad `apply the seven numbered migrations|seven names` string
  survives only in `reviews/spec-r3.md` as the finding that prompted this fix, not in any live task.
- **Readiness:** the spec gate is ready for the user checkpoint subject to Q-1 and Q-5 confirmation;
  no spec, plan, or task change remains before T1 can start.
