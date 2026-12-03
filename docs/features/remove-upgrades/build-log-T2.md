# Build log — T2 — Remove backend upgrade persistence API

Task: T2 (2026-12-03)
Branch: `feat/remove-upgrades`
Base commit: `818e1dd` (T4) — T2 started after T1 (`ee2a777`).

Files changed:
- `src/backend/src/game/upgrades.ts` (deleted)
- `src/backend/src/game/upgrades.test.ts` (deleted)
- `src/backend/src/auth/economy-repository.ts`
- `src/backend/src/auth/economy-repository.test.ts`
- `src/backend/src/db/migration-007.test.ts`
- `docs/features/remove-upgrades/build-log-T2.md`

What changed & why:
- Deleted the now-unused backend upgrade catalog and its suite (the repository import was the last
  production consumer).
- `economy-repository.ts`: dropped the `UpgradeId`/`UpgradeState` import, the three upgrade methods
  from the interface and both implementations, `StoredRow.upgrades` plus every copy in `store.set`,
  `parseUpgrades`, and the conditional purchase SQL; updated the header comments.
- `economy-repository.test.ts`: removed both upgrade describe blocks, the upgrade last-seen and
  revision tests, and the `UpgradeState` import; kept the `creditWithRevision` `1`→`2` revision
  assertions; added an API-absence guard.
- `migration-007.test.ts`: PG setup now derives an explicit pinned `001`–`007` list from
  `loadMigrations()` and uses it for the initial run, the 007 application, and the idempotency
  re-run; removed upgrade snapshot/purchase assertions and rewrote the final revision test as a
  first credit on the migrated pre-existing row (revision 1).

Decisions:
- `npm run lint -w @cubeclicker/backend` is unavailable (the backend workspace declares no `lint`
  script; root `lint` is `eslint .`), so the equivalent backend-scoped command `npx eslint
  src/backend` is recorded as evidence.
- The API-absence guard asserts the three removed method names are not present on either
  implementation instance (concrete booleans), pinning AC-10's "no upgrade methods" half.
- The `creditWithRevision` test `starts at revision 1 and increments on every write` keeps the
  explicit `revision: 1` then `revision: 2` sequence plus the `findEconomySnapshot` read at
  revision `2`, satisfying AC-10's revision semantics without upgrade state.

Evidence:

- `npm run typecheck -w @cubeclicker/backend` → exit 0:
```
> typecheck
> tsc --noEmit
```

- `npx eslint src/backend` (workspace-lint equivalent; no backend `lint` script) → exit 0, no output.

- AC-1 backend catalog grep (production code only) → zero matches (rg exit 1):
```
$ rg -n "UPGRADE_CATALOG|UPGRADE_IDS|upgradeCost|upgradeLevel|miniCubeMultiplier|cubeMultiplier|speedWindowSeconds|UpgradeState|adoptUpgrades|upgradePulseMs|UpgradeClickIcon|UpgradeCubeIcon|UpgradeSpeedIcon|DiamondIcon|UPGRADE_GREEN" src/backend/src --glob '!*.test.ts' --glob '!*.test.tsx'
AC1_BACKEND_GREP_EXIT:1 (1 = zero matches)
```

- `npm run coverage -w @cubeclicker/backend` → exit 0, 51 files / 2023 tests passed, gate green:
```
> coverage
> vitest run --coverage

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend
      Coverage enabled with v8

 ✓ src/auth/economy-repository.test.ts (102 tests) 2600ms
 ✓ src/db/migration-007.test.ts (10 tests) 2557ms

 Test Files  51 passed (51)
      Tests  2023 passed (2023)
   Start at  11:53:06
   Duration  4.36s (transform 5.54s, setup 0ms, collect 16.24s, tests 26.37s, environment 15ms, prepare 5.41s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.45 |    92.54 |     100 |   97.45 |
 src               |   97.58 |    93.52 |     100 |   97.58 |
 src/auth          |   96.77 |    86.56 |     100 |   96.77 |
  ...repository.ts |   95.42 |    84.81 |     100 |   95.42 | ...36-637,693-706
 src/game          |   97.12 |    95.82 |     100 |   97.12 |
  (upgrades.ts is absent from the report — file deleted, no exclusion added)
-------------------|---------|----------|---------|---------|-------------------
```

- Scope check: only T2-owned backend files changed plus this log; `git status --short` showed no
  `schema.sql`, `schema-contract.ts`, migration, `package*.json`, container, or frontend edit from
  this task (the frontend modifications in the working tree belong to the parallel T5 agent and were
  not staged):
```
 M src/backend/src/auth/economy-repository.test.ts
 M src/backend/src/auth/economy-repository.ts
 M src/backend/src/db/migration-007.test.ts
 D src/backend/src/game/upgrades.test.ts
 D src/backend/src/game/upgrades.ts
```
- `git diff --check` → exit 0 (no whitespace errors).

Acceptance audit:
- **AC-1 (backend catalog) → met.** `src/backend/src/game/upgrades.ts` and
  `src/backend/src/game/upgrades.test.ts` are deleted; the production-code identifier grep over
  `src/backend/src` returns zero matches.
- **AC-10 → met.** `EconomyRepository` and both implementations expose no
  `findUpgradesByUserId`, `findUpgradesSnapshot`, or `purchaseUpgrade` (interface removed; new
  concrete `'…' in repo === false` guard for in-memory and PG); `creditWithRevision` still returns
  the absolute totals and revisions `1` then `2` with `findEconomySnapshot` reading revision `2`;
  `migration-007.test.ts` keeps the migrated-schema revision sequence (`1`→`2`, then the wrapper at
  `3`) and the explicit `001`–`007` pinned list, so T3's `008` can never land before its
  assertions.

Deviations from spec: none.
