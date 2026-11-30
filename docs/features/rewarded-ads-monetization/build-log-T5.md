# Build log — T5 — Metrics catalog and label allow-lists

Task: T5 (2026-11-29)
Files changed: `src/backend/src/observability/metrics.ts`, `src/backend/src/observability/metrics.test.ts`, `src/backend/src/app.test.ts` (one narrow metric-order assertion, decision A), plus this log
What changed & why: added `cubeclicker_ad_claims_total` (counter, closed `result` allow-list `success|replay|cooldown|unavailable|rate_limited|unauthenticated|not_joined|error`); added `claimAdReward` to `cubeclicker_ws_messages_received_total.type` and `adRewardClaimed` to `cubeclicker_ws_messages_encoded_total.type` / `cubeclicker_ws_frames_sent_total.type`; bumped the catalog to 31 and updated every pinned count/allow-list assertion in `metrics.test.ts` (including the sorted full render); made the `/metrics` scrape test order-agnostic for the db-pool block and added an explicit contain for the new ad-claims block.
Decisions: the new counter is the last entry of the catalog object (rendering is alphabetical, so it renders first as `cubeclicker_ad_claims_total`); its only label is `result` — a `claimId` label is rejected by the registry; codec-invalid claims stay on `cubeclicker_ws_messages_received_total{type="invalid"}` and `result="invalid"` is outside the ad allow-list (both tested). The `app.test.ts` edit is the authorized one-assertion exception (decision A); T6 keeps the file for its sequential work.
Evidence: (below)
Acceptance audit: AC-25 met for the T5 half (catalog, allow-lists, no-PII labels, invalid exclusion, scrape served); the hub increments for the eight results remain T6.
Deviations from spec: none; the only out-of-original-`files_owned` edit is the decision-A `app.test.ts` assertion.

## What changed

`src/backend/src/observability/metrics.ts`

- Catalog doc comments 30 → 31.
- `cubeclicker_ws_messages_received_total.type`: `claimAdReward` added after `setAppearance`.
- `cubeclicker_ws_messages_encoded_total.type` and `cubeclicker_ws_frames_sent_total.type`: `adRewardClaimed` added after `leaderboardUpdate`.
- New catalog entry:

```ts
  cubeclicker_ad_claims_total: {
    type: 'counter',
    help: 'Rewarded ad claims handled, by result.',
    labels: {
      result: [
        'success',
        'replay',
        'cooldown',
        'unavailable',
        'rate_limited',
        'unauthenticated',
        'not_joined',
        'error',
      ],
    },
  },
```

`src/backend/src/observability/metrics.test.ts`

- `EXPECTED_METRICS` (sorted) gains `cubeclicker_ad_claims_total` first; the name/help-order tests pin 31.
- Full fresh-render expectation gains the new (series-less) HELP/TYPE block first.
- Pinned allow-lists for received/encoded/frames updated; the `pins every label allow-list` test pins the 8-value ad `result` list.
- All six `toHaveLength(30)` pins updated to `31`; the three "catalog stays at exactly 30 metrics" notes updated.
- New tests (5):
  - `increments every allowed ad claim result and renders the series sorted` — all eight allowed values increment exactly once (success twice → `2`), exact sorted block.
  - `accepts claimAdReward on the received counter and adRewardClaimed on both outbound counters` — exact blocks and 31-entry catalog.
  - `rejects the ad claim frame types on the opposite direction and creates no series` — `adRewardClaimed` invalid on received; `claimAdReward` invalid on encoded/frames.
  - `rejects a claimId label on the ad claim counter and creates no series` — exact `has no label "claimId"` error (no PII/high-cardinality label).
  - `keeps codec-invalid claims on the invalid received counter only` — `result="invalid"` throws; `messages_received_total{type="invalid"}` is the only series.

`src/backend/src/app.test.ts` (decision A, narrow; no claim/join test touched)

```diff
-      // Sorted catalog: db_pool_idle is the first metric name.
-      expect(
-        response.body.startsWith(
-          '# HELP cubeclicker_db_pool_idle Postgres pool idle connections at scrape.\n',
-        ),
-      ).toBe(true);
+      // The scrape carries the whole catalog; block presence is order-agnostic here
+      // (the ad-claims counter sorts before db_pool_idle in the rendered body).
+      expect(response.body).toContain(
+        '# HELP cubeclicker_db_pool_idle Postgres pool idle connections at scrape.\n',
+      );
+      expect(response.body).toContain(
+        '# HELP cubeclicker_ad_claims_total Rewarded ad claims handled, by result.\n' +
+          '# TYPE cubeclicker_ad_claims_total counter\n',
+      );
```

