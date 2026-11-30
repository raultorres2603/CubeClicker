# Build log — T2 — Protocol contract in both mirrors

Task: T2 (`rewarded-ads-monetization`, spec revision 3, plan revision 3)
Date: 2026-11-29 (verification ran across the 2026-11-29 → 2026-11-30 session boundary; lint re-run on 2026-11-30)
Files changed:
- `src/backend/src/game/protocol.ts`
- `src/backend/src/game/protocol.test.ts`
- `src/frontend/src/multiplayer/protocol.ts`
- `src/frontend/src/multiplayer/protocol.test.ts`

## What changed & why

- Added the additive rewarded-ads wire contract to the backend catalog: `AdRewardState`, `AdReward`, `AdRewardClaimed`, client `claimAdReward { claimId }`, server `adRewardClaimed { claimId, reward, adReward }`, and optional `Placement.adReward` on `welcome`/`worldEntered`.
- Added the closed error codes `ad_cooldown` and `ad_unavailable` after the existing codes (existing `bad_message`/`not_joined`/`not_authenticated`/`rate_limited` and all others preserved in order).
- Added the codecs and builders: `parseAdRewardState`/`parseAdReward` (canonical ISO-8601 UTC, reward bounds), `copyAdRewardState`/`copyAdReward`, `adRewardState(lastClaimedAtMs, serverTimeMs)` (derives `nextAvailableAt` from the pinned 24 h cooldown), `adRewardClaimedMessage` (re-validates + copies, throws `TypeError` on invalid) and `claimAdRewardMessage`; `placementPayload` copies `adReward` when present.
- Mirrored every type, codec, builder, constant (`AD_CLAIM_ID_MAX_LENGTH = 64`, `AD_REWARD_COOLDOWN_MS = 86_400_000`), `isValidClaimId` and error code in `src/frontend/src/multiplayer/protocol.ts`, plus `parseClientMessage`/`parseServerMessage`/`parsePlacement` handling. Both mirrors ship dark; no hub/repository/UI/session behavior was added.
- Tests cover the full matrix in both workspaces: claim-id 1/64 accepted and 0/65/typed rejected; reward lootboxes/keys non-negative integers and coins finite non-negative; canonical ISO acceptance and rejection of `11/28/2026`, date-only `2026-11-28`, `+01:00` offsets, overflowing dates, null/numeric/missing `serverTime`; exact encoded fresh-success and replay frames; defensive copies; placement with/without `adReward` (plus a byte-pinned account `welcome`); both new error codes.

## Decisions

- `adRewardState(lastClaimedAtMs, serverTimeMs)` follows plan § Backend (`adRewardState(lastClaimedAtMs, nowMs)`); `nextAvailableAt` is derived as `lastClaimedAtMs + AD_REWARD_COOLDOWN_MS`, `null` before the first claim. Both timestamps are emitted with `toISOString()`.
- Canonical ISO validation is a round-trip check (`Date.parse` not `NaN` and `new Date(time).toISOString() === value`), shared logic in each mirror. `null` is accepted only for `lastClaimedAt`/`nextAvailableAt`; `serverTime` and present `adReward`/reward objects are never nullable.
- `adRewardClaimedMessage` takes the `AdRewardClaimed` payload object (mirrors `lootboxOpenedMessage`) and re-validates through both codecs before copying; invalid payloads throw `TypeError` instead of reaching the wire.
- `claimAdRewardMessage` validates the id with the same 1–64 rule as the decoder; the backend reuses `isValidClaimId` from T1's `game/ads.ts`.
- No new dependency, no protocol version bump, no container/config change. Feature remains dark.

## Evidence

### Lint

```
$ npm run lint
> eslint .
(exit 0)
```

Note: two earlier runs failed on `src/frontend/src/ads/fake-provider.ts` (`'AdBreakStatus' is defined but never used`) while the T7 builder was mid-write; that file is outside T2's `files_owned`. Re-running `npx eslint src/frontend/src/ads/fake-provider.ts` after its write completed returned exit 0, and the final root run above is clean.

### Typecheck

```
$ npm run typecheck -w @cubeclicker/backend
> tsc --noEmit
(exit 0)

$ npm run typecheck -w @cubeclicker/frontend
> tsc --noEmit
(exit 0)
```

### Targeted tests

