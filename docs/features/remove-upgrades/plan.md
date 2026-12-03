---
feature: remove-upgrades
revision: 3
---
# Plan — Remove the Upgrades feature

## Architecture

### Current state (what is being removed)

Upgrades are a parallel account-authoritative economy layer:

- `game/upgrades.ts` (mirrored in the frontend) defines the catalog (`mini_cube_value`,
  `cube_value`, `speed_window`), costs, max levels, multipliers, and speed-window bonus.
- The hub loads upgrade levels into each account `Member`, uses them in explode/completion/idle
  credits, guards absolute upgrade snapshots with `upgradeRevisions`, and handles
  `purchaseUpgrade` by reloading, validating, conditionally debiting in SQL, and broadcasting
  `economyUpdate` + `upgradesUpdate`.
- `user_economy.upgrades` (JSONB, migration 003) stores levels; `economy_revision` (migration 007)
  orders both economy and purchase writes.
- The frontend engine holds an `upgrades` map, applies multipliers to optimistic earnings, adopts
  levels from `welcome`/`worldEntered`/`upgradesUpdate`, and exposes `purchaseUpgrade` (server
  round-trip for accounts, local debit for guests).
- `UpgradesPanel` renders the shop; `app.css`/`game-view.css` place and style it, including the
  support-link clearance band; `motion.ts` supplies the purchase pulse.
- Metrics label `purchaseUpgrade`, `upgradesUpdate`, and
  `cubeclicker_upgrade_revision_rejections_total` expose the feature.

### Post-removal state

There is one account-authoritative economy layer and no upgrade layer:

```
client click/complete ──► hub validates against the cube ──► creditWithRevision(coins, clicks, …)
        │                                                        │
        └── optimistic base coins in engine                      └── economyRevision guard
                                                                     │
                                              coalesced economyUpdate (250 ms) ──► all account tabs
```

`welcome` carries economy, customization, roster, activity, and leaderboard only. Earning uses the
base constants; idle accrual uses the base rate; the speed bonus uses `thresholdSeconds(gridSize)`.
No upgrade state exists in memory, on the wire, in the database, in metrics, or in the UI.

### State ownership

| Value | Owner after removal | Persistence |
| --- | --- | --- |
| Coins, clicks, faces, cubes | Backend hub + repository (accounts) | `user_economy` (unchanged columns) |
| Economy write order | `economy_revision` guard + coalescer | `user_economy.economy_revision` |
| Lootboxes, keys, parts, appearance | Backend hub + repository | `user_economy` (unchanged) |
| Upgrade levels | Nonexistent | Column dropped by migration 008 |
| Board/level/orientation | Hub in memory | None |
| Leaderboard/activity/presence | Hub in memory | None |

### Sequence overview

1. Remove backend runtime behavior (hub/protocol/economy/metrics) while the repository still
   compiles with its now-unused upgrade methods.
2. Remove repository upgrade methods, delete the now-unused catalog, and adjust repository/
   migration-007 tests.
3. Add migration 008, remove the column from the schema contract/schema.sql, update the contract
   parser and DB tests.
4. Remove the frontend TypeScript/React/UI component and engine/session/protocol state.
5. Remove the frontend CSS and its pinned guards, retaining the customization/support-link band.
6. Add the stale-frame smoke check and remove `upgradesUpdate` from the benchmark message list.
7. Documentation pass over live docs (including the deployment runbooks), with the feature-index
   row proposed to the orchestrator.
8. Full verification and scope audit.

Backend steps 1–3 are sequential; frontend steps 4–5 are sequential; the two tracks are disjoint
and may proceed in parallel until step 6.

### Deployed cutover (owner checkpoint Q-5)

The deployed order is **migrate (CI) → Render deploy → frontend deploy**; CI therefore applies
`008` while the old backend is still serving. The plan uses the maintenance/stop mitigation:
record a Neon PITR checkpoint, stop/suspend the Render backend, run the CI migration, deploy the
new backend, verify `/healthz`, deploy the frontend, resume traffic, and run the deployed smoke.
The old backend never serves against the dropped column; rollback is from the PITR checkpoint, not
a down migration. T7 writes this into `deployment.md`/`vercel-render-neon.md`; T8 audits it.

## Interfaces / contracts

### Wire protocol (end state)

- `ClientMessage` union: `join`, `rejoin`, `explode`, `cubeCompleted`, `rotate`, `openLootbox`,
  `equipPart`, `unequipPart`, `setAppearance`, `ping`, `leave`.
