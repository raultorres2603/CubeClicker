# Build log — T1 — Backend ad constants, claim-id helpers and `AD_REWARD_ENABLED`

Task: T1 (2026-11-29)
Files changed: `src/backend/src/game/ads.ts` (new), `src/backend/src/game/ads.test.ts` (new), `src/backend/src/game/config.ts`, `src/backend/src/game/config.test.ts`, `docs/features/rewarded-ads-monetization/build-log-T1.md`

What changed & why:
- New pure `game/ads.ts`: reward/cooldown/claim-id/rate-limit constants plus `isValidClaimId` (AC-3, AC-14, AC-20, AC-21 foundations).
- `GameConfig` gains optional `adRewardEnabled`; `loadGameConfig` parses `AD_REWARD_ENABLED` with the exact `true|false|1|0` rule, missing/`''` → false, non-empty invalid → startup error naming the variable (AC-1 backend flag).
- Tests pin every constant and every parser/claim-id boundary with concrete expected values.

Sketch:
1. `ads.ts`: six exported constants + `isValidClaimId(1..64)`.
2. `config.ts`: `readBoolean` helper; `adRewardEnabled?: boolean`; wire into `loadGameConfig`.
3. `ads.test.ts`/`config.test.ts`: exact-value boundary matrix.
4. Run lint, backend typecheck, scoped tests, backend coverage.

Decisions:
- `AD_REWARD_COINS = 25` (Q-1 approved at the checkpoint); comment records the approval and that the value must not change without owner approval.
- `adRewardEnabled` is optional on `GameConfig` per plan § 7 so existing config literals/`Partial<GameConfig>` overrides keep compiling; `loadGameConfig` always populates it and later hub code will treat `=== true` as enabled.
- `AD_REWARD_ENABLED` missing/`''` → `false` is intentional (Render-dashboard safe default); only the exact strings are accepted, so `' true '`/`'TRUE'`/`'yes'` fail startup instead of being coerced.
- Claim ids are opaque: `isValidClaimId` requires a string of 1–64 characters with no trimming or charset restriction (matches AC-14 and the later protocol mirror).
- No dependency, no protocol/hub/repository/frontend changes; feature remains dark.

Evidence:

1. `npm run lint` (repo root) → exit 0.

```
> lint
> eslint .
```

2. `npm run typecheck -w @cubeclicker/backend` → exit 0.

```
> typecheck
> tsc --noEmit
```

3. `npm test -w @cubeclicker/backend -- src/game/ads.test.ts src/game/config.test.ts` → 2 files, 29 tests passed, exit 0.

```
 ✓ src/game/ads.test.ts (10 tests) 3ms
 ✓ src/game/config.test.ts (19 tests) 9ms

 Test Files  2 passed (2)
      Tests  29 passed (29)
```

Pinned by those tests:
- `AD_REWARD_LOOTBOXES === 1`, `AD_REWARD_KEYS === 1`, `AD_REWARD_COINS === 25`, `AD_REWARD_COOLDOWN_MS === 86_400_000`, `AD_CLAIM_ID_MAX_LENGTH === 64`, `AD_CLAIM_RATE_LIMIT_PER_SECOND === 5`.
- `isValidClaimId`: length 1 and 64 accepted; length 0 and 65 rejected; non-strings (`undefined`, `null`, `123`, object, array, boolean) rejected.
- `AD_REWARD_ENABLED`: missing → false; `''` → false; `'true'`/`'1'` → true; `'false'`/`'0'` → false; `'yes'`, `'TRUE'`, `'2'`, `' true '` each throw `AD_REWARD_ENABLED must be one of true, false, 1 or 0; received "<value>"`.
- Enabling the flag leaves every other pinned value unchanged (full-object `toEqual`).

4. `npm run coverage -w @cubeclicker/backend -- --coverage.reportsDirectory=coverage-T1` → exit 0; 54 test files / 2,125 tests passed; all four thresholds ≥ 80 satisfied. T1 modules are at 100% on every metric.

```
 Test Files  54 passed (54)
      Tests  2125 passed (2125)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|
File               | % Stmts | % Branch | % Funcs | % Lines |
-------------------|---------|----------|---------|---------|
All files          |   97.11 |    92.29 |   99.65 |   97.11 |
 ...
 src/game          |   96.28 |    94.99 |   99.14 |   96.28 |
  ads.ts           |     100 |      100 |     100 |     100 |
  config.ts        |     100 |      100 |     100 |     100 |
```

Supplemental scoped evidence (from `src/backend`):

```
npx vitest run --coverage --coverage.include='src/game/ads.ts' --coverage.include='src/game/config.ts' \
  --coverage.reportsDirectory=coverage-T1-scoped src/game/ads.test.ts src/game/config.test.ts
```

```
 All files  |     100 |      100 |     100 |     100 |
 ads.ts     |     100 |      100 |     100 |     100 |
 config.ts  |     100 |      100 |     100 |     100 |
```

The text-only reporter wrote no coverage directories, so no other task's coverage artifacts were clobbered; `coverage-T1`/`coverage-T1-scoped` do not exist on disk.

Concurrency note (transient, unrelated to T1): the first two whole-suite coverage runs overlapped in-flight T3/T5 edits and failed on their files only — e.g. `metrics.test.ts` pinned 30 vs 31 metrics, `migration-007.test.ts` migration list missing `008_rewarded_ads.sql`, and `app.test.ts` expecting `db_pool_idle` as the first Prometheus metric (the new `cubeclicker_ad_claims_total` now sorts first). None of these touched `ads.ts`/`game/config.ts`; the owning concurrent tasks landed their fixes, and the final run above is green with the exact required command. One intermediate `npm run lint` run also flagged `migration-007.test.ts` (`NEXT_MIGRATION_NAME`, `appliedPending` unused) mid-edit; the rerun after T3 finished is exit 0.

Integration-tier exception: T1 has no real I/O boundary — `game/ads.ts` is pure constants/validation and `game/config.ts` is pure env→config parsing; the two-tier requirement's integration boundary for this behavior is the hub/app placement and claim round-trip built in T2/T6 (`src/backend/src/app.test.ts`, `hub.test.ts`), which cannot exist before the protocol. The unit suites here exercise the only boundary that exists for T1 (env object → validated config; unknown → type guard).

Acceptance audit:
- AC-1 (backend flag) → met for T1 scope: `loadGameConfig({}).adRewardEnabled === false` pinned; exact `true|false|1|0` accepted; missing/empty false; non-empty invalid throws naming `AD_REWARD_ENABLED` (config.test.ts). Frontend half of AC-1 and the dashboard/README documentation are T7/T12/T14.
- AC-3 (server flag gates the feature) → T1 provides the parsed flag on `GameConfig` only; placement/claim gating is hub work in T6 (depends on T1). Recorded as foundation, not claimed complete.
- AC-14/AC-16/AC-20/AC-21 foundations (claim-id bound, reward amounts, 24 h cooldown, 5/s limiter constants) → constants pinned by value in `ads.test.ts`; enforcement lands in T2/T4/T6.
- DoD: constants/parsing complete; exact boundaries tested; lint/typecheck/scoped tests/coverage green; no out-of-scope edits.

Deviations from spec: none. Reward amounts remain the approved `1/1/25`, cooldown `86_400_000` ms, claim id `1..64`.
