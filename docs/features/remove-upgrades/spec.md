---
feature: remove-upgrades
revision: 3
status: draft
created: 2026-12-03
updated: 2026-12-03
---
# Spec — Remove the Upgrades feature

## Summary

Remove the Upgrades feature from CubeClicker completely: the upgrade catalog and multipliers, the
server-side purchase path and upgrade persistence, the `upgrades` wire fields and messages, the
Upgrades panel and its CSS, the upgrade-related metrics, and every live documentation claim that
upgrades exist. The request is removal only ("Let's remove Upgrades feature, I don't like it"); no
replacement progression mechanic is introduced. Clicking, coins, idle accrual, the speed bonus,
leaderboards, presence/multiplayer sync, customization, authentication, and the container/deploy
paths must keep working exactly as before, with earning reverted to the accepted base economy
(0.10 per mini-cube, 5 per cube, ×2 speed bonus, `gridSize * 5` second window, 0.01 idle coins per
second).

Upgrade levels are persisted today in `user_economy.upgrades` (migration `003_upgrades.sql`). The
end state drops that column with a new forward migration `008_drop_upgrades.sql`; historical
migrations and accepted feature artifacts stay untouched as history. Coins already spent on
upgrades are not refunded, and upgrade levels are not migrated into anything.

The branch `feat/remove-upgrades` already exists (created from `main@5385620`); this feature only
plans and builds on it. It creates no new branch.

## User stories

- As a player, I want the game HUD and wire protocol free of the upgrade shop, so the feature I
  dislike is actually gone rather than hidden.
- As an account holder, I want my coins, clicks, cubes, lootboxes, keys, parts, appearance, and
  presence to keep working across tabs and reconnects after upgrades are removed.
- As an operator, I want the database cleanup and the deploy/rollback consequences stated up front,
  so removing the feature does not silently corrupt account data or break the container path.
- As a maintainer, I want no dead upgrade code, schema, protocol frame, metric label, or live doc
  claim left behind, so the feature cannot reappear by accident.

## Exact end state

After this feature:

- No upgrade catalog, cost formula, level map, multiplier helper, purchase handler, upgrade
  revision guard, upgrade broadcast, or upgrade error code exists in either workspace.
- `ClientMessage` has no `purchaseUpgrade`; `ServerMessage` has no `upgradesUpdate`;
  `welcome`/`worldEntered`/`Placement` have no `upgrades` field; the frontend engine snapshot has
  no `upgrades` field.
- The accepted base economy is authoritative again: mini-cube credit `0.10`, cube credit `5`
  (doubled to `10` by the speed bonus), speed window `thresholdSeconds(gridSize) = gridSize * 5`
  seconds inclusive, idle accrual `0.01` coins per away second with the existing 60 s minimum and
  8 h cap, unmultiplied.
- `user_economy.upgrades` does not exist after all migrations run; `schema.sql` and the schema
  contract do not declare it; the repository exposes no upgrade read/write methods.
- The frontend renders no Upgrades panel, no upgrade heading, no buy control, and no upgrade CSS
  selector; the bottom-right region is simply free.
- `/metrics` has no `purchaseUpgrade`/`upgradesUpdate` labels and no
  `cubeclicker_upgrade_revision_rejections_total` metric.
- Live docs describe the post-removal game; historical feature artifacts remain unchanged.

## Acceptance criteria

Verification notes: "backend" = `src/backend`, "frontend" = `src/frontend`. Evidence per AC is a
test asserting concrete values, a command, or an observable step. Commands are from `AGENTS.md`;
workspace-scoped coverage is the pre-gate form of `npm run coverage`. No wildcard matchers, no
snapshot-only tests, no assertion-free tests.

### Removal completeness

- **AC-1 — Upgrade domain code is gone.** `src/backend/src/game/upgrades.ts`,
  `src/frontend/src/game/upgrades.ts`, and their colocated tests do not exist. A production-code
  grep
  `rg -n "UPGRADE_CATALOG|UPGRADE_IDS|upgradeCost|upgradeLevel|miniCubeMultiplier|cubeMultiplier|speedWindowSeconds|UpgradeState|adoptUpgrades|upgradePulseMs|UpgradeClickIcon|UpgradeCubeIcon|UpgradeSpeedIcon|DiamondIcon|UPGRADE_GREEN" src --glob '!*.test.ts' --glob '!*.test.tsx'`
  returns zero matches. Evidence: file absence plus the grep at the final gate.
- **AC-2 — Upgrade UI and CSS are gone.** No `UpgradesPanel` module exists; a production-code grep
  `rg -n "UpgradesPanel|upgrades-panel|upgrades-title|upgrades-balance|upgrade-row|upgrade-pip|upgrade-buy|data-affordable|data-purchased|data-filled|--upgrade-green|--motion-upgrade-pulse-ms" src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx'`
  returns zero matches. Rendering the welcomed app yields `queryByRole('heading', { name: 'Upgrades' }) === null`,
  `document.querySelector('.upgrades-panel') === null`, and no button with accessible name
  `Buy`. Evidence: `App.test.tsx`, `app.css.test.ts`, `game-view.css.test.ts`.
