# Build log — T8 — Pending claim store and frontend counters

Task: T8 (2026-11-30)
Files changed (all new; nothing outside `files_owned`):
`src/frontend/src/ads/pending-claim.ts`, `src/frontend/src/ads/pending-claim.test.ts`,
`src/frontend/src/ads/metrics.ts`, `src/frontend/src/ads/metrics.test.ts`, plus this log.

Sketch (≤5 lines):
1. `pending-claim.ts`: account-scoped `cubeclicker.ad.pending.<accountId>` store (create/read/scheduleRetry/clear) with an injectable clock/storage, opaque claim ids (1–64 chars), 23 h expiry and a memory fallback with a warning flag.
2. Pure helpers: `createAdClaimId(factory)`, `isValidClaimId`, `adClaimRetryDelayMs` (1/2/4/8/16/30 s capped), `classifyAdClaimFailure` (definitive `ad_cooldown`/`bad_message`/`not_authenticated`; everything else retryable), `AdClaimState`/statuses, `initialAdClaimState`.
3. `metrics.ts`: pure `AdMetricsRecorder` counters for menu open, ad request, per-status `breakDone`, viewed, dismissed and claim attempt/success/cooldown/error, with a copied snapshot.
4. Unit tests for every branch plus a reload-through-a-shared-storage-double test and a stubbed `window.localStorage` default-seam test; source assertions prove no network/PII/timer surface.
5. Run lint, frontend typecheck, targeted tests, frontend coverage. No session/UI/App wiring; feature stays dark.

What changed & why:
- Added the durable pending claim store (AC-32/AC-33, plan § 6). `create()` writes the exact `{ claimId, watchedAtMs, nextRetryAtMs, attempts }` entry synchronously before it returns, so the session can only send after persistence. `read()` is used on reload/reconnect and returns `none`/`pending`/`expired`; an expired entry (23 h after `watchedAtMs`) is removed while its data is returned so the session can show the `Reward not confirmed` notice. `scheduleRetry()` increments `attempts` and persists the next deadline; `clear()` removes the entry. Storage is account-scoped and the store is bound to one account, so a different account never reads another account's key.
- Retry policy is exactly `1, 2, 4, 8, 16, 30` s with the 30 s cap (`adClaimRetryDelayMs`); the initial entry carries the first 1 s deadline so a silently lost response can be retried even before a failure is observed. Every retry keeps `claimId` and `watchedAtMs`.
- `localStorage` is read through a try/catch at construction and on every operation. A missing/throwing storage switches the store permanently to an in-memory map, keeps the claim available for the session and reports `storageWarning === true` for the panel warning that a reload may lose it. A memory mirror of every successful write lets a later `getItem` failure recover the latest entry. Corrupt/tampered JSON or an invalid shape is removed and treated as absent — it never throws.
- Claim failures are classified exactly as AC-33 pins them: definitive `ad_cooldown`, `bad_message`, `not_authenticated`; retryable `ad_unavailable`, `rate_limited`, transient `not_joined` and `network`. An unexpected code is retryable (fail-safe: a watched-ad obligation is never silently dropped).
- Added the AC-26 frontend counters. `breakDone` is a mapped type over `AD_BREAK_STATUSES` so the ten statuses cannot drift from AC-9; a runtime guard refuses an unknown status so the snapshot cannot gain an arbitrary key. `snapshot()` returns a defensive copy. The module has no fetch/storage/timer/clock/random surface and no PII fields.