- `ServerMessage` union: `hello`, `welcome`, `worldEntered`, `memberJoined`, `memberLeft`,
  `activityEvent`, `leaderboardUpdate`, `cubeRotated`, `memberAppearance`, `miniCubeRemoved`,
  `miniCubesRemoved`, `levelAdvanced`, `stateSync`, `economyUpdate`, `customizationUpdate`,
  `lootboxOpened`, `error`, `pong`.
- `Placement`: `playerId`, `name`, `token`, `serverId`, `maxUsers`, `position`, `self`, `roster`,
  optional `activity`, optional `leaderboard`, `identity`, optional `economy`, optional
  `customization`. No `upgrades`.
- `ErrorCode`: `bad_message`, `not_joined`, `rate_limited`, `invalid_click`,
  `invalid_completion`, `resume_failed`, `account_unverified`, `not_authenticated`, `no_lootbox`,
  `no_key`, `unknown_part`, `not_owned`, `unknown_slot`.
- Removed frames are unknown frames: `parseClientMessage` and `parseServerMessage` return
  `{ ok: false, error: 'bad_message' }`; the hub answers an unknown client frame with
  `{"type":"error","code":"bad_message"}` and the frontend transport drops an undecodable server
  frame without closing.

### Engine and session

- `EngineSnapshot`/`OnlineEngineSnapshot` drop `upgrades`; `GameEngine`/`OnlineGameEngine` drop
  `adoptUpgrades`.
- `GameSession` drops `purchaseUpgrade`; no `upgradesUpdate` case; welcome/worldEntered adopt only
  economy and customization.
- Optimistic earning: `roundCoins(COINS_PER_MINI_CUBE)` per mini-cube;
  `roundCoins(COINS_PER_CUBE * (speedBonus ? 2 : 1))` per completion; speed bonus
  `cubeElapsedMs <= thresholdSeconds(gridSize) * 1000`.

### Backend helpers

- Delete `game/upgrades.ts` in the repository step, after its last consumer (the repository) drops
  the upgrade import.
- `economy.ts`:
  - remove `UpgradeState`/`miniCubeMultiplier` imports and `idleMultiplier`;
  - `idleCoins(elapsedMs: number): number` returns
    `roundCoins(Math.min(elapsedMs, IDLE_CAP_MS) / 1000 * IDLE_COINS_PER_SECOND)` (0 below
    `IDLE_MIN_AWAY_MS`).
- `hub.ts`:
  - `Member` drops `upgrades`; `GameHub.revisionStateForTesting()` returns only
    `{ economyRevisions: number }`;
  - join drops the upgrade snapshot read/fallback and calls `idleCoins(elapsed)`;
  - explode credits `roundCoins(COINS_PER_MINI_CUBE)`;
  - completion bonus is `elapsedMs <= thresholdSeconds(previousGridSize) * 1000` and credit is
    `roundCoins(COINS_PER_CUBE * (bonus ? 2 : 1))`;
  - delete `upgradesOfAccountMember`, `applyUpgradeSnapshot`, `broadcastUpgradesUpdate`,
    `handlePurchaseUpgrade`, the dispatch branch, and `upgradeRevisions` cleanup/accessor.

### Repository and database

- `EconomyRepository` drops `findUpgradesByUserId`, `findUpgradesSnapshot`, and `purchaseUpgrade`.
- In-memory `StoredRow` drops `upgrades`; every `store.set` copy is simplified. PG deletes
  `parseUpgrades` and the `purchaseUpgrade` SQL.
- Migration `008_drop_upgrades.sql`:

```sql
-- CubeClicker upgrades removal (PostgreSQL 16) — migration 008.
-- Drops the per-account upgrade levels added by migration 003. Idempotent.
ALTER TABLE user_economy DROP COLUMN IF EXISTS upgrades;
```

- `schema.sql` and `src/backend/src/db/schema-contract.ts` remove the `upgrades` column. The
  schema-contract test parser gains an `ALTER TABLE <table> DROP COLUMN IF EXISTS <column>` branch
  so the migration shape and the contract continue to compare exactly (unknown statements are
  currently ignored, which would otherwise hide the drop).
- `migration-008.test.ts` (new): static SQL assertions; PostgreSQL suite applies `001`–`007`,
  seeds a row, applies `008`, asserts the column is absent and all other values survive, re-runs
  the body for idempotency, and verifies a fresh full run ends without the column.
- `migration-007.test.ts`: its PG setup applies only `001`–`007` (explicitly excluding later
  migrations) and drops the upgrade repository assertions.

### Metrics

- `cubeclicker_ws_messages_received_total` labels drop `purchaseUpgrade`.
- `cubeclicker_ws_messages_encoded_total` and `cubeclicker_ws_frames_sent_total` labels drop
  `upgradesUpdate`.
