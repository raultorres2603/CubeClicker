# Build log — T4 — Repository claim/replay

Task: T4 (2026-11-30)
Files changed: `src/backend/src/auth/economy-repository.ts`, `src/backend/src/auth/economy-repository.test.ts`, `docs/features/rewarded-ads-monetization/build-log-T4.md`

What changed & why:
- Added `findAdRewardState(userId)` and `claimAdReward(userId, claimId, reward, cooldownMs, nowMs)` to the repository contract, with `success { replayed, economy, customization, revision, lastClaimedAtMs }` and `cooldown { nextAvailableAtMs }` results (AC-16/AC-18/AC-20/AC-33 server side).
- In-memory and PostgreSQL implementations share one latest-claim-first classifier (replay only while `claimId === last_ad_claim_id`, then the rolling 24 h cooldown from the caller-supplied server clock, then grant).
- PostgreSQL grants through one conditional upsert (`INSERT … ON CONFLICT (user_id) DO UPDATE … WHERE last_ad_claim_id IS DISTINCT FROM $6 AND cooldown expired … RETURNING …`) that writes coins/lootboxes/keys, `last_ad_reward_at`, `last_ad_claim_id` and `economy_revision` together; a no-row result is re-read and classified as replay/cooldown, and only an unresolved state throws so T6 can map `ad_unavailable`.
- 22 new tests (9 in-memory, 9 mocked-PG, 4 live-PostgreSQL) pin the exact `+1/+1/+25`, revision bump, latest-only replay, after-later-claim, after-cooldown, restart, concurrency (one grant + one cooldown), the 86,399,999/86,400,000 boundary and no-partial-write.

Sketch (5 lines):
1. Types/interface: `AdRewardRecord`, `AdRewardGrant`, `ClaimAdRewardResult`, two repository methods.
2. Shared `classifyAdClaim` (row → replay | cooldown | grant) plus `copyAdClaimState` so unrelated in-memory writes preserve the persisted claim.
3. In-memory: one synchronous mutation for the grant; PG: precheck SELECT, one conditional upsert, re-read on no row.
4. Tests: exact-value matrices for in-memory, mocked PG (SQL text + bound values + re-read branches) and a live PostgreSQL container (boundary/concurrency/restart).
5. Run lint, backend typecheck, scoped tests, backend coverage.

Decisions:
- `kind: 'success' | 'cooldown'` discriminator plus the plan § 4 field names exactly; `AdRewardGrant` is a repository-local structural twin of the protocol's `AdReward` so the auth layer does not import the wire contract (T6 passes the protocol-shaped object unchanged).
- A fresh grant returns `lastClaimedAtMs: nowMs` (the exact `to_timestamp($5 / 1000.0)` value written by the SQL); a replay returns the persisted timestamp, so a restart/replay can never move the cooldown.
- Zero query is issued for a cooldown/replay rejection (single precheck read); the upsert is only attempted when the precheck is grant-eligible.
- In-memory concurrency is proved by the single synchronous mutation after the read (no `await` between check and write); PostgreSQL concurrency is proved against a real `postgres:16-alpine` container with two concurrent `claimAdReward` calls over one pooled client.
- No client timing/amount enters the repository: `nowMs` and `reward` are explicit trusted parameters, and every value is bound (`$1…$7`).
- No hub/protocol/UI/session changes; feature remains dark. No dependency added.

Evidence:

1. `npm run lint` (repo root) → exit 0 (final tree).

```
> lint
> eslint .
```

During the build the gate was transiently red only on the concurrently in-flight T7 file `src/frontend/src/ads/fake-provider.ts` (untracked, outside T4 `files_owned`); T4's own files were verified clean with the scoped run below, and the repo-wide gate went green once T7 fixed its import.

```
$ npx eslint src/backend/src/auth/economy-repository.ts src/backend/src/auth/economy-repository.test.ts
$ echo "scoped eslint exit: $?"
scoped eslint exit: 0
```

2. `npm run typecheck -w @cubeclicker/backend` → exit 0.

```
> typecheck
> tsc --noEmit
```

3. `npm test -w @cubeclicker/backend -- src/auth/economy-repository.test.ts` → 1 file, 146 tests passed, exit 0 (124 pre-existing + 22 new; the live PostgreSQL suites ran because `podman info` is available).

```
 ✓ src/auth/economy-repository.test.ts (146 tests) 3635ms

 Test Files  1 passed (1)
      Tests  146 passed (146)
```