- **AC-3 — Upgrade wire contract is gone.** In both workspaces, `ClientMessage` has no
  `purchaseUpgrade`, `ServerMessage` has no `upgradesUpdate`, `Placement`/`welcome`/`worldEntered`
  have no `upgrades`, and `ErrorCode` has no `insufficient_funds`, `unknown_upgrade`, or
  `max_level`. Codec tests assert `parseClientMessage('{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}')`
  equals `{ ok: false, error: 'bad_message' }` and
  `parseServerMessage('{"type":"upgradesUpdate","upgrades":{}}')` equals
  `{ ok: false, error: 'bad_message' }`. Evidence: `protocol.test.ts` in both workspaces.
- **AC-4 — Stale `purchaseUpgrade` frames are inert.** A joined account connection with 100 seeded
  coins and a `last_seen_at` pinned to the hub clock (0 elapsed, so the join applies no idle credit)
  sending `{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}` receives exactly one
  `{"type":"error","code":"bad_message"}` and nothing else; the stored economy still reads
  `{ coins: 100, clicks: 0, facesDestroyed: 0, cubesDestroyed: 0 }`, no
  `economyUpdate`/`upgradesUpdate` is sent, member state is unchanged, and the received-frame
  metric counts the frame under `type="invalid"` with no `purchaseUpgrade` label in the metric
  definition. Evidence: `app.test.ts` integration test, `metrics.test.ts`, and the containerized
  smoke check (guest variant).
- **AC-5 — Mini-cube rewards use the base economy.** An accepted mini-cube click credits exactly
  `roundCoins(COINS_PER_MINI_CUBE)` = `0.10` to an account (incrementing `clicks` by 1) with no
  upgrade input. Evidence: `hub.test.ts` and `engine.test.ts` with the concrete `0.1` value.
- **AC-6 — Cube rewards use the base economy.** A completion credits exactly `5` without the
  speed bonus and exactly `10` with it, with no upgrade input. Evidence: `hub.test.ts`,
  `engine.test.ts`.
- **AC-7 — The speed window uses the base economy.** The speed bonus applies exactly when
  `elapsedMs <= thresholdSeconds(gridSize) * 1000` (for grid 3: `15,000` ms qualifies, `15,001` ms
  does not), with no upgrade input. Evidence: `hub.test.ts`, `engine.test.ts`.
- **AC-8 — Idle accrual is preserved and unmultiplied.** `idleCoins(elapsedMs)` returns `0` below
  `60_000` ms, `0.6` at `60_000` ms, `1.2` at `120_000` ms, `288` at `IDLE_CAP_MS` (8 h), and `288`
  beyond the cap; a join with `last_seen_at` 120 s old and 5 coins returns `economyUpdate`/`welcome`
  coins `6.2`. The function takes no upgrade argument and `idleMultiplier` no longer exists.
  Evidence: `economy.test.ts`, `app.test.ts`.
- **AC-9 — Persisted upgrade state is removed without touching other columns.** After migrations
  `001`–`008` run, `information_schema.columns` has no `user_economy.upgrades` row; `schema.sql`
  and `REQUIRED_TABLES` declare no `upgrades` column. A row seeded before `008` with `coins =
  3.25`, `clicks = 9`, `faces_destroyed = 4`, `cubes_destroyed = 2`, `economy_revision = 1`,
  `lootboxes = 2`, `keys = 3`, `parts = {"wings-silver":1}`, `appearance =
  {"wings":"wings-silver"}`, `last_seen_at = 2026-01-01T00:00:00Z`, and `upgrades =
  {"mini_cube_value":2}` keeps every listed value unchanged after `008` and has no upgrade data
  (no refund; coins stay `3.25`).
  Migration `008` is idempotent when its body is re-run. Evidence: `migration-008.test.ts`
  (static assertions always; PostgreSQL contract when a container runtime is available, per the
  existing `dbDescribe` pattern), `schema-contract.test.ts`, `schema-bootstrap-postgres.test.ts`.
- **AC-10 — Repository keeps economy revision semantics without upgrade methods.** `EconomyRepository`
  has no `findUpgradesByUserId`, `findUpgradesSnapshot`, or `purchaseUpgrade`; `creditWithRevision`
  still performs one atomic write that returns absolute totals and revisions `1` then `2` for two
  credits, and `findEconomySnapshot` reads that same revision. Evidence:
  `economy-repository.test.ts`, `migration-007.test.ts` (adjusted).
- **AC-11 — Multi-tab economy sync is preserved and no upgrade frame exists.** Two joined
  connections of one account receive one byte-identical coalesced `economyUpdate` carrying the
  accepted click's absolute totals (`coins: 0.10`, `clicks: 1`) and zero `upgradesUpdate` frames are
  encoded or sent; the encoded/frames-sent metric label lists contain no `upgradesUpdate`.
  Evidence: `hub.test.ts` two-connection case, `metrics.test.ts`.
