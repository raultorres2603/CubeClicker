---
feature: remove-upgrades
phase: spec
iteration: 3
verdict: changes_requested
blocking: 1
nonblocking: 0
---
# Spec Review — r3

## Summary
❌ changes requested — r3 genuinely fixes S8 and the substantive S9 wording: `add-only except` and `owner-approved destructive` are pinned in both deployment docs, all three `forward-only and add-only` occurrences are amended with a zero-residual check, the Q-5 PITR/stop/no-old-backend/resume-smoke wording is pinned in both docs, and the historical seven-at-provisioning / current eight / future re-provisioning eight wording is specified per occurrence. S10–S15 are addressed. One new MAJOR remains in the S9 proof: the zero-residual check `apply the seven numbered migrations|seven names` also matches the correct, unrelated SMTP row "these seven names" at `vercel-render-neon.md:146`, so the T7/T8 gate cannot pass as written without an unstated edit. No code, migration, protocol, container, or product redesign is required.

## Findings
| # | Severity | Location | Finding (what / why) | Required action | Status |
| --- | --- | --- | --- | --- | --- |
| S16 | MAJOR | `tasks.md:146` (T7 verify), `tasks.md:179` (T8 verify); `docs/architecture/vercel-render-neon.md:146`; `tasks.md:156-166` (T7 notes) | The S9 zero-residual check is over-broad: `! rg -n "apply the seven numbered migrations|seven names" docs/architecture/vercel-render-neon.md` (zero) matches the SMTP-sync row at line 146, which correctly says the workflow writes "these seven names" (the seven SMTP/deployment names). After the intended edit changes only the future re-provisioning step at line 211 to "apply the eight numbered migrations" / "eight names", the check still returns line 146 and fails. T7's notes do not authorize or describe an edit to that row, so the builder must either edit an unrelated, correct sentence or the T7/T8 gate fails; the S9 proof is not implementable as written. | Scope the zero check to the migration context (e.g. `! rg -n "apply the seven numbered migrations|schema_migrations.*seven names" docs/architecture/vercel-render-neon.md`), or explicitly add the SMTP-row rewording to the T7 notes (e.g. "these seven SMTP names") and keep the zero check; repeat the corrected command in T8. | open |

## Checklist results
| Area | Result | Notes |
| --- | --- | --- |
| Completeness | ✅ | The inventory covers the upgrade production/test/docs surfaces; S1/S6 files remain owned; no missing removal file found in the current tree. |
| Testability | ❌ | S16: the new zero-residual migration-count check has a false positive on a correct SMTP row, so the T7/T8 gate cannot pass as written. The substantive S8/S9 content checks are otherwise binary. |
| Boundaries | ✅ | Three tiers present; non-goals include no replacement mechanic, no refund, no protocol bump, no dependency/container/deploy-target change. |
| Dependency graph | ✅ | Acyclic: T1→T2→T3; T4→T5; T6 after T1/T3/T4/T5; T7 after T1–T6; T8 after all. Every AC maps to at least one task; T8 owns the full-suite/coverage/dependency proofs. |
| Parallel safety | ✅ | `files_owned` are pairwise disjoint; T1/T4 and T2/T5 are the only parallel pairs and touch separate workspaces/files. |
| Security | ✅ | Unknown `purchaseUpgrade` is rejected at the codec before any handler/SQL/broadcast; SQL remains parameterized; Q-1/Q-5 are the destructive/deploy owner gates; no secrets or dependencies. |
| Testing | ❌ | Unit, integration, migration-PG, containerized smoke, coverage, and docs audits are present, but S16 leaves the docs gate's final proof unsound. |
| Consistency | ✅ | The historical seven-at-provisioning / current eight / future re-provisioning eight wording is coherent with the docs; no contradiction with `deployment.md`, `vercel-render-neon.md`, `documentation.md`, `containerization.md`, `realtime.md`, or `stack.md`. |
| Real-time | ✅ | Server authority, connection lifecycle, reconnect/resync without upgrades, stale-client `bad_message`, multi-tab economy sync, ordering, and guest/account identity are explicit. |
| Containers | ✅ | No service/image/port/env/healthcheck change; `GET /healthz` and `GET /ws` unchanged; migration rides the existing startup phase; provider-neutral images; Q-5 cutover documented. |
| Documentation | ❌ | S16: the doc diff proof is over-broad; the required content (policy exception, Q-5 wording, migration counts, per-document audits) is otherwise correct. |
| Feature-index ownership | ✅ | `docs/features/README.md` is orchestrator-owned and classified as a historical ledger exempt from AC-16; the builder does not edit it; T8 checks the path is unchanged and returns the reconciliation. |
| Scope | ✅ | Removal-only; no replacement progression, refund, dependency, container, or deploy-target change. |
| Q-1 owner gate | ✅ | T3 stops before writing/applying `008` if the owner chooses retention/refund; the default is drop/no-refund; Q-1 is the destructive checkpoint. |
| Q-5 owner gate | ✅ | T3 records the cutover requirement without editing T7 docs; T7 writes it; the maintenance/stop + PITR path is the default, and the brief-error alternative changes only T7/AC-17 wording. |

