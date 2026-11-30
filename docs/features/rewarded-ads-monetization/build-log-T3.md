# Build log — T3 — Migration 008 and schema contract

Task: T3 (2026-11-29; follow-up session authorized the `migration-007.test.ts` fixture fix)
Files changed:
- `src/backend/src/db/migrations/008_rewarded_ads.sql` (new)
- `src/backend/src/db/migration-008.test.ts` (new)
- `src/backend/src/db/schema.sql`
- `src/backend/src/db/schema-contract.ts`
- `src/backend/src/db/schema-contract.test.ts`
- `src/backend/src/db/schema-contract-postgres.test.ts`
- `src/backend/src/db/schema-bootstrap-postgres.test.ts`
- `src/backend/src/db/migrate-cli.test.ts`
- `src/backend/src/db/migrate-runner.test.ts`
- `src/backend/src/db/migration-007.test.ts` (follow-up-authorized fixture fix)
- `docs/features/rewarded-ads-monetization/build-log-T3.md`

## Plan

1. Add migration 008 with two additive `ADD COLUMN IF NOT EXISTS` statements (nullable, no default, no index).
2. Append both columns after `updated_at` in `schema.sql` and in the `user_economy` contract (`schema-contract.ts` columns + DDL).
3. Update the contract/bootstrap/migration-list tests to 001–008 and pin the new columns' nullable/no-default shape.
4. Add `migration-008.test.ts`: static statement/mirror checks plus a real PostgreSQL suite for absence-before, nullable metadata, existing/new rows, idempotent re-run and the single primary-key index.
5. Fix the pre-007 pinned migration universe in `migration-007.test.ts` so 008 is expected after 007 (follow-up task).

## What changed & why

- **Migration 008** (`migrations/008_rewarded_ads.sql`): two idempotent statements —
  `ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_reward_at TIMESTAMPTZ;` and
  `ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_claim_id TEXT;`. Both are nullable with no
  default and no index (every read/write is the `user_id` primary-key lookup); no DML/backfill, so rollback
  can leave them in place.
- **`schema.sql` / `schema-contract.ts`**: both columns appended after `updated_at` in the normative
  `user_economy` column order and DDL, so the bootstrap contract and the consolidated schema agree.
- **Contract/bootstrap/list tests**: the two-way contract↔schema.sql↔migrations tests now run over 001–008;
  the pinned-attribute test pins `timestamptz`/`text`, nullable, no default; the PostgreSQL contract suite
  pins 39 columns and both new catalog rows; the bootstrap PostgreSQL suite pins both columns as `YES`/`null`
  and proves a bootstrapped `user_economy` insert reads `NULL` for both; `migrate-cli`/`migrate-runner` lists
  include `008_rewarded_ads.sql`.
- **`migration-008.test.ts`**:
  - Static: exact two statements after 007, no `NOT NULL`/`DEFAULT`/index/DML, exact `schema.sql` mirror.
  - PostgreSQL (Podman available; no skip): 001–007 applied first, both columns absent, then 008 applies
    exactly once; catalog shows `timestamp with time zone`/`text`, `is_nullable = YES`,
    `column_default = null`; pre-existing and newly inserted rows read `NULL`; a timestamp + claim id
    round-trip; re-executing the body is idempotent and preserves values; `user_economy` keeps only its
    primary-key index.
- **`migration-007.test.ts` fixture** (authorized in the follow-up brief): the suite used to apply
  "every committed migration except 007" as its 001–006 setup, so 008 leaked in front of 007's assertions.
  It now applies exactly the pinned 001–006 set, then asserts the next default run applies
  `['007_economy_revision.sql', '008_rewarded_ads.sql']` in order, records 007, and a further run applies
  nothing. A static assertion pins 008 immediately after 007 in `loadMigrations()`.

## Decisions

- Kept the columns out of the bootstrap creation DDL's existing `CREATE TABLE` only insofar as they are part
  of the consolidated schema: the contract `CREATE TABLE` includes them (it mirrors `schema.sql`), and the
  numbered migration adds them idempotently for already-provisioned databases.
- No index, per plan (§ 4): the claim path always starts from `user_id`.
- `migration-008.test.ts` follows the established `dbDescribe` container pattern and skips only when neither
  Podman nor Docker is available; Podman was available in this run, so the real-catalog assertions executed.
- `migration-007.test.ts` now expects 008 after 007 rather than filtering it out, matching the follow-up
  instruction and keeping the real default-run ordering under test.

## Evidence (raw)

Environment: Podman available (`podman info` exit 0); PostgreSQL image `docker.io/library/postgres:16-alpine`.

`npm run lint` → exit 0

```
> lint
> eslint .
```

`npm run typecheck -w @cubeclicker/backend` → exit 0

```
> typecheck
> tsc --noEmit
```

`npm test -w @cubeclicker/backend -- src/db/migration-008.test.ts src/db/migration-007.test.ts src/db/schema-contract.test.ts src/db/schema-contract-postgres.test.ts src/db/schema-bootstrap-postgres.test.ts src/db/migrate-cli.test.ts src/db/migrate-runner.test.ts` → exit 0

```
 ✓ src/db/migrate-runner.test.ts (9 tests) 7ms
 ✓ src/db/schema-contract.test.ts (11 tests) 6ms
 ✓ src/db/migrate-cli.test.ts (8 tests) 12ms
 ✓ src/db/schema-contract-postgres.test.ts (4 tests) 2734ms
 ✓ src/db/migration-007.test.ts (11 tests) 2648ms
 ✓ src/db/migration-008.test.ts (11 tests) 2777ms
 ✓ src/db/schema-bootstrap-postgres.test.ts (7 tests) 3106ms

 Test Files  7 passed (7)
      Tests  61 passed (61)
```

`npm run coverage -w @cubeclicker/backend -- --coverage.reportsDirectory=coverage-T3` → exit 0

```
 Test Files  54 passed (54)
      Tests  2125 passed (2125)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.11 |    92.28 |   99.65 |   97.11 |
-------------------|---------|----------|---------|---------|-------------------
```

Thresholds are 80 on statements/branches/functions/lines; no coverage exclusion was added or changed.

Note on the coverage run sequence: the first full run (before the follow-up fix) failed on
`migration-007.test.ts` (the stale pre-008 universe) and on `src/app.test.ts` (the concurrent T5 catalog
change sorted `cubeclicker_ad_claims_total` before `cubeclicker_db_pool_idle`). The migration-007 fixture is
fixed here; the `app.test.ts` expectation was fixed by its owning task during this session. The final run
above is the post-fix, all-green gate on the shared working tree.

## Acceptance audit

- AC-16 (T3 data-layer portion) → met: the persisted claim state exists as nullable
  `last_ad_reward_at TIMESTAMPTZ` and `last_ad_claim_id TEXT`, added idempotently and mirrored in
  `schema.sql`/`schema-contract.ts`; grant/replay/fan-out behavior remains T4/T6 scope.
- AC-18 (data support) → met: `last_ad_claim_id TEXT` can persist the latest successful claim id for
  latest-only replay; the column is nullable with no default, and the PG round-trip test stores
  `claim-008-fixture`.
- T3 DoD: migration and schema mirrors agree (two-way contract tests), PostgreSQL/bootstrap/migration-list
  tests updated, lint/typecheck/targeted tests/coverage green.

## Deviations from spec

- None in the schema contract. The `migration-007.test.ts` edit was outside the original `files_owned`;
  the follow-up task explicitly authorized it, and the edit only updates the pinned migration universe and
  the related expected applied list (no unrelated assertion was weakened).
- No commit or push, per the task instruction; the working tree is left for the orchestrator's batch commit.