4. `npm run coverage -w @cubeclicker/backend -- --coverage.reportsDirectory=coverage-T4` → exit 0 (re-run on the final tree with identical numbers); 54 files / 2,220 tests; all four workspace thresholds ≥ 80. `src/auth/economy-repository.ts` is at 96.51 statements / 88.81 branches / 100 functions / 96.51 lines; every new claim line is covered (the remaining uncovered lines are pre-existing branches in unrelated methods, e.g. the `INSERT/UPDATE returned no row` throws). With the workspace's text-only reporter the `reportsDirectory` option produces no directory artifact (same behaviour as the T1/T5 logs); raw output below.

```
> vitest run --coverage --coverage.reportsDirectory=coverage-T4

 Test Files  54 passed (54)
      Tests  2220 passed (2220)
...
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.17 |    92.57 |   99.66 |   97.17 |
...
 src/auth          |   96.93 |    87.41 |     100 |   96.93 |
  ...repository.ts |   96.51 |    88.81 |     100 |   96.51 | ...1117,1173-1186
...
-------------------|---------|----------|---------|---------|-------------------
```

Pinned by the new tests:
- In-memory: exact success `{ coins: 25, clicks: 0, facesDestroyed: 0, cubesDestroyed: 0 }`, `{ lootboxes: 1, keys: 1, parts: {}, appearance: {} }`, `revision: 1`, `lastClaimedAtMs: now`; adding onto existing totals (`35` coins / 3 clicks / 3 lootboxes / 5 keys, revision 2); latest-id replay (`replayed: true`, no revision/state change) including after a full day; older id after a later claim → `cooldown` and the later id still replayable; `86_399_999` → `cooldown { nextAvailableAtMs: last + 86_400_000 }`, `86_400_000` → fresh grant; cooldown rejection leaves economy/customization/claim state byte-identical; two concurrent different ids → `[success, cooldown]` with one grant; the claim state survives credit/grant/customization/last-seen writes.
- Mocked PG: `findAdRewardState` issues `SELECT last_ad_reward_at FROM user_economy WHERE user_id = $1` with the bound id and maps Date/null/absent; the grant uses one `INSERT … ON CONFLICT (user_id) DO UPDATE SET … WHERE user_economy.last_ad_claim_id IS DISTINCT FROM $6 AND (… $7::bigint * interval '1 millisecond')` with values `[user, 25, 1, 1, now, claimId, 86_400_000]`; replay/cooldown each issue exactly one read and no insert; upsert-no-row re-read classifies cooldown and same-id replay; an unresolved no-row state throws `ad claim upsert returned no row and the state is neither a replay nor a cooldown`; a DB error propagates with no second write.
- Live PostgreSQL (`postgres:16-alpine`, migration-008 columns): fresh grant persists `coins = 25`, `lootboxes = 1`, `keys = 1`, `economy_revision = 1`, `last_ad_reward_at = now`, `last_ad_claim_id`; a new repository instance over the same database replays without incrementing; persisted totals add correctly (`35.5` coins, revision 6 from 5); the exact 24 h boundary double-claims nothing (`coins = 25` after the rejected `-1 ms` attempt) and grants at `+86_400_000`; the older id is no longer replayable after a later claim; two concurrent different ids yield exactly one success and one cooldown with a single 25-coin grant, then the persisted id replays and the other id is `cooldown`.

Acceptance audit:
- AC-18 — met: latest-only replay (in-memory + mocked PG + live restart), after-later-claim, after-cooldown, concurrent different ids = one grant/one cooldown, replay never bumps `economy_revision`/`last_ad_reward_at`. The per-attempt claim-id generation is client-owned (T8/T10) and the hub sends the same id on retry (T6); the repository pins that only the persisted latest id is replayable.
- AC-20 — met: exact 24 h from the caller-supplied server clock, `86_399_999` rejected / `86_400_000` accepted, rejected attempts write nothing, and the repository never reads a client clock or a client-triggered timestamp.
- AC-33 (server side) — met: a committed-then-lost response is recovered by replaying the same id (live restart and mocked same-id twin upsert return `replayed: true` with the persisted state); a losing concurrent/different id returns the definitive `cooldown` with `nextAvailableAtMs`, which T6 maps to `ad_cooldown`.
- AC-16 (repository part) — met: one conditional upsert grants coins/lootboxes/keys, stores the server timestamp and claim id, bumps the revision and returns the absolute state; failures leave no partial write.

Deviations from spec: none in behavior. The `AdClaimVerdict` classifier-type is module-internal (not exported) because only the two implementations use it.

External note (for the orchestrator/reviewer): the repo-wide `npm run lint` gate was transiently red because of T7's untracked `src/frontend/src/ads/fake-provider.ts` import; it is green again in the final tree and no T4 file was changed for it. Both T4 files pass ESLint directly.