- **AC-12 — Reconnect resynchronizes without upgrades.** Rejoining an account delivers a `welcome`
  whose `economy` is authoritative and which has no `upgrades` property (`'upgrades' in welcome` is
  `false`); the frontend engine snapshot has no `upgrades` property
  (`'upgrades' in session.getSnapshot()` is `false`) and subsequent credits use the base formulas.
  Evidence: `hub.test.ts`, `session.test.ts`, `engine.test.ts`.

### Preservation of unrelated gameplay

- **AC-13 — Unaffected gameplay suites stay green.** Clicking and removal batching, rotation,
  level completion/travel, leaderboard, activity feed, presence/explicit leave, customization and
  lootbox flow, and authentication tests pass unchanged except for upgrade-specific deletions; the
  full `npm test` run passes. The welcomed shell still renders the HUD, activity feed, leaderboard,
  users panel, hangar toggle/panel, and optional support link. Evidence: full test run plus
  `App.test.tsx`.
- **AC-14 — Responsive layout stays coherent after the panel removal.** CSS guards assert the
  customization panel's base `bottom: calc(4rem + env(safe-area-inset-bottom, 0px))`, the
  721–1024 px support-link band (`support-link` 5rem, announcement 1.5rem, customization
  `8.5rem` with `max-height: calc(60vh - 4.5rem)`), and the phone band customization rule
  (`8.5rem`, `max-height: calc(45vh - 3.5rem)`), while no `.upgrades-panel` rule or
  `main[data-customization-open='true'] .upgrades-panel` hide rule remains. Evidence:
  `app.css.test.ts`, `game-view.css.test.ts`.

### Operations, docs, and gates

- **AC-15 — Metrics match the removal.** `/metrics` contains no `purchaseUpgrade`/`upgradesUpdate`
  label and no `cubeclicker_upgrade_revision_rejections_total`; the received/encoded/frames-sent
  label lists are exactly the post-removal catalog. Evidence: `metrics.test.ts`.
- **AC-16 — Live documentation matches the removal.** `docs/architecture/observability.md`,
  `docs/architecture/realtime.md`, `docs/architecture/frontend-rendering.md`,
  `docs/product/glossary.md`, `docs/product/vision.md`,
  `docs/architecture/deployment.md`, and `docs/architecture/vercel-render-neon.md` describe the
  post-removal behavior and the eight-migration state; the historical "seven at provisioning"
  statements stay accurate, the current migration set is stated as eight, and the future
  re-provisioning step applies eight. No live doc describes an upgrade shop, upgrade levels,
  upgrade multiplier, or purchase frame, apart from the recorded destructive-drop exception naming
  the dormant upgrade column. The deployment docs record the owner-approved destructive-drop
  exception to the add-only policy and the maintenance/PITR cutover: pre-migration Neon
  PITR/branch checkpoint, stop/suspend the Render backend before the CI migration, no old backend
  serves against the dropped column, then resume traffic and run the deployed smoke.
  `docs/features/README.md` is a historical ledger exempt from this audit; the orchestrator will
  update the three upgrade rows (`spending-upgrades`, `upgrades-panel-bottom-right`,
  `upgrades-buy-icon`) at acceptance.
  Historical artifacts under `docs/features/spending-upgrades/`,
  `docs/features/upgrades-panel-bottom-right/`, and `docs/features/upgrades-buy-icon/` are
  unchanged (`git diff --name-only -- <those paths>` is empty). Evidence: final audit and the
  documentation diff.
- **AC-17 — Container path is unchanged; the deployed cutover is maintenance-gated and proves the
  protocol end to end.** No compose, Dockerfile, port, environment-variable, healthcheck, deployable-target,
  frontend Vercel configuration, or deploy-workflow change exists
  (`git diff --name-only -- compose.yaml compose.smoke.yaml src/backend/Dockerfile src/frontend/Dockerfile src/frontend/vercel.json .github/workflows/deploy.yml render.yaml` is empty).
  The backend container still answers `GET /healthz` with `{"status":"ok"}`, serves `GET /ws`, and
  applies `001`–`008` on boot before listening. The deployed order is documented as **migrate
  (CI) → Render deploy → frontend deploy**; because CI applies `008` before the old backend is
  replaced, the runbook requires a pre-migration Neon PITR/backup checkpoint and a
  maintenance/stop window on the Render backend before the CI migration, then the Render deploy,
  frontend deploy, and deployed smoke after traffic resumes (Q-5 owner checkpoint; no old backend
  serves against the dropped column). `npm run smoke` passes, including a check that a joined
  smoke client's `purchaseUpgrade` frame yields `error bad_message` and no `upgradesUpdate` on
  either client.
- **AC-18 — Coverage gate.** `npm run coverage` meets ≥ 80% statements, branches, functions, and
  lines in both workspaces, with the removed modules excluded only by deletion (no coverage
  exclusions added). Evidence: coverage report at the final gate.