- Delete `cubeclicker_upgrade_revision_rejections_total`.
- No other metric name or label changes; `/metrics` content type and route are unchanged.

### CSS/layout

- Remove every `.upgrades-panel`, `.upgrades-title`, `.upgrades-balance`, `.upgrade-row`,
  `.upgrade-pip`, `.upgrade-buy`, `--upgrade-green`, and `--motion-upgrade-pulse-ms` rule and
  every `.upgrades-panel` member of grouped selectors.
- Keep the shared Neon Forge frame/pseudo-element rules for the remaining surfaces.
- Keep the support-link 721–1024 px band and phone rules for `.customization-panel` and the
  announcement/toggle; remove only the upgrade-specific lifts. Keep the
  `main[data-customization-open='true']` rule only if it still has a target (it does not, so
  remove the whole rule).
- Update comments that name upgrades (file header, scrollbar/mobile/reduced-motion sections).

## File inventory

| Path | New/Edit/Delete | Purpose |
| --- | --- | --- |
| `src/backend/src/game/upgrades.ts` | Delete | Catalog and helpers |
| `src/backend/src/game/upgrades.test.ts` | Delete | Catalog suite |
| `src/backend/src/game/economy.ts` | Edit | Remove upgrade-based idle multiplier |
| `src/backend/src/game/economy.test.ts` | Edit | Base idle expectations |
| `src/backend/src/game/protocol.ts` | Edit | Remove upgrade frames/fields/codes |
| `src/backend/src/game/protocol.test.ts` | Edit | Removed-frame negatives |
| `src/backend/src/game/hub.ts` | Edit | Remove upgrade state, guards, handler, multipliers |
| `src/backend/src/game/hub.test.ts` | Edit | Base rewards, stale frame, two-tab sync |
| `src/backend/src/app.test.ts` | Edit | Integration stale frame, no-upgrade welcome/idle |
| `src/backend/src/auth/economy-repository.ts` | Edit | Remove upgrade persistence and methods |
| `src/backend/src/auth/economy-repository.test.ts` | Edit | Revision-only repository expectations |
| `src/backend/src/db/migrations/008_drop_upgrades.sql` | New | Drop column |
| `src/backend/src/db/migration-008.test.ts` | New | Drop/data-preservation contract |
| `src/backend/src/db/migration-007.test.ts` | Edit | Isolate 001–007 from 008; drop upgrade assertions |
| `src/backend/src/db/schema.sql` | Edit | Remove column |
| `src/backend/src/db/schema-contract.ts` | Edit | Remove required column |
| `src/backend/src/db/schema-contract.test.ts` | Edit | Contract/parser/expectations |
| `src/backend/src/db/schema-bootstrap-postgres.test.ts` | Edit | Post-drop column expectations |
| `src/backend/src/db/migrate-runner.test.ts` | Edit | Add 008 to committed list |
| `src/backend/src/db/migrate-cli.test.ts` | Edit | Add 008 to committed list |
| `src/backend/src/observability/metrics.ts` | Edit | Remove upgrade labels/metric |
| `src/backend/src/observability/metrics.test.ts` | Edit | Exact metric output |
| `src/frontend/src/App.tsx` | Edit | Remove panel mount |
| `src/frontend/src/App.test.tsx` | Edit | Remove panel markup/heading/pulse/fake |
| `src/frontend/src/game/upgrades.ts` | Delete | Catalog/helpers |
| `src/frontend/src/game/upgrades.test.ts` | Delete | Catalog suite |
| `src/frontend/src/game/types.ts` | Edit | Remove `UpgradeState` |
| `src/frontend/src/game/engine.ts` | Edit | Base rewards; no upgrade state |
| `src/frontend/src/game/engine.test.ts` | Edit | Base reward/boundary/snapshot tests |
| `src/frontend/src/game/session.ts` | Edit | Remove purchase/adoption |
| `src/frontend/src/game/session.test.ts` | Edit | No-purchase/no-upgrade expectations |
| `src/frontend/src/game/motion.ts` | Edit | Remove `upgradePulseMs` |
| `src/frontend/src/game/motion.test.ts` | Edit | Exact motion object |
| `src/frontend/src/multiplayer/protocol.ts` | Edit | Remove frames/fields/codes |
| `src/frontend/src/multiplayer/protocol.test.ts` | Edit | Removed-frame negatives |
| `src/frontend/src/ui/UpgradesPanel.tsx` | Delete | Panel component |
| `src/frontend/src/ui/UpgradesPanel.test.tsx` | Delete | Panel suite |
| `src/frontend/src/ui/icons.tsx` | Edit | Remove four upgrade icons |
| `src/frontend/src/ui/icons.test.tsx` | Edit | Updated enumeration |
| `src/frontend/src/ui/app.css` | Edit | Remove upgrade rules/group members |
| `src/frontend/src/ui/app.css.test.ts` | Edit | Updated CSS guards |
| `src/frontend/src/ui/game-view.css` | Edit | Remove upgrade rules; keep customization band |
| `src/frontend/src/ui/game-view.css.test.ts` | Edit | Updated CSS guards and eight-token mirror |
| `src/frontend/src/ui/theme.ts` | Edit | Remove `UPGRADE_GREEN`; eight-token wording |
| `src/frontend/src/ui/theme.test.ts` | Edit | Remove import and three assertions; eight-token wording |
| `src/frontend/src/render/scene.ts` | Edit | Remove the stale upgrades-panel rationale comment |
| `tests/e2e/smoke.mjs` | Edit | Stale-frame/no-upgrade-frame check |
| `tests/bench/realtime-broadcast.mjs` | Edit | Remove `upgradesUpdate` type |
| `docs/product/glossary.md` | Edit | Remove upgrade terms; correct the `points` definition |
| `docs/product/vision.md` | Edit | Post-removal loop |
| `docs/architecture/realtime.md` | Edit | Post-removal real-time contract |
| `docs/architecture/observability.md` | Edit | Post-removal metric lists |
| `docs/architecture/frontend-rendering.md` | Edit | Remove panel layer/band references |
| `docs/architecture/deployment.md` | Edit | Preserve seven-at-provisioning, state current eight; destructive-drop exception; PITR/maintenance cutover/rollback |
| `docs/architecture/vercel-render-neon.md` | Edit | Preserve seven-at-provisioning, state current eight and future re-provisioning eight; destructive-drop exception; PITR/maintenance cutover/rollback |
| `docs/features/README.md` | Orchestrator-only historical ledger | Exempt from AC-16; orchestrator updates the three upgrade rows and this row |

