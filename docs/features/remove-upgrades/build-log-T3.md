# Build log — T3 — Drop the persisted upgrade column

Task: T3 (2026-12-03)
Branch: `feat/remove-upgrades`
Base commit: `539bd79` (T2)

Files changed:
- `src/backend/src/db/migrations/008_drop_upgrades.sql` (new)
- `src/backend/src/db/migration-008.test.ts` (new)
- `src/backend/src/db/schema.sql`
- `src/backend/src/db/schema-contract.ts`
- `src/backend/src/db/schema-contract.test.ts`
- `src/backend/src/db/schema-bootstrap-postgres.test.ts`
- `src/backend/src/db/migrate-runner.test.ts`
- `src/backend/src/db/migrate-cli.test.ts`
- `src/backend/src/db/schema-contract-postgres.test.ts` (necessary adjacent fix; see Deviations)
- `docs/features/remove-upgrades/build-log-T3.md`

Sketch:
- Add the single `ALTER TABLE user_economy DROP COLUMN IF EXISTS upgrades;` migration, the only
  forward schema removal; keep `003_upgrades.sql` as immutable history.
- Remove the column from `schema.sql` and `REQUIRED_TABLES`; teach the contract test parser the
  `DROP COLUMN IF EXISTS` form so migration shape and contract still compare exactly.
- Update bootstrap/runner/CLI expectations, add the static + PostgreSQL drop/data-preservation suite.

What changed & why:
- `008_drop_upgrades.sql` is the forward-only, idempotent destructive drop (Q-1: drop, no refund).
  `003_upgrades.sql`, `005`/`006` and everything else historical are untouched.
- `schema.sql` and `REQUIRED_TABLES` no longer declare `upgrades`; the contract header now says the
  consolidated schema mirrors migration 008.
- `schema-contract.test.ts` parses `ALTER TABLE <table> DROP COLUMN IF EXISTS <column>` (unknown
  statements were previously ignored, which would have left a phantom migration column), drops the
  column from both expected `user_economy` column lists and from the pinned attribute object, and
  renames the migration describe to 001–008 with an explicit three-shape absence guard.
- `schema-bootstrap-postgres.test.ts` no longer expects `user_economy.upgrades` in the column
  catalog, the economy INSERT/SELECT or the inserted row.
- `migrate-runner.test.ts` / `migrate-cli.test.ts` list `008_drop_upgrades.sql` after 007.
- New `migration-008.test.ts`: static statement/idempotency/schema-mirror assertions plus the
  PostgreSQL suite that seeds a complete row (coins `3.25`, clicks `9`, stats `4`/`2`, revision `1`,
  lootboxes `2`, keys `3`, parts `{"wings-silver":1}`, appearance `{"wings":"wings-silver"}`,
  `last_seen_at = 2026-01-01T00:00:00Z`, `upgrades = {"mini_cube_value":2}`) before 008, proves the
  column is gone and every value is byte-identical afterwards, re-runs the body, and finally runs
  the full 001–008 set from an empty schema and inserts a post-drop row.

Decisions:
- `npm run lint -w @cubeclicker/backend` is unavailable (the backend workspace declares no `lint`
  script; root `lint` is `eslint .`), so the brief's fallback `npx eslint src/backend` is recorded.
- The parser's DROP branch follows `IF EXISTS` semantics: the table must exist, a missing column is
  not an error (idempotent replay), matching the SQL.
- The new absence test is not tautological: with the DROP branch removed the parser would ignore
  008, `MIGRATION_SHAPE` would still hold `upgrades` from 003, and all three assertions fail.
- PG row reads use `::text` casts and a UTC `to_char` for `last_seen_at`, so the "every other value
  unchanged" proof pins exact strings/numbers/JSON instead of driver-normalized values.
- **Q-5 requirement recorded for T7 (not performed or documented here):** the deployed cutover must
  record a pre-migration Neon PITR/branch checkpoint, stop/suspend the Render backend before the CI
  migration, run migrate → Render deploy → frontend deploy, confirm no old backend serves against
  the dropped column, then resume traffic and run the deployed smoke. The add-only migration policy
  exception (owner-approved destructive drop) belongs in `deployment.md` /
  `vercel-render-neon.md`, which T7 owns; T3 does not edit `docs/architecture/*`.

Evidence:

- `npm run typecheck -w @cubeclicker/backend` → exit 0:
```
> typecheck
> tsc --noEmit
```

- `npx eslint src/backend` (workspace-lint equivalent; no backend `lint` script) → exit 0, no output.

- `npx vitest run src/db/migration-008.test.ts src/db/schema-contract.test.ts src/db/migrate-runner.test.ts src/db/migrate-cli.test.ts` → exit 0
  (Podman present, so the migration-008 PostgreSQL suite executed rather than skipped):