- **AC-19 — No dependency changes.** `package.json`, `package-lock.json`,
  `src/backend/package.json`, and `src/frontend/package.json` are unchanged
  (`git diff --name-only -- package.json package-lock.json src/backend/package.json src/frontend/package.json`
  is empty).

## Inventory (verified in the working tree)

This is the completeness baseline for the reviewer. "Delete" means remove the file; "Edit" means
remove upgrade behavior from it; "Keep" means no change is expected.

### Backend production

| Path | Action | Upgrade surface |
| --- | --- | --- |
| `src/backend/src/game/upgrades.ts` | Delete | Catalog, costs, levels, multipliers, `UpgradeState` |
| `src/backend/src/game/economy.ts` | Edit | `idleMultiplier` / `idleCoins` upgrade parameter and imports |
| `src/backend/src/game/protocol.ts` | Edit | `ErrorCode` upgrade codes, `purchaseUpgrade`, `upgradesUpdate`, `Placement.upgrades`, welcome/worldEntered fields, parse cases, builders, copy helper |
| `src/backend/src/game/hub.ts` | Edit | Imports, `Member.upgrades`, `upgradeRevisions`, join load/fallback, idle argument, mini-cube/cube multipliers, speed window, `applyUpgradeSnapshot`, `broadcastUpgradesUpdate`, `handlePurchaseUpgrade`, dispatch, close cleanup, test accessor |
| `src/backend/src/auth/economy-repository.ts` | Edit | Upgrade imports, interface methods, `StoredRow.upgrades`, row copies, `parseUpgrades`, purchase SQL |
| `src/backend/src/db/migrations/003_upgrades.sql` | Keep | Historical migration; never edit an applied migration |
| `src/backend/src/db/migrations/005_spaceship_customization.sql` | Keep | Historical comment "mirrors the upgrades pattern"; immutable history, no behavior |
| `src/backend/src/db/migrations/008_drop_upgrades.sql` | New | `ALTER TABLE user_economy DROP COLUMN IF EXISTS upgrades;` |
| `src/backend/src/db/schema.sql` | Edit | `upgrades JSONB NOT NULL DEFAULT '{}'::jsonb` |
| `src/backend/src/db/schema-contract.ts` | Edit | `upgrades` required column and DDL |
| `src/backend/src/observability/metrics.ts` | Edit | `purchaseUpgrade` label, two `upgradesUpdate` labels, upgrade rejection metric |
| `src/backend/src/app.ts` | Keep | Constructs the repository only |

### Backend tests

| Path | Action | Upgrade surface |
| --- | --- | --- |
| `src/backend/src/game/upgrades.test.ts` | Delete | Catalog/helper suite |
| `src/backend/src/game/economy.test.ts` | Edit | Idle upgrade multiplier cases |
| `src/backend/src/game/protocol.test.ts` | Edit | Purchase/upgrade codecs; add removed-frame negatives |
| `src/backend/src/game/hub.test.ts` | Edit | Deferred purchase repo, purchase/revision/multiplier tests, stale-frame test |
| `src/backend/src/app.test.ts` | Edit | Spending-upgrades integration block, idle-with-upgrades test |
| `src/backend/src/auth/economy-repository.test.ts` | Edit | Both upgrade describe blocks and revision wrappers |
| `src/backend/src/db/migration-007.test.ts` | Edit | Excludes 008 from its stage; removes upgrade assertions |
| `src/backend/src/db/migration-006.test.ts` | Keep | Historical `PREVIOUS_MIGRATIONS` list includes `003_upgrades.sql`; immutable test history |
| `src/backend/src/db/migration-008.test.ts` | New | Drop-column contract and data-preservation proof |
| `src/backend/src/db/migrate-runner.test.ts` | Edit | Committed migration list |
| `src/backend/src/db/migrate-cli.test.ts` | Edit | Committed migration list |
| `src/backend/src/db/schema-contract.test.ts` | Edit | Column expectations; parser support for `DROP COLUMN IF EXISTS` |
| `src/backend/src/db/schema-bootstrap-postgres.test.ts` | Edit | `user_economy.upgrades` column and insert expectations |
| `src/backend/src/observability/metrics.test.ts` | Edit | Label lists and metric output |

### Frontend production