No change: `README.md`, `docs/architecture/stack.md`, `containerization.md`, `compose.yaml`,
`compose.smoke.yaml`, `src/frontend/vercel.json`, `.github/workflows/deploy.yml`, Dockerfiles,
`render.yaml`, all `package.json`/lockfile files, `src/backend/src/db/migrations/005_spaceship_customization.sql`,
`src/backend/src/db/migration-006.test.ts`, `status.md`, reviews, build logs, historical feature
artifacts.

## Key decisions

| # | Decision | Rationale | Alternatives considered |
| --- | --- | --- | --- |
| 1 | Keep migration 003 and add forward migration 008 to drop the column, as the single owner-approved exception to the add-only migration policy | Applied migrations are immutable history; forward-only is the existing runner's model; Q-1 records the destructive exception in the deployment docs | Edit 003 (rewrites applied history; rejected); leave the column dormant (not complete removal) |
| 2 | Drop only the `upgrades` column; preserve coins/stats/customization and give no refund | Removal request; coin balances are real progress and other columns serve shipped features | Refund spent coins (new economy rule, not requested); convert levels to coins (replacement mechanic) |
| 3 | Remove upgrade error codes instead of deprecating them | The server never emits them after removal; dead union values invite accidental reuse | Keep one release (wire clutter, no benefit; stale clients receive `bad_message` anyway) |
| 4 | Treat stale `purchaseUpgrade` as `bad_message`; no shim | The codec already rejects unknown frames; no write/broadcast path; old clients ignore the error | Keep a silent no-op handler (dead code, hides stale clients); protocol version bump (unnecessary) |
| 5 | Remove the panel and all upgrade CSS, but keep the support-link clearance band for customization | The band still protects the remaining always-visible corner panel/toggle; removal-only scope | Delete the band (could overlap the hangar on tablet); redesign bottom corners (out of scope) |
| 6 | Keep historical feature artifacts unchanged | They document accepted past work; rewriting history is not part of the request | Delete/archive history (loses traceability) |
| 7 | Remove the upgrade revision guard and its metric; keep the economy revision guard | Upgrade snapshots no longer exist; economy ordering still matters | Keep the guard (dead state and metric) |
| 8 | Update the schema-contract test parser to understand DROP COLUMN | The test compares migration shape to the contract; ignoring DROP would silently leave a phantom column | Exclude 008 from the shape test (weakens the contract) |
| 9 | No dependency, container-configuration, or deployable-target change; the deployed cutover adds a PITR checkpoint and maintenance/stop window (Q-5) | Removal compiles from existing modules; migration rides the existing startup path; stopping the old backend eliminates the CI-before-Render schema window | New tooling for a deletion (unnecessary risk); two-phase schema (would keep upgrade code alive); accepted error window (default rejected) |
| 10 | Keep base constants and idle semantics exactly as pre-upgrade | The feature being removed is upgrades, not the coin economy | Rebalance rewards (out of scope) |
| 11 | Keep the eight-token theme/CSS mirror by deleting `UPGRADE_GREEN` and `--upgrade-green` together | The TypeScript constant and CSS token are one pair; deleting only one leaves dead code or a broken guard | Keep `UPGRADE_GREEN` as an unused colour (dead upgrade code) |