The status/content-type/cache-control assertions before it and every pool/capacity assertion after it are unchanged.

## Evidence (raw)

### `npm run lint`

```
> lint
> eslint .
```

(exit 0, no findings)

### `npm run typecheck -w @cubeclicker/backend`

```
> typecheck
> tsc --noEmit
```

(exit 0)

### `npm test -w @cubeclicker/backend -- src/observability/metrics.test.ts src/app.test.ts`

```
> test
> vitest run src/observability/metrics.test.ts src/app.test.ts


 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/backend

 ✓ src/observability/metrics.test.ts (42 tests) 10ms
 ✓ src/app.test.ts (56 tests) 2412ms
   ✓ GET /ws > packs three servers after each completion over live sockets (X = 2, AC-10, F3)  1111ms

 Test Files  2 passed (2)
      Tests  98 passed (98)
   Start at  18:31:52
   Duration  3.08s (transform 343ms, setup 0ms, collect 587ms, tests 2.42s, environment 0ms, prepare 106ms)
```

(exit 0)

### `npm run coverage -w @cubeclicker/backend -- --coverage.reportsDirectory=coverage-T5`

Exit 0. Whole backend suite green, all four thresholds pass:

```
 ✓ src/db/verification-cleanup-postgres.test.ts (2 tests) 2857ms
 ✓ src/db/migration-008.test.ts (11 tests) 2907ms
 ✓ src/app.test.ts (56 tests) 2699ms
   ✓ GET /ws > packs three servers after each completion over live sockets (X = 2, AC-10, F3)  1106ms
 ✓ src/db/schema-contract-postgres.test.ts (4 tests) 2921ms
 ✓ src/auth/economy-repository.test.ts (124 tests) 2732ms
 ✓ src/db/migration-007.test.ts (11 tests) 2832ms
 ✓ src/db/schema-bootstrap-postgres.test.ts (7 tests) 3168ms

 Test Files  54 passed (54)
      Tests  2125 passed (2125)
   Start at  18:33:12
   Duration  4.24s (transform 5.40s, setup 0ms, collect 16.16s, tests 30.18s, environment 12ms, prepare 5.81s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.11 |    92.29 |   99.65 |   97.11 |
...
  metrics.ts       |   99.48 |    93.54 |     100 |   99.48 | 271-272
```

No `ERROR: Coverage` line; no threshold failure; no new exclusion was added.

## Fixture notes

- The `app.test.ts` sorted-first assertion was the only T5-caused full-suite failure; the decision-A edit above fixes it while still asserting the db-pool block is served.
- The `migration-007.test.ts` failure seen during the first pass (`expected [001…006] to include 008`) was T3's concurrent migration-008 change, not T5; T3 has since pinned that suite to its own migration set. A transient `ReferenceError: pinnedMigrations is not defined` was observed once while T3 was mid-edit; the final green run above is from the settled tree. T5 did not edit `migration-007.test.ts`.

## Acceptance audit

- AC-25 metric name/type: `cubeclicker_ad_claims_total` counter added → met (`metrics.ts`; pinned by the 31-name test; scrape contains its HELP/TYPE block in `app.test.ts`).
- AC-25 closed label allow-list: exactly the eight required `result` values, no `invalid` → met (pinned `pins every label allow-list`, increment test, `result="invalid"` throw test).
- AC-25 codec-invalid exclusion documented/tested → met (`keeps codec-invalid claims on the invalid received counter only`).
- AC-25 received/encoded/frames allow-lists → met (`claimAdReward`, `adRewardClaimed`; direction-rejection test).
- AC-25 no PII/high-cardinality labels → met (`claimId` label rejected; only `result` declared).
- AC-25 catalog count and every pinned metrics assertion updated → met (31 in `metrics.test.ts`, order-agnostic scrape assertion in `app.test.ts`).
- AC-25 "existing Pino redaction/level contract unchanged; no new PII log event" → met (no logging code touched).
- Verify gate: lint, typecheck, targeted tests and the backend coverage command all exit 0; thresholds 97.11/92.29/99.65/97.11.

## Notes

- Integration tier: the `/metrics` scrape test in `app.test.ts` now asserts the new ad-claims block is served with no labels/series, which is the integration proof for the catalog addition.
- `docs/architecture/observability.md` still says "exactly the 30 metrics" (lines 65, 89); T14 owns that documentation pass, not T5.
- Nothing was committed or pushed; the working tree also contains concurrent T1/T3 changes that are not T5's.