| Path | Action | Upgrade surface |
| --- | --- | --- |
| `src/frontend/src/App.tsx` | Edit | `UpgradesPanel` import/mount and `onPurchase` |
| `src/frontend/src/game/upgrades.ts` | Delete | Catalog/helpers/`UpgradeState` re-export |
| `src/frontend/src/game/types.ts` | Edit | `UpgradeState` |
| `src/frontend/src/game/engine.ts` | Edit | Multiplier imports, snapshot field, `adoptUpgrades`, reward/speed-window math |
| `src/frontend/src/game/session.ts` | Edit | `purchaseUpgrade`, welcome/worldEntered adoption, `upgradesUpdate` handler, guest purchase |
| `src/frontend/src/multiplayer/protocol.ts` | Edit | Error codes, client/server/placement fields, parse cases, builders, `parseUpgradeState` |
| `src/frontend/src/ui/UpgradesPanel.tsx` | Delete | Panel component |
| `src/frontend/src/ui/icons.tsx` | Edit | `DiamondIcon`, `UpgradeClickIcon`, `UpgradeCubeIcon`, `UpgradeSpeedIcon` |
| `src/frontend/src/ui/app.css` | Edit | Frame/pseudo-element/typography/CTA groups, placement, buy glyph |
| `src/frontend/src/ui/game-view.css` | Edit | Upgrade variables, z-index group, icon rule, full upgrade block, band lifts, focus ring, scrollbar group, mobile rules, reduced-motion lists |
| `src/frontend/src/ui/theme.ts` | Edit | `UPGRADE_GREEN` constant and the token-count comment (nine → eight) |
| `src/frontend/src/game/motion.ts` | Edit | `upgradePulseMs` |
| `src/frontend/src/render/scene.ts` | Edit | `COSMIC_ANCHOR_OFFSET_Y` comment citing the bottom-right upgrades panel |

### Frontend tests

| Path | Action | Upgrade surface |
| --- | --- | --- |
| `src/frontend/src/App.test.tsx` | Edit | Upgrade icon/markup fixtures, shell golden string, heading/aria/pulse tests, `purchaseUpgrade` fakes |
| `src/frontend/src/game/upgrades.test.ts` | Delete | Catalog/helper suite |
| `src/frontend/src/game/engine.test.ts` | Edit | Upgrade describe and multiplier imports |
| `src/frontend/src/game/session.test.ts` | Edit | Upgrade adoptions and purchase wiring |
| `src/frontend/src/multiplayer/protocol.test.ts` | Edit | Purchase/upgrade codecs; add removed-frame negatives |
| `src/frontend/src/ui/UpgradesPanel.test.tsx` | Delete | Panel suite |
| `src/frontend/src/ui/icons.test.tsx` | Edit | Icon enumeration |
| `src/frontend/src/ui/app.css.test.ts` | Edit | Upgrade selectors/declarations |
| `src/frontend/src/ui/game-view.css.test.ts` | Edit | Upgrade rules, band derivations, eight-token list, scrollbar/reduced-motion lists |
| `src/frontend/src/ui/theme.test.ts` | Edit | `UPGRADE_GREEN` import and three assertions; eight-token wording |
| `src/frontend/src/game/motion.test.ts` | Edit | `upgradePulseMs` |

### Cross-service and docs

| Path | Action | Upgrade surface |
| --- | --- | --- |
| `tests/bench/realtime-broadcast.mjs` | Edit | `SERVER_MESSAGE_TYPES` includes `upgradesUpdate` |
| `tests/e2e/smoke.mjs` | Edit | Add the stale `purchaseUpgrade` → `bad_message` / no-upgrade-frame check |
| `docs/product/glossary.md` | Edit | `points` definition/example; `upgrade`/`upgrades` entries; appearance privacy sentence |
| `docs/product/vision.md` | Edit | Core loop "spend points on upgrades" |
| `docs/architecture/realtime.md` | Edit | Economy coalescing guards, reconnect snapshot, fast-clear predicate, leaderboard privacy/clipping, appearance privacy |
| `docs/architecture/observability.md` | Edit | Received/encoded label lists and upgrade rejection metric row |
| `docs/architecture/frontend-rendering.md` | Edit | Panel layer table and support-link band description |
| `docs/architecture/deployment.md` | Edit | Eight-migration count, destructive-drop policy exception, maintenance/PITR cutover/rollback wording |
| `docs/architecture/vercel-render-neon.md` | Edit | Eight-migration counts, destructive-drop policy exception, maintenance/PITR cutover/rollback wording |
| `docs/features/README.md` | Orchestrator-owned historical ledger | Exempt from AC-16; orchestrator updates the three upgrade rows and the `remove-upgrades` row; builder does not edit it |
| Historical feature artifacts | Keep | `docs/features/spending-upgrades/**`, `upgrades-panel-bottom-right/**`, `upgrades-buy-icon/**`, prior build logs/reviews, `docs/features/project-glossary/plan.md`, `.opencode` skill examples |

No `README.md`, `docs/architecture/stack.md`, or `containerization.md` change is expected: their
"upgrade" occurrences mean the WebSocket upgrade. `deployment.md`/`vercel-render-neon.md` change
only for migration count/policy and cutover wording.

## Non-goals

- No replacement progression, prestige, shop, currency sink, or new earning mechanic.
- No refund of coins spent on upgrades; no conversion of upgrade levels into coins, stats, or
  cosmetic items.
- No redesign of the HUD, bottom-right area, hangar, leaderboard, feed, presence, auth, or deploy
  pipeline beyond deleting upgrade surfaces.
- No change to coin amounts, speed-bonus rules, idle-accrual constants, or stats semantics other
  than removing the upgrade multipliers.
- No wire protocol version bump; no compatibility shim that keeps `purchaseUpgrade` or
  `upgradesUpdate` alive.
- No deletion of historical migrations or accepted feature artifacts.
- No dependency, `.env*`, compose, Dockerfile, or deployment-target change.
- No new service, image, port, environment variable, or health signal.