## Risks & mitigations

- **Destructive migration / rollback** → `008` is irreversible; the deployed cutover records a
  Neon PITR checkpoint and stops the Render backend before CI applies it. Rollback to old code
  requires that checkpoint (or restoring the column); apply only after the build gate, and the
  migration runner wraps it in a transaction and records it.
- **CI-before-Render schema window** → documented order is migrate (CI) → Render deploy → frontend;
  the old backend would query the dropped column. Mitigation: Q-5 maintenance/stop window plus
  PITR, not a brief-error window; T7 updates the deployment runbooks and AC-17 records it.
- **Missed upgrade reference** → final production-code grep for the pinned identifiers plus
  `git diff --name-only` scope check in T8; compile/typecheck surfaces type references.
- **Stale client confusion** → explicit `bad_message` contract, smoke check, and docs; old tabs
  remain playable with base earning after reload.
- **CSS grouped-selector collateral** → remove only `.upgrades-panel` members and run the exact
  CSS guard suite; manually inspect 1280×720, 768×1024, 375×667 with the hangar open/closed.
- **Migration-007 test picks up 008** → its PG setup must pass an explicit `001`–`007` list
  (never "all except 007") so the drop cannot land before its revision assertions.
- **Schema-contract parser silently ignores DROP** → add the DROP branch and a negative assertion
  that the migrated shape has no `upgrades` column.
- **Coverage drops after deleting modules** → deletion raises the remaining ratio; do not add
  exclusions; run per-workspace coverage at every behavior task.
- **Documentation drift** → per-document case-insensitive `upgrad` audits over
  `glossary.md`, `vision.md`, `frontend-rendering.md`, and `realtime.md`, plus feature-term
  negatives over all live docs; the existing docs link test
  (`src/frontend/src/docs/links.test.ts`) runs too.
- **Deployment-doc drift** → T7 preserves the historical seven-at-provisioning statements, states
  the current set is eight, updates the future re-provisioning step to eight, and pins both
  `forward-only and add-only` occurrences in `vercel-render-neon.md`; T8 repeats per-occurrence
  checks and reviews the diff.
- **Smoke runtime unavailable on the host** → record the exact limitation and use the documented
  `--no-deps`/prebuilt equivalent only if the project's existing smoke recipe allows it; the
  containerized run is the required proof when Podman is available.

## Verification approach

1. **Before edits:** record the baseline `npm run coverage` and the pinned greps.
2. **Per backend task:** `npm run lint`, `npm run typecheck`,
   `npm run coverage -w @cubeclicker/backend`; the DB task also runs `npm run build -w
   @cubeclicker/backend` and the migration-008 PG suite when a runtime exists.
3. **Per frontend task:** `npm run lint`, `npm run typecheck`,
   `npm run coverage -w @cubeclicker/frontend`, `npm run build -w @cubeclicker/frontend`.
4. **Protocol proof:** `npm run smoke` after backend/frontend removal, asserting the stale
   `purchaseUpgrade` frame, no `upgradesUpdate`, health, WebSocket, and migrated boot.
5. **Final gate:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`,
   `npm run build`, `npm run smoke`; production greps; the per-document `upgrad` audit; and
   `git diff --name-only` for container, dependency, historical-artifact,
   `docs/features/README.md`, and `status.md`/review/build-log paths.
6. **Docs:** preserve historical seven-at-provisioning, state current eight and future
   re-provisioning eight, pin the add-only exception and Q-5 cutover wording per occurrence in both
   deployment docs, run the docs link test, and record the proposed feature-index reconciliation.

## Open questions

See `spec.md` § Open questions (Q-1 destructive cleanup owner checkpoint, Q-2 historical docs,
Q-3 error codes, Q-4 support-link band, Q-5 deployed cutover owner checkpoint). Q-1 is confirmed
before T3 writes/applies the migration; Q-5 is confirmed before the deployed cutover and changes
only T7/AC-17 wording if the brief-error alternative is chosen.