## Previous round verification (r2 → r3)
| Finding | Status | Evidence |
| --- | --- | --- |
| S8 (policy/cutover proof) | fixed | T7/T8 require `add-only except` and `owner-approved destructive` in both deployment docs, zero residual `forward-only and add-only` across both, and the four Q-5 phrases (`pre-migration Neon PITR`, `stop/suspend ... before the CI migration`, `no old backend serves against the dropped column`, `resume traffic and run the deployed smoke`); T7 notes name `deployment.md:88` and both `vercel-render-neon.md:36,377` occurrences. |
| S9 (per-occurrence migration counts) | partially fixed | Historical `migrated with the seven numbered migrations` is kept at `deployment.md:84` and `vercel-render-neon.md:164`, `The current migration set is eight.` is appended to both, and the future re-provisioning step at `vercel-render-neon.md:211` becomes eight with per-occurrence checks. S16 remains: the zero-residual `seven names` check also matches the SMTP row at line 146. |
| S10 (AC-10 ownership) | fixed | AC-10 is wholly in T2 (`economy-repository.test.ts`, `migration-007.test.ts`); T3 now claims only AC-9 and AC-17 (migration half). |
| S11 (Q-5 timing) | fixed | T3 says Q-5 is a deployed-cutover checkpoint, not a T3 gate; the brief-error alternative changes only T7/AC-17 wording (spec revision if the maintenance wording changes); T3 records the requirement in its build log. |
| S12 (path/token completeness) | fixed | AC-2 adds `data-affordable|data-purchased|data-filled|--upgrade-green|--motion-upgrade-pulse-ms`; AC-17 adds `src/frontend/vercel.json` and `.github/workflows/deploy.yml`; T8's empty-diff list adds `docs/features/project-glossary/plan.md`, `.opencode`, and root `README.md`. |
| S13 (historical refs) | fixed | The inventory keeps `005_spaceship_customization.sql` (mirrors-upgrades comment) and `migration-006.test.ts` (`003_upgrades.sql` in `PREVIOUS_MIGRATIONS`) with an explicit immutable-history assumption; T8 checks both paths unchanged. |
| S14 (exact test counts) | fixed | T4 pins `Object.keys(MOTION)` 98→97 and the 92+4+2 comment; T5 pins the `:root` nine→eight and the "twenty-one CSS-mapped tokens on main"→twenty. Nonblocking note: the dedicated `expect(MOTION.upgradePulseMs).toBe(260)` at `motion.test.ts:213` is not named (typecheck catches it), and T5's "three assertions" is two expectations plus the import. |
| S15 (feature index) | fixed | `docs/features/README.md` is classified as an orchestrator-owned historical ledger exempt from AC-16; the builder does not edit it; the orchestrator updates the three upgrade rows plus the `remove-upgrades` row at acceptance. |

## Notes / backlog (non-blocking)
- **S16 is the only new substantive finding.** It is a one-line verification-scoping fix, not a design change. A further review round needs explicit user authorization because the normal two-round budget is exhausted.
- **Nonblocking task-note nits:** name the dedicated `MOTION.upgradePulseMs` assertion at `motion.test.ts:213` in T4; correct T5's "three assertions" to two expectations plus the import. Both are caught by typecheck, so they will not silently pass.
- **Spec formatting:** the `Documentation impact` table rows for `docs/architecture/deployment.md`, `docs/architecture/vercel-render-neon.md`, and `docs/features/README.md` carry an extra third cell (`Edit`/type) in a two-column table; render as a table-format fix only.
- **Owner checkpoints:** Q-1 (drop/no-refund) remains the gate before T3 writes/applies `008`; Q-5 (maintenance/stop + pre-migration PITR vs accepted brief-error window) remains the gate before the deployed cutover. They are the only owner checkpoints.
- **Package shape:** removal-only; the 8-task DAG and pairwise-disjoint `files_owned` hold; the branch `feat/remove-upgrades` exists at `main@5385620` and no new branch is created.
- **Not findings:** the WebSocket-handshake "upgrade" wording in `auth-routes.ts`, `cors.ts`, `deployment.md`, `vercel-render-neon.md`, `containerization.md`, and `deployed-smoke.mjs`; the adaptive `QUALITY_UPGRADE_*`/`upgradeStreak` identifiers; the `leaderboard.ts` "no upgrade field" comment; `docs/features/project-glossary/plan.md` and the three accepted upgrade feature artifacts are historical.