## Boundaries

- ✅ Always: remove only what the inventory names; keep the server authoritative for account coins
  and stats; keep parameterized SQL and the atomic `creditWithRevision` write; preserve migration
  `003` and add `008`; run lint/typecheck/tests/coverage plus the smoke proof; record raw evidence
  in the build log; stage only the task's `files_owned`.
- ⚠️ Ask first: changing the destructive cleanup decision (drop column vs retain dormant data),
  adding a coin refund, deleting or rewriting historical feature artifacts, touching
  `docs/features/README.md`, or changing any shared container/deploy file.
- 🚫 Never: keep upgrade code "just in case"; weaken or delete unaffected assertions; add coverage
  exclusions; edit `.env*`; add dependencies; edit `status.md`, `reviews/**`, or build logs; commit
  or push.

## Security considerations

- **User-controlled data:** The only remaining upgrade-shaped input is an unknown client frame
  (`purchaseUpgrade`), which the codec rejects as `bad_message` before any handler, SQL, or
  broadcast. No free text reaches SQL; all statements remain parameterized.
- **Persistence integrity:** Migration `008` is a single idempotent `ALTER TABLE ... DROP COLUMN IF
  EXISTS` applied by the existing transactional runner before the backend listens. It removes only
  the `upgrades` column; coins, stats, revision, customization, and last-seen data are preserved.
  Before the deployed migration, the runbook records a Neon PITR/restore point and stops/suspends
  the Render backend so no old process queries the dropped column; after `008`, rollback requires
  that restore point (or restoring the column), because there is no down migration. The operation
  is irreversible and deliberately non-refunding; the drop is the Q-1 owner checkpoint, and the
  deployed cutover is the Q-5 owner checkpoint.
- **Secrets:** No secret or credential is added or exposed; no upgrade data existed outside the
  database/wire.
- **Client safety:** The frontend bundle no longer carries the upgrade catalog, costs, or levels;
  no client value can author a purchase because the purchase path does not exist.
- **Abuse bounds:** Removing the purchase path removes a write path; existing rate limits,
  frame-size caps, and economy revision ordering are unchanged.
- **Dependencies:** None added or removed.

## Testing strategy

- **Backend unit (Vitest, node):** `game/economy.test.ts` (idle base values, no upgrade argument),
  `game/protocol.test.ts` (removed client/server frames and error codes),
  `auth/economy-repository.test.ts` (`creditWithRevision` revisions without upgrade methods),
  `db/schema-contract.test.ts` (no `upgrades` column and DROP parsing),
  `db/migration-008.test.ts` (SQL shape, idempotency, data preservation).
- **Backend integration:** `game/hub.test.ts` (base mini-cube/cube credits, speed boundary, stale
  `purchaseUpgrade` → `bad_message` with no write/frame, two-tab economy sync, reconnect welcome
  without `upgrades`, base idle on join), `app.test.ts` (real WebSocket stale-frame rejection,
  account join and idle without upgrades), `observability/metrics.test.ts` (exact label lists).
- **Frontend unit:** `game/engine.test.ts` (base rewards and boundary; snapshot has no upgrades),
  `multiplayer/protocol.test.ts` (removed frames/error codes), `ui/app.css.test.ts`,
  `ui/game-view.css.test.ts`, and `ui/theme.test.ts` (deleted selectors/tokens, retained
  customization/support-link rules, eight-token mirror), `ui/icons.test.tsx` (icon enumeration).
- **Frontend integration:** `App.test.tsx` (no Upgrades heading/panel/buy button; shell golden
  string), `game/session.test.ts` (no upgrade adoption or purchase API; welcome without upgrades;
  base earning after reconnect).
- **Database integration:** `migration-008.test.ts` PostgreSQL suite (column present before,
  absent after, idempotent re-run, every other column preserved) using the existing throwaway
  `postgres:16-alpine` pattern; skipped only when no container runtime is available, matching
  `migration-006/007`.
- **Containerized e2e:** `npm run smoke` — existing checks plus a joined client sending
  `{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}` that must receive exactly
  `{"type":"error","code":"bad_message"}` with no `upgradesUpdate` on either client, proving the
  stale-client path and the migrated boot through the real container path.
- **Documentation audit:** per-document case-insensitive `upgrad` negatives on `glossary.md`,
  `vision.md`, `frontend-rendering.md`, and `realtime.md`; feature-term negatives over all live
  docs; per-occurrence migration-count checks (seven-at-provisioning, current eight, future
  re-provisioning eight), the add-only exception, and the Q-5 cutover wording on `deployment.md`
  and `vercel-render-neon.md`; the docs link test.
- **Assertion bar:** concrete expected values (`0.1`, `0.6`, `1.2`, `288`, `5`, `10`, exact frame
  objects); no wildcard matchers, snapshot-only tests, or assertion-free tests.