Decisions:
- `PendingClaimStore`/`createPendingClaimStore` is the session seam (T10); the panel only receives the id it generates via `createAdClaimId` (spec AC-32 ownership). `AdClaimState` is the session snapshot shape with statuses `idle | pending | success | cooldown | retry | expired` (plan § 6), `pending` plus `storageWarning`; `initialAdClaimState()` pins the idle value.
- `attempts` means claim frames sent for the attempt (initial send = 1). The delay is derived from the sends already made: a failure after 1 send schedules +1 s, after 2 sends +2 s, … and stays at +30 s from 6 sends on.
- Expiry is inclusive at exactly `AD_PENDING_CLAIM_TTL_MS` (23 h = 82,800,000 ms); one millisecond before is still pending. A local clock before `watchedAtMs` does not expire the entry.
- The entry JSON is written with exactly four fields in a fixed order; a recording storage double pins the exact string so no token/PII/extra field can slip in.
- The default claim-id factory is `crypto.randomUUID()` (Node 24 and secure browser contexts); tests inject deterministic factories. Generation validates the value and throws the pinned `claimId must be a string of 1–64 characters` error.
- The default storage seam reads `window.localStorage` at construction time; `typeof window` and a throwing `window.localStorage` getter are both handled, and tests stub the window for the default-seam path. Passing `storage: null` forces the memory fallback.
- `classifyAdClaimFailure` accepts the whole protocol `ErrorCode` union plus `'network'` so T10 can pass an error frame code without narrowing first; all non-definitive codes retry.

## Evidence (raw)

### 1. `npm run lint` (repo root) → exit 0

```
> lint
> eslint .

LINT_EXIT:0
```

### 2. `npm run typecheck -w @cubeclicker/frontend` → exit 0

```
> typecheck
> tsc --noEmit

TYPECHECK_EXIT:0
```

### 3. `npm test -w @cubeclicker/frontend -- src/ads/pending-claim.test.ts src/ads/metrics.test.ts` → exit 0, 2 files / 45 tests

```
> test
> vitest run src/ads/pending-claim.test.ts src/ads/metrics.test.ts

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend

 ✓ src/ads/metrics.test.ts (10 tests) 4ms
 ✓ src/ads/pending-claim.test.ts (35 tests) 11ms

 Test Files  2 passed (2)
      Tests  45 passed (45)
   Start at  08:19:43
   Duration  269ms (transform 78ms, setup 0ms, collect 96ms, tests 14ms, environment 0ms, prepare 124ms)

TEST_EXIT:0
```

### 4. `npm run coverage -w @cubeclicker/frontend -- --coverage.reportsDirectory=coverage-T8` → exit 0, thresholds green

Whole frontend suite (unfiltered) under coverage: 92 files / 3,124 tests passed. V8 text reporter (`reporter: ['text']`), so no report directory was emitted and no other coverage directory was touched or deleted:

```
> coverage
> vitest run --coverage --coverage.reportsDirectory=coverage-T8

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
      Coverage enabled with v8

 Test Files  92 passed (92)
      Tests  3124 passed (3124)
   Start at  08:19:57
   Duration  6.67s (transform 12.02s, setup 0ms, collect 31.18s, tests 29.22s, environment 16.22s, prepare 10.01s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.39 |    96.89 |   98.75 |   97.39 |
 src/ads           |     100 |    97.65 |     100 |     100 |
  metrics.ts       |     100 |      100 |     100 |     100 |
  pending-claim.ts |     100 |      100 |     100 |     100 |
-------------------|---------|----------|---------|---------|-------------------

COVERAGE_EXIT:0
```

No `ERROR: Coverage` line; all four thresholds (≥80 statements/branches/functions/lines) pass, and both new modules are at 100% on every metric. No new exclusion was added; the existing composition-root exclusion (`src/main.tsx`) remains.

## Test coverage map (unit + integration tier)

