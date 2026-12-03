# Tasks — Remove the Upgrades feature

Dependency overview: T1 → T2 → T3; T4 → T5; (T1 ∥ T4), (T2 ∥ T5); T6 after T1/T3/T4/T5; T7 after
T1–T6; T8 after T1–T7.

## T1 — Remove backend runtime upgrade behavior `[P]`
depends_on: —
files_owned: `src/backend/src/game/economy.ts`, `src/backend/src/game/economy.test.ts`, `src/backend/src/game/protocol.ts`, `src/backend/src/game/protocol.test.ts`, `src/backend/src/game/hub.ts`, `src/backend/src/game/hub.test.ts`, `src/backend/src/app.test.ts`, `src/backend/src/observability/metrics.ts`, `src/backend/src/observability/metrics.test.ts`
verify: `npm run lint`, `npm run typecheck`, `npm run coverage -w @cubeclicker/backend`
acceptance: AC-3 (backend), AC-4, AC-5 (backend), AC-6 (backend), AC-7 (backend), AC-8, AC-11, AC-12 (welcome half), AC-15
status: [x]

Notes: Leave `game/upgrades.ts` and its suite in place until T2, so the repository's type import
still compiles; T2 deletes both after its last consumer is gone. Change `idleCoins(elapsedMs)` to the base formula
and delete `idleMultiplier`; update the idle unit and join-integration expectations (`0.6` at 60 s,
`1.2` at 120 s, `288` at the cap, join `5 + 1.2 = 6.2`). Remove upgrade codes, `purchaseUpgrade`,
`upgradesUpdate`, `UpgradeState`, `Placement.upgrades`, welcome/worldEntered fields, parse cases,
builders, and the copier from `game/protocol.ts`; add codec negatives that both removed frames
decode to `bad_message`. In `hub.ts`, drop `Member.upgrades`, the import block, `upgradeRevisions`,
the join upgrade read/fallback, `upgradesOfAccountMember`, `applyUpgradeSnapshot`,
`broadcastUpgradesUpdate`, `handlePurchaseUpgrade`, the dispatch branch, the close cleanup, and the
`revisionStateForTesting()` upgrade count; credit mini-cubes `roundCoins(COINS_PER_MINI_CUBE)`,
completions `roundCoins(COINS_PER_CUBE * (bonus ? 2 : 1))` with
`elapsedMs <= thresholdSeconds(previousGridSize) * 1000`, and idle `idleCoins(elapsed)`. Keep
`economyRepo` upgrade methods in `auth/economy-repository.ts` untouched in this task so the
workspace still compiles; T2 removes them. In `app.test.ts`, delete the spending-upgrades block and
the idle-with-upgrades test, and add a real-WebSocket test: a joined account with 100 seeded coins
and `last_seen_at` pinned to the test clock (0 elapsed, no idle credit) sends
`{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}`, receives exactly
`{"type":"error","code":"bad_message"}`, and `findByUserId` still returns the 100-coin row with no
`economyUpdate`. Remove the
three upgrade labels and the upgrade rejection metric from `metrics.ts` and pin the exact metric
text in `metrics.test.ts`.

## T2 — Remove backend upgrade persistence API `[P]`
depends_on: T1
files_owned: `src/backend/src/game/upgrades.ts`, `src/backend/src/game/upgrades.test.ts`, `src/backend/src/auth/economy-repository.ts`, `src/backend/src/auth/economy-repository.test.ts`, `src/backend/src/db/migration-007.test.ts`
verify: `npm run lint`, `npm run typecheck`, `npm run coverage -w @cubeclicker/backend`
acceptance: AC-1 (backend catalog), AC-10
status: [x]

Notes: Delete `game/upgrades.ts` and its suite now that T1 removed the hub and economy consumers
and this task removes the repository import. Remove `UpgradeId`/`UpgradeState` imports, `findUpgradesByUserId`, `findUpgradesSnapshot`,
and `purchaseUpgrade` from the interface and both implementations, `StoredRow.upgrades`, every
upgrade copy in `store.set`, `parseUpgrades`, and the purchase SQL; update the header comments.
Delete both upgrade describe blocks from `economy-repository.test.ts` and keep the
`creditWithRevision` revision sequence assertions (`1` then `2`). In `migration-007.test.ts`,
change the PostgreSQL setup to apply an explicit `001`–`007` list (never "all except 007", so T3's
`008` can never land early), use that same pinned list for the 007 application and the idempotency
re-run, keep the revision tests, and remove the `findUpgradesSnapshot`/`purchaseUpgrade` assertions.
Do not touch `schema.sql`, `schema-contract.ts`, or migrations.