```
 ✓ src/db/schema-contract.test.ts (12 tests) 6ms
 ✓ src/db/migrate-runner.test.ts (9 tests) 6ms
 ✓ src/db/migrate-cli.test.ts (8 tests) 6ms
 ✓ src/db/migration-008.test.ts (8 tests) 2253ms

 Test Files  4 passed (4)
      Tests  37 passed (37)
```

- `npx vitest run src/db/schema-contract-postgres.test.ts src/db/schema-bootstrap-postgres.test.ts` → exit 0:
```
 ✓ src/db/schema-contract-postgres.test.ts (4 tests) 2475ms
 ✓ src/db/schema-bootstrap-postgres.test.ts (7 tests) 2892ms

 Test Files  2 passed (2)
      Tests  11 passed (11)
```

- `npm run coverage -w @cubeclicker/backend` → exit 0; 52 files / 2032 tests passed; gate green:
```
 ✓ src/db/schema-contract-postgres.test.ts (4 tests) 3096ms
 ✓ src/db/migration-006.test.ts (13 tests) 3117ms
 ✓ src/db/migration-008.test.ts (8 tests) 3223ms
 ✓ src/db/migration-007.test.ts (10 tests) 3018ms
 ✓ src/db/schema-bootstrap-postgres.test.ts (7 tests) 3282ms

 Test Files  52 passed (52)
      Tests  2032 passed (2032)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.45 |    92.54 |     100 |   97.45 |
-------------------|---------|----------|---------|---------|-------------------
```
  (thresholds 80 statements / 80 branches / 80 functions / 80 lines: met; `migration-006.test.ts`
  and `migration-007.test.ts` pass untouched.)

- `npm run build -w @cubeclicker/backend` → exit 0:
```
> build
> tsc
```

- `git diff --check` → exit 0 (no whitespace errors).

- Scope check (`git status --short -- src/backend/src/db docs/features/remove-upgrades/build-log-T3.md`):
```
 M src/backend/src/db/migrate-cli.test.ts
 M src/backend/src/db/migrate-runner.test.ts
 M src/backend/src/db/schema-bootstrap-postgres.test.ts
 M src/backend/src/db/schema-contract-postgres.test.ts
 M src/backend/src/db/schema-contract.test.ts
 M src/backend/src/db/schema-contract.ts
 M src/backend/src/db/schema.sql
?? docs/features/remove-upgrades/build-log-T3.md
?? src/backend/src/db/migration-008.test.ts
?? src/backend/src/db/migrations/008_drop_upgrades.sql
```
  `migration-006.test.ts`, `migration-007.test.ts`, `003_upgrades.sql`, `schema-contract-postgres`
  structure, frontend files, `.env*`, dependencies and `docs/architecture/*` were not edited by T3
  (the working-tree frontend edits belong to the parallel T5 agent and were not staged).

- `ls src/backend/src/db/migrations` → `001`…`007` plus `008_drop_upgrades.sql`; the production
  Dockerfile already copies `src/db/migrations` into `dist/db/migrations`, so the new file ships in
  the existing image with no container change.

Acceptance audit:
- **AC-9 → met.** `008_drop_upgrades.sql` is a single idempotent `ALTER TABLE user_economy DROP
  COLUMN IF EXISTS upgrades;`. `schema.sql` and `REQUIRED_TABLES` declare no `upgrades` column
  (contract/schema/migration shapes all assert absent). The PG suite runs 001–007, seeds the pinned
  row plus `{"mini_cube_value":2}`, applies 008, and asserts the column count is `0` while
  `coins='3.25'`, `clicks='9'`, `faces_destroyed='4'`, `cubes_destroyed='2'`,
  `economy_revision='1'`, `lootboxes=2`, `keys=3`, `parts={'wings-silver':1}`,
  `appearance={wings:'wings-silver'}`, `customization_version=2`,
  `last_seen_at='2026-01-01T00:00:00Z'` are unchanged (no refund). The body re-run keeps the row
  identical and the column absent; a fresh 001–008 run ends absent and accepts a post-drop insert.
- **AC-17 (migration half) → met.** `008` is loaded after `007` by `loadMigrations` (pinned in
  `migration-008.test.ts`, `migrate-runner.test.ts`, `migrate-cli.test.ts`) and applies through the
  existing transactional runner on boot; the Dockerfile migration copy path is unchanged. The
  containerized boot/smoke proof is T6/T8. The Q-5 cutover requirement is recorded above for T7.

Deviations from spec:
- `src/backend/src/db/schema-contract-postgres.test.ts` is **not** in T3's `files_owned`, but its
  pinned catalog count `toHaveLength(37)` becomes false when the `upgrades` column is dropped
  (37 → 36). The full backend coverage gate runs this PG suite whenever a container runtime exists
  (Podman is available here), so T3 cannot pass without the one-token update; it is a direct
  consequence of the schema removal, not a scope expansion. Flagged for reviewer/orchestrator
  approval — revert to `37` only if the column is retained.