- `pending-claim.test.ts` (unit, 35): constants (key prefix, 23 h TTL, 64-char cap, retry table); status union + idle state; claim-id validation boundaries (1, 64 accepted; 0, 65 and non-strings rejected); injected-id generation and the pinned invalid-id error; default UUID generation; retry delay table/cap/fractional/invalid input; definitive vs retryable matrix including an unexpected code; account-key builder; empty-account-id guard; exact synchronous persistence (exact JSON + write list) and no PII/extra fields; invalid create writes nothing; default `Date.now` clock with fake timers; factory identity; read-none; reload read via a new store over the same storage; account scoping; twelve corrupt/tampered values discarded and removed; clear/idempotent clear; the full seven-failure retry schedule with exact deadlines and attempts; same-id retries; expiry one millisecond before, exactly at and clock-before-watched boundaries; write/get/remove storage failures with warning and memory fallback; memory-only clear; no-window node fallback and its reload loss; explicit `storage: null`; default `window.localStorage` usage; throwing `window.localStorage` getter; no network/navigation in the source.
- Integration-tier note (documented exception): neither module has a production consumer until T10 (session) and T11 (PerfOverlay) — both explicitly out of T8 scope — and there is no server/socket boundary inside this task. The closest real boundary is the default `window.localStorage` seam and the reload boundary: the store is re-instantiated over shared persistence and the default window seam is exercised through a stubbed `window`, while all other paths use injected storage/clock seams. A real-browser/container smoke for the pending claim belongs to the T9/T10/T11 wiring and final T15 gate.
- `metrics.test.ts` (unit, 10): zero snapshot with all ten statuses; each direct counter; accumulation; every `breakDone` status independently; single-status increments; unknown-status runtime guard; snapshot copy isolation; independent recorders; source has no network/storage/timer/clock/random/PII surface; snapshot leaves are numeric and only the pinned break statuses.
- No banned matchers: every assertion uses exact strings/numbers/booleans/objects/arrays; no `expect.anything()`/`expect.any()`/`objectContaining`/`arrayContaining`/`stringContaining`/snapshot-only/assertion-free tests, and no argument-unchecked `toHaveBeenCalled()`.

## Acceptance audit

- **AC-26 (frontend ad counters)** → met for the T8 module: a pure `src/frontend/src/ads/metrics.ts` records `menuOpen`, `adRequest`, `breakDone` for every `AdBreakStatus` (including `viewed`/`dismissed`), `viewed`, `dismissed`, `claimAttempt`, `claimSuccess`, `claimCooldown` and `claimError`; no network I/O, storage, timers, clock, randomness or PII. The `PerfOverlay` sixth `Ads` row and its flag gating are T11 wiring and are not implemented here. Evidence: `metrics.test.ts`.
- **AC-32 (pending claim persisted and survives reload/reconnect)** → met for the T8 half: the store writes the exact opaque entry synchronously under `cubeclicker.ad.pending.<accountId>` before returning; read/reload returns the same claim; a different account reads nothing; success/definitive clear removes it; a missing/throwing storage keeps it in memory and sets `storageWarning`. Session-level persist-before-send/replay and the panel warning copy are T10/T9 and are not implemented here. Evidence: `pending-claim.test.ts` persistence/reload/scoping/fallback cases.
- **AC-33 (bounded retry, definitive rejection and expiry)** → met for the T8 half: `adClaimRetryDelayMs` is exactly 1/2/4/8/16/30 s capped, `scheduleRetry` reuses the claim id and persists each deadline, `AD_PENDING_CLAIM_TTL_MS = 82,800,000` (23 h) with an exact inclusive boundary and expired-entry removal; classification is definitive `ad_cooldown`/`bad_message`/`not_authenticated` vs retryable `ad_unavailable`/`rate_limited`/`not_joined`/`network`, with unexpected codes kept. The session timers/notices and the `Get help` link are T10/T9. Evidence: `pending-claim.test.ts` retry/expiry/classification cases.
- Verify gate: lint, frontend typecheck, the two targeted test files (45 tests) and frontend coverage (all thresholds green; new modules 100%) all exit 0.

## Deviations from spec

None. T8 ships dark and unwired as required: no session/UI/App/`session.ts`/protocol/backend/tasks/status edits, no new dependency, no real ad network call, and no `.env*` touch. `pending-claim.ts` and `metrics.ts` are not imported by the current entry, so the shipped bundle graph is unchanged. Documentation beyond this log is deferred to T14 (T8 has no user-facing behavior/config change); `docs/features/README.md` is untouched (orchestrator-owned). Nothing was committed or pushed; the working tree also contains the earlier T1–T7 edits and is left for the orchestrator's batch commit.