```
$ npm test -w @cubeclicker/backend -- src/game/protocol.test.ts
 ✓ src/game/protocol.test.ts (606 tests) 35ms
 Test Files  1 passed (1)
      Tests  606 passed (606)

$ npm test -w @cubeclicker/frontend -- src/multiplayer/protocol.test.ts
 ✓ src/multiplayer/protocol.test.ts (727 tests) 40ms
 Test Files  1 passed (1)
      Tests  727 passed (727)
```

### Coverage

```
$ npm run coverage -w @cubeclicker/backend -- --coverage.reportsDirectory=coverage-T2-backend
 Test Files  54 passed (54)
      Tests  2220 passed (2220)
All files          |   97.17 |    92.57 |    99.66 |   97.17 |
  protocol.ts      |   99.43 |    99.65 |   98.11 |   99.43 | 525-526,1264-1265
(exit 0)
```

Backend uncovered protocol lines are pre-existing behavior (`join` with an invalid `mode`; `purchaseUpgradeMessage`), not T2 code. No new feature exclusions; only the documented composition-root exclusions remain.

```
$ npm run coverage -w @cubeclicker/frontend -- --coverage.reportsDirectory=coverage-T2-frontend
 Test Files  87 passed (87)
      Tests  3017 passed (3017)
All files          |   96.42 |    96.87 |   98.65 |   96.42 |
  protocol.ts      |   94.35 |     97.7 |   96.36 |   94.35 | ...1926,1930-1941
(exit 0)
```

Frontend uncovered protocol lines are the pre-existing `rotateMessage`/`cubeRotatedMessage` overload arms, not T2 code. No new feature exclusions; only the documented composition-root exclusions remain.

Both workspaces clear the pinned ≥80% statements/branches/functions/lines thresholds.

### Test content / integration boundary

- Unit tier: the codecs and builders (`parseAdReward*`, `adRewardState`, `adRewardClaimedMessage`, copies) with injected fixtures.
- Integration tier: the real wire boundary — `parseClientMessage`, `parseServerMessage`, `encodeServerMessage`/`encodeClientMessage` and the `welcome`/`worldEntered` placement round-trip — in both workspaces.
- Fixtures are shared verbatim between the backend and frontend suites (same claim ids, rewards, ISO values, exact encoded frames), so the two mirrors are pinned in lockstep. All assertions use concrete expected values (`toStrictEqual`/`toEqual`/`toBe`/`toBeNull`/`toThrow`); no wildcard matchers, snapshots or assertion-free tests.

## Acceptance audit

- AC-14 → **met** (evidence: `src/backend/src/game/protocol.test.ts`, `src/frontend/src/multiplayer/protocol.test.ts`): client `claimAdReward` with 1–64 char id; server `adRewardClaimed` with `AdRewardState`; `Placement.adReward?`; canonical ISO-8601 UTC requirement (`new Date(value).toISOString() === value`, null only where the type allows); non-ISO (`11/28/2026`, date-only) → `bad_message`; reward lootboxes/keys non-negative integers, coins finite non-negative; `ad_cooldown`/`ad_unavailable` added with existing codes retained; both mirrors agree and pass parity fixtures.
- AC-15 (protocol half) → **met** (evidence: placement `adReward` tests + byte-pinned account `welcome`): protocol carries the optional state on `welcome`/`worldEntered`, copies it defensively, omits it for guest/flag-off placements, and the frontend decoder preserves absence vs. rejects invalid values. Runtime adoption on join/rejoin/reconnect is T6/T10 scope.
- T2 DoD “types/codecs/builders mirrored; fixtures cover success/replay/error/placement; both workspace gates green” → **met**.

## Notes / deviations

- No deviations from spec or plan.
- No out-of-scope edits: only the four `files_owned` files changed; `tasks.md`/`status.md` untouched; no commit or push performed (left for the orchestrator's batch commit).
- Transient shared-tree failures observed during verification (all outside T2 ownership, resolved by the owning tasks before the final runs): `src/backend/src/auth/economy-repository.ts` implementation race (T4) and `src/frontend/src/ads/fake-provider.ts` unused import (T7). Final lint/typecheck/test/coverage runs above are green.
- Coverage was run with the task-specific `--coverage.reportsDirectory` flags as requested; the workspace configs use the `text` reporter only, so no report directory is materialized (the pinned config is unchanged).