- **Coverage:** `npm run coverage` — ≥ 80% statements, branches, functions, and lines per
  workspace. Task pre-gates use `npm run coverage -w @cubeclicker/backend` or
  `npm run coverage -w @cubeclicker/frontend`; no exclusions are added.
- **Verification commands:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`,
  `npm run build`, `npm run smoke`, plus the pinned greps and `git diff --name-only` scope checks.

## Real-time impact (contract)

- **Server authority.** Coins and stats remain server-authoritative for accounts: accepted clicks
  and completions credit the database, the per-account `economy_revision` orders async results, and
  joined tabs adopt absolute totals. Upgrades are no longer part of authoritative state; no
  client-supplied upgrade value exists.
- **Connection lifecycle.** Attach, `hello`, join/rejoin, grace, heartbeat, and close are unchanged.
  Join no longer performs an upgrade read; it still loads economy, customization, and last-seen data
  and applies idle credit.
- **Reconnection / state resync.** A reconnecting account receives an authoritative `welcome`
  without `upgrades`; the updated client has no upgrade state to reconcile and computes base
  earnings. A stale client (old JavaScript in an open tab) treats the missing optional `upgrades`
  field as zero levels and continues to render its stale panel, but cannot mutate state.
- **Stale clients.** An old client sending `purchaseUpgrade` gets `error bad_message`; there is no
  write, broadcast, or purchase path. A new client talking to an old backend during a rolling
  deploy ignores the extra optional welcome field and drops an unknown `upgradesUpdate` frame at
  the codec (the transport drops undecodable frames without closing). No protocol version bump is
  needed.
- **Multi-client behavior.** Two tabs of one account still converge on `economyUpdate`; no
  account-scoped upgrade message exists, and upgrade levels are never public or cross-account.
- **Ordering.** The economy revision guard/coalescer stays; the separate upgrade revision guard,
  its rejection metric, and its shutdown cleanup are removed.
- **Identity vs "no accounts".** No conflict: accounts remain optional and additive; this feature
  creates no new identity, presence, or privacy surface. Guests keep ephemeral coins and stats as
  before.

## Containerization impact

No new service, image, port, environment variable, health signal, volume, or route. The backend
image still exposes `GET /healthz` and the `GET /ws` WebSocket endpoint on port 8080; the frontend
path and `podman compose up` are unchanged. The only container-configuration/schema change is
migration
`008_drop_upgrades.sql`, compiled into the existing backend image and applied by the existing
startup migration phase before `listen` (the DB schema bootstrap runs after migrations and sees the
post-drop contract). The containerized smoke test is the end-to-end proof: it boots the backend
against the compose database, applies `001`–`008`, and asserts the stale-frame behavior over a real
WebSocket. Provider-neutral images, Vercel/Render/Neon deployment, and `render.yaml` are unchanged.

**Deployed cutover (owner checkpoint Q-5).** The deployed order is fixed as **migrate (CI) →
Render deploy → frontend deploy** (`deployment.md` § Neon migrations;
`vercel-render-neon.md` § Architecture). CI applies `008` while the previous backend is still live,
so that backend would query the dropped `upgrades` column on join/purchase and fail. The default
mitigation is a maintenance/stop window, not a brief-error window:

1. Record a Neon PITR restore point (or a validated pre-migration branch) and confirm its retention.
2. Stop/suspend the Render backend so no old process serves against the schema.
3. Run the CI migration (applies `008`) and confirm `schema_migrations` records it.
4. Deploy the new Render backend, wait for `status: live`, and confirm `GET /healthz` is `200`.
5. Deploy the Vercel frontend from the same commit, resume traffic, and run the deployed smoke.

This removes the old-backend/new-schema window; the cost is a short planned outage. The alternative
(explicitly accepted brief errors while CI migrates and Render redeploys) is not the default and
requires owner approval. The runbook wording and the migration-policy exception live in
`deployment.md` and `vercel-render-neon.md` (T7). A failed Render deploy after step 3 is recovered
from the PITR checkpoint or by rolling forward the new backend; the old backend cannot run against
the dropped column.

## Documentation impact

| Document | Change |
| --- | --- |
| `README.md` | None (no upgrade references) |
| `docs/product/glossary.md` | Remove `upgrade`/`upgrades`; correct the `points` definition/example and the appearance privacy sentence |
| `docs/product/vision.md` | Replace the "spend points on upgrades → earn faster" loop with the post-removal loop |
| `docs/architecture/realtime.md` | Remove upgrade guards/purchase/upgrade frames, correct reconnect, fast-clear, leaderboard privacy/clipping, appearance privacy |
| `docs/architecture/observability.md` | Remove upgrade labels and the upgrade rejection metric row |
| `docs/architecture/frontend-rendering.md` | Remove the upgrades panel from the layer table and band description |
| `docs/architecture/deployment.md` | Edit | Preserve the seven-at-provisioning historical count, state the current set is eight, record the owner-approved destructive-drop exception, and document the PITR/maintenance cutover and rollback consequence |
| `docs/architecture/vercel-render-neon.md` | Edit | Preserve the seven-at-provisioning historical count, state the current set is eight, change the future re-provisioning step to eight, record the destructive-drop exception, and document the PITR/maintenance cutover and rollback consequence |
| `docs/features/README.md` | Orchestrator-owned historical ledger | Exempt from AC-16; orchestrator updates the three upgrade rows plus the `remove-upgrades` row at acceptance |
| Historical feature artifacts | Unchanged |

## Open questions

- **Q-1 (OWNER CHECKPOINT — destructive).** Persisted upgrade cleanup. Default: drop
  `user_economy.upgrades` with migration `008`, keep every other column and current coin balance,
  and give no refund. Alternatives: retain the column dormant (no destructive migration) or refund
  the coins spent. If the owner chooses retention/refund, T3's migration and AC-9 change before
  building. This approval also authorizes the one documented exception to the add-only migration
  policy in `deployment.md`/`vercel-render-neon.md`.
- **Q-2 (default-with-notice).** Historical docs. Default: keep accepted feature artifacts and
  prior build logs/reviews as an immutable record; only live docs and runtime code change.
  Alternative: move them to an archive or delete them.
- **Q-3 (default-with-notice).** Error codes. Default: remove `insufficient_funds`,
  `unknown_upgrade`, and `max_level` from both `ErrorCode` unions. Alternative: keep them as
  unused/deprecated values for one release. The stale-client contract does not need them because
  the server never emits them after removal.
- **Q-4 (default-with-notice).** Support-link band. Default: keep the 721–1024 px and phone rules
  for the remaining customization panel and hangar toggle, removing only upgrade-specific lifts.
  Alternative: simplify the band after the panel is gone; out of scope for a removal-only change.
- **Q-5 (OWNER CHECKPOINT — deployed cutover).** Default: maintenance/stop window with a
  pre-migration Neon PITR checkpoint (steps in § Containerization impact), eliminating the
  old-backend/new-schema window. Alternative: an explicitly accepted brief-error window while CI
  migrates and Render redeploys; requires owner approval and a written rollback/PITR note. The
  choice changes only the T7 runbook/AC-17 wording (a spec revision if the maintenance wording
  changes), not the code or migration.

## Assumptions

- No other feature reads upgrade levels or the `upgrades` column; the inventory above is complete
  (verified by targeted grep across `src/`, `tests/`, and live `docs/`).
- The accepted base economy constants (`COINS_PER_MINI_CUBE = 0.1`, `COINS_PER_CUBE = 5`,
  `SPEED_BONUS_MULTIPLIER = 2`, `thresholdSeconds = gridSize * 5`, idle `0.01/s`, 60 s minimum,
  8 h cap) are unchanged.
- `003_upgrades.sql` remains as history; `008_drop_upgrades.sql` is the only schema removal. The
  migration runner applies migrations in filename order and records `008` in `schema_migrations`.
- Upgrade levels are not needed for anything after removal; no refund or conversion is desired.
- A rollback to pre-removal code after `008` is not supported without restoring the Neon PITR
  checkpoint (or restoring the column); there is no down migration. This is accepted and
  documented, and the pre-migration checkpoint is mandatory for the deployed cutover.
- The deployed cutover uses the Q-5 maintenance/stop default: no old backend serves against the
  dropped column. Q-1 is confirmed before T3 writes the migration and before it is applied; Q-5 is
  confirmed before the deployed cutover.
- Historical feature artifacts and historical migration/test references (the `003_upgrades.sql`
  name, migration `005`'s "mirrors the upgrades pattern" comment, and migration-006's previous-list
  entry) are documentation/immutable history, not live behavior; they stay.
- `docs/features/README.md` is a historical ledger exempt from AC-16 and remains orchestrator-owned;
  the orchestrator updates the three upgrade rows and this feature's row at acceptance.
- No dependency change is required; the removed modules use no external package.
- Adaptive render-tier identifiers (`QUALITY_UPGRADE_*`, `upgradeStreak` in
  `src/frontend/src/render/quality.ts`) are unrelated to this feature and stay; the
  `leaderboard.ts` "no upgrade field" comment remains true.

## Revision history

- r1 — 2026-12-03 — initial draft (planning phase).
- r2 — 2026-12-03 — address spec review r1 S1–S7: add `theme.ts`/`theme.test.ts` and the
  `UPGRADE_GREEN`/motion-token audit; add deployment/vercel doc coverage and the
  destructive-drop policy exception; document the CI-before-Render window with a PITR/maintenance
  cutover (Q-5); replace the documentation grep with per-document `upgrad` audits; pin AC-4's
  non-accruing `last_seen_at`; add the stale `scene.ts` comment; annotate per-task acceptance
  halves.
- r3 — 2026-12-03 — address spec review r2 S8–S15: concrete policy/cutover and per-occurrence
  migration-count proofs; historical seven-at-provisioning vs current eight; AC-10 moved to T2;
  Q-5 timing/ownership aligned; AC-2/AC-17/T8 scope expanded; historical `005`/`006` references
  recorded; exact motion/CSS test counts pinned; feature index classified as a historical ledger.