## T3 — Drop the persisted upgrade column `[seq]`
depends_on: T2
files_owned: `src/backend/src/db/migrations/008_drop_upgrades.sql`, `src/backend/src/db/migration-008.test.ts`, `src/backend/src/db/schema.sql`, `src/backend/src/db/schema-contract.ts`, `src/backend/src/db/schema-contract.test.ts`, `src/backend/src/db/schema-contract-postgres.test.ts`, `src/backend/src/db/schema-bootstrap-postgres.test.ts`, `src/backend/src/db/migrate-runner.test.ts`, `src/backend/src/db/migrate-cli.test.ts`
verify: `npm run lint`, `npm run typecheck`, `npm run coverage -w @cubeclicker/backend`, `npm run build -w @cubeclicker/backend`
acceptance: AC-9, AC-17 (migration half)
status: [x]

Notes: Confirm Q-1 (destructive drop) with the orchestrator before writing the migration; if the
owner chooses retention/refund, stop and request a spec revision instead of coding. Q-5 is a
deployed-cutover checkpoint, not a T3 gate; if the owner chooses the brief-error alternative, only
T7/AC-17 wording changes (request a spec revision if AC-17's maintenance wording changes). Record
the requirement for T7's deployment-runbook wording in the T3 build log; do not edit T7-owned docs.
Add `008_drop_upgrades.sql` containing the single idempotent
`ALTER TABLE user_economy DROP COLUMN IF EXISTS upgrades;`. Remove the column from `schema.sql`
and `REQUIRED_TABLES`. Teach
`schema-contract.test.ts`'s parser the `ALTER TABLE <table> DROP COLUMN IF EXISTS <column>` form
(unknown statements are currently ignored) and update the expected column lists/pinned shapes.
Update `schema-bootstrap-postgres.test.ts` to expect no `upgrades` column/insert field. Add
`migration-008.test.ts`: static SQL/idempotency assertions plus the PG suite (seed a row before the
drop with coins/clicks/stats/revision/lootboxes/keys/parts/appearance/last_seen_at and an upgrade
map; apply `008`; assert column absent and every other value unchanged; re-run the body; assert a
fresh full migration ends absent). Add `008_drop_upgrades.sql` to the committed migration lists in
`migrate-runner.test.ts` and `migrate-cli.test.ts`. Leave `migration-006.test.ts` and
`migration-007.test.ts` untouched (T2 already isolated 007). Orchestrator-approved adjacent edit:
`schema-contract-postgres.test.ts`'s pinned token count 37→36 travels with the drop and is included in
T3's `files_owned`.

## T4 — Remove frontend upgrade state and UI `[P]`
depends_on: —
files_owned: `src/frontend/src/App.tsx`, `src/frontend/src/App.test.tsx`, `src/frontend/src/game/upgrades.ts`, `src/frontend/src/game/upgrades.test.ts`, `src/frontend/src/game/types.ts`, `src/frontend/src/game/engine.ts`, `src/frontend/src/game/engine.test.ts`, `src/frontend/src/game/session.ts`, `src/frontend/src/game/session.test.ts`, `src/frontend/src/game/motion.ts`, `src/frontend/src/game/motion.test.ts`, `src/frontend/src/multiplayer/protocol.ts`, `src/frontend/src/multiplayer/protocol.test.ts`, `src/frontend/src/ui/UpgradesPanel.tsx`, `src/frontend/src/ui/UpgradesPanel.test.tsx`, `src/frontend/src/ui/icons.tsx`, `src/frontend/src/ui/icons.test.tsx`, `src/frontend/src/render/scene.ts`
verify: `npm run lint`, `npm run typecheck`, `npm run coverage -w @cubeclicker/frontend`, `npm run build -w @cubeclicker/frontend`
acceptance: AC-1 (frontend catalog), AC-2 (UI half), AC-3 (frontend), AC-5 (frontend), AC-6 (frontend), AC-7 (frontend), AC-12 (snapshot half)
status: [x]

Notes: Delete `game/upgrades.ts`/test and `ui/UpgradesPanel.tsx`/test; remove `UpgradeState`,
`adoptUpgrades`, the engine's `upgrades` state/snapshot field, multiplier uses, and the session's
`purchaseUpgrade`, welcome/worldEntered adoption, `upgradesUpdate` handler/case, and return object.
Optimistic earning becomes `roundCoins(COINS_PER_MINI_CUBE)` and
`roundCoins(COINS_PER_CUBE * (speedBonus ? 2 : 1))`; the speed window is
`cubeElapsedMs <= thresholdSeconds(gridSize) * 1000`. Remove the upgrade error codes, client/server
fields, `purchaseUpgrade`/`upgradesUpdate` cases, `parseUpgradeState`, and builders from
`multiplayer/protocol.ts`; add mirror codec negatives. Remove `upgradePulseMs` from `motion.ts`;
in `motion.test.ts` remove `upgradePulseMs: 260` from the full-object `toEqual` and change
`Object.keys(MOTION)).toHaveLength(98)` to `97` (and correct the 92+4+2 count comment).
Remove the `UpgradesPanel` mount and import from `App.tsx`; update `App.test.tsx` goldens (no
Upgrades heading/panel/buy button, no upgrade icon strings), the pulse test, and the support-link
fake's `purchaseUpgrade`. Remove the four upgrade icons from `icons.tsx` and update the enumeration.
Update the `COSMIC_ANCHOR_OFFSET_Y` comment in `render/scene.ts` to stop citing the removed
bottom-right upgrades panel (the offset itself is unchanged). Do not edit CSS in this task (T5 owns
it); the stale selectors are inert after the component is gone. Authorized cross-task unblock: also
remove the single line `['--motion-upgrade-pulse-ms', 'upgradePulseMs'],` from
`src/frontend/src/ui/game-view.css.test.ts` so the frontend typecheck/coverage can pass; T5 owns
every remaining edit to that file and the CSS files.

## T5 — Remove frontend upgrade CSS and update guards `[P]`
depends_on: T4
files_owned: `src/frontend/src/ui/app.css`, `src/frontend/src/ui/app.css.test.ts`, `src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/game-view.css.test.ts`, `src/frontend/src/ui/theme.ts`, `src/frontend/src/ui/theme.test.ts`
verify: `npm run lint`, `npm run typecheck`, `npm run coverage -w @cubeclicker/frontend`, `npm run build -w @cubeclicker/frontend`
acceptance: AC-1 (theme token), AC-2 (CSS half), AC-14
status: [x]

Notes: Remove every upgrade selector, variable, grouped-selector member, placement, glyph,
scrollbar entry, focus-ring member, and reduced-motion entry; update file/section comments that
name upgrades. Remove `UPGRADE_GREEN` from `ui/theme.ts` and its import plus the three assertions
in `ui/theme.test.ts`; change the "nine reference HUD tokens" wording to eight. In
`ui/game-view.css.test.ts`, remove `--upgrade-green`/`UPGRADE_GREEN` from the exact `:root` list and
the theme-mirror pairs (nine tokens → eight), change the "exactly the nine pinned tokens" wording to
eight, and remove `--motion-upgrade-pulse-ms`. In `ui/game-view.css.test.ts`, also change the
"declares exactly the twenty-one CSS-mapped tokens on main" guard to twenty (one fewer mapped
token) without weakening the exact list. Keep the
shared frame/pseudo-element rules for the remaining surfaces. Keep the
721–1024 px support-link band rules for `.support-link`, `.phase-announcement`, and
`.customization-panel:not([data-reveal-active='true'])` (5 rem / 1.5 rem / 8.5 rem with
`calc(60vh - 4.5rem)`), and the phone customization rules (8.5 rem, `calc(45vh - 3.5rem)`); delete
only the upgrade-specific lifts and the `main[data-customization-open='true'] .upgrades-panel`
hide. Update both CSS test files: exact remaining rules, derived clearance identities, absence
guards for all upgrade selectors, and the retained customization guards. Manually check 1280×720,
768×1024, and 375×667 with the hangar open/closed.

## T6 — Prove stale-frame and cross-service behavior `[seq]`
depends_on: T1, T3, T4, T5
files_owned: `tests/e2e/smoke.mjs`, `tests/bench/realtime-broadcast.mjs`
verify: `npm run coverage`, `npm run smoke`
acceptance: AC-4 (smoke), AC-11 (smoke), AC-17 (smoke half)
status: [x]

Notes: Add one smoke check after join: a joined smoke client sends
`{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}` and receives exactly
`{"type":"error","code":"bad_message"}`; neither client receives any `upgradesUpdate` within a
200 ms negative window. Update the smoke header checklist and keep the existing checks/order
intact. Remove `upgradesUpdate` from `SERVER_MESSAGE_TYPES` in the benchmark. Run the full
coverage gate (the test edits are a behavior proof) and the containerized smoke; record raw output.
The smoke proves the code path only; the deployed PITR/maintenance cutover is documented by T7 and
accepted under Q-5, not performed by the builder.

## T7 — Documentation pass `[seq]`
depends_on: T1, T2, T3, T4, T5, T6
files_owned: `docs/product/glossary.md`, `docs/product/vision.md`, `docs/architecture/realtime.md`, `docs/architecture/observability.md`, `docs/architecture/frontend-rendering.md`, `docs/architecture/deployment.md`, `docs/architecture/vercel-render-neon.md`
verify: `npm run lint`, `npm run test -w @cubeclicker/frontend`, `! rg -ni "upgrad" docs/product/glossary.md docs/product/vision.md docs/architecture/frontend-rendering.md docs/architecture/realtime.md` (zero), `! rg -ni "purchaseUpgrade|upgradesUpdate|upgrade levels|upgrade multiplier|upgrade-scaled|rank upgrades|upgrades panel|--upgrade|cubeclicker_upgrade|UPGRADE_GREEN|upgrade_revision" README.md docs/product docs/architecture` (zero), `rg -n "add-only except" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "owner-approved destructive" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `! rg -n "forward-only and add-only" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (zero), `rg -n "pre-migration Neon PITR" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "stop/suspend the Render backend before the CI migration" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "no old backend serves against the dropped column" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "resume traffic and run the deployed smoke" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "migrated with the seven numbered migrations" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both historical), `rg -n "current migration set is eight" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "apply the eight numbered migrations|eight names" docs/architecture/vercel-render-neon.md` (future step), `! rg -n "apply the seven numbered migrations|schema_migrations.*seven names" docs/architecture/vercel-render-neon.md` (zero), `git diff --stat -- docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (reviewed line by line), `git diff --name-only -- docs/features/spending-upgrades docs/features/upgrades-panel-bottom-right docs/features/upgrades-buy-icon` (empty)
acceptance: AC-16
status: [x]

Notes: Remove `upgrade`/`upgrades` glossary entries and correct the `points` definition/example
(the `coins` entry already describes the base award) and the appearance privacy sentence; update
the vision loop; rewrite the realtime passages (economy
coalescing guards, reconnect snapshot, fast-clear predicate, leaderboard privacy/clipping,
appearance privacy) to the post-removal contract; update observability label lists and delete the
upgrade rejection metric row; update the frontend-rendering layer table and support-link band to
name only the customization panel. In `deployment.md` and `vercel-render-neon.md`, keep the
historical sentence "migrated with the seven numbered migrations" at `deployment.md` line 84 and
`vercel-render-neon.md` line 164, and append "The current migration set is eight." to each; change
the future re-provisioning step at `vercel-render-neon.md` line 211 to "apply the eight numbered
migrations" and "eight names". Replace every `forward-only and add-only` occurrence
(`deployment.md` line 88; `vercel-render-neon.md` lines 36 and 377) with "forward-only; add-only
except the single owner-approved destructive drop in `008_drop_upgrades.sql`". Add this exact
sentence to both docs: "Q-5 cutover: record a pre-migration Neon PITR/branch checkpoint,
stop/suspend the Render backend before the CI migration, run migrate → Render deploy → frontend
deploy, confirm no old backend serves against the dropped column, then resume traffic and run the
deployed smoke." Review the diff line by line; no other migration-count sentence may change.
The zero-residual migration check is scoped to `apply the seven numbered migrations|schema_migrations.*seven names` so the correct SMTP row `these seven names` in `vercel-render-neon.md` line 146 is not treated as a stale migration count.
Describe the exception as the dormant `upgrades` column (avoid the phrases "upgrade levels" and
"upgrade multiplier", which the live-doc negative grep forbids). The broad case-insensitive
`upgrad` audit covers the four feature docs; the deployment docs' remaining occurrences are the
allowed WebSocket-handshake wording and the recorded migration-policy exception, while the
feature-term negative grep still covers them. Keep "WebSocket upgrade" wording. Do not edit
`docs/features/README.md` (historical ledger; record in the build log that the orchestrator updates
the three upgrade rows and this feature's row), `status.md`, reviews, build logs, or historical
feature artifacts.

## T8 — Verify & integrate `[seq]`
depends_on: T1, T2, T3, T4, T5, T6, T7
files_owned: — (verification only)
verify: `npm run lint`, `npm run typecheck`, `npm test`, `npm run coverage`, `npm run build`, `npm run smoke`, `rg -n "UPGRADE_CATALOG|UPGRADE_IDS|upgradeCost|upgradeLevel|miniCubeMultiplier|cubeMultiplier|speedWindowSeconds|UpgradeState|adoptUpgrades|upgradePulseMs|UpgradeClickIcon|UpgradeCubeIcon|UpgradeSpeedIcon|DiamondIcon|UPGRADE_GREEN" src --glob '!*.test.ts' --glob '!*.test.tsx'` (zero), `rg -n "purchaseUpgrade|upgradesUpdate|upgradeRevisions|findUpgrades|purchaseUpgradeMessage|upgradesUpdateMessage" src --glob '!*.test.ts' --glob '!*.test.tsx'` (zero), `rg -n "UpgradesPanel|upgrades-panel|upgrades-title|upgrades-balance|upgrade-row|upgrade-pip|upgrade-buy|data-affordable|data-purchased|data-filled|--upgrade-green|--motion-upgrade-pulse-ms" src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx'` (zero), `! rg -ni "upgrad" docs/product/glossary.md docs/product/vision.md docs/architecture/frontend-rendering.md docs/architecture/realtime.md` (zero), `! rg -ni "purchaseUpgrade|upgradesUpdate|upgrade levels|upgrade multiplier|upgrade-scaled|rank upgrades|upgrades panel|--upgrade|cubeclicker_upgrade|UPGRADE_GREEN|upgrade_revision" README.md docs/product docs/architecture` (zero), `rg -n "add-only except" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "owner-approved destructive" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `! rg -n "forward-only and add-only" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (zero), `rg -n "pre-migration Neon PITR" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "stop/suspend the Render backend before the CI migration" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "no old backend serves against the dropped column" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "resume traffic and run the deployed smoke" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "migrated with the seven numbered migrations" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both historical), `rg -n "current migration set is eight" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both), `rg -n "apply the eight numbered migrations|eight names" docs/architecture/vercel-render-neon.md` (future step), `! rg -n "apply the seven numbered migrations|schema_migrations.*seven names" docs/architecture/vercel-render-neon.md` (zero), `git diff --stat -- docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (reviewed line by line), `git diff --name-only -- compose.yaml compose.smoke.yaml src/backend/Dockerfile src/frontend/Dockerfile src/frontend/vercel.json .github/workflows/deploy.yml render.yaml package.json package-lock.json src/backend/package.json src/frontend/package.json src/backend/src/db/migrations/005_spaceship_customization.sql src/backend/src/db/migration-006.test.ts README.md .opencode docs/features/project-glossary/plan.md docs/features/spending-upgrades docs/features/upgrades-panel-bottom-right docs/features/upgrades-buy-icon docs/features/README.md docs/features/remove-upgrades/status.md docs/features/remove-upgrades/reviews` (empty), `git diff --name-only -- docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (both present)
acceptance: AC-13 (full suite), AC-17 (full), AC-18, AC-19
status: [x]

Notes: Run the full gate from a clean tree and record raw output in the build log. Audit the diff
for scope: only the files owned by T1–T7 may change; the container/dependency/historical/
`docs/features/README.md`/`005`/`006` paths must be empty, and `deployment.md` +
`vercel-render-neon.md` must be the only changed deployment docs. Confirm the coverage report shows
≥ 80% statements/branches/functions/lines in both workspaces with no exclusions. Confirm the smoke
stale-frame check and all pre-existing checks pass. Return the feature-index reconciliation
(orchestrator updates the three upgrade rows and this row) to the orchestrator; do not edit it.
