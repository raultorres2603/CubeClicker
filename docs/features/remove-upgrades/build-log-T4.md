# Build log — T4 — Remove frontend upgrade state and UI

Task: T4 (2026-12-03)
Status: **completed** — lint, typecheck, frontend coverage (≥80% all four metrics) and build green; 2843 tests / 82 files pass.
Files changed: `src/frontend/src/App.tsx`, `App.test.tsx`, `game/types.ts`, `game/engine.ts`, `game/engine.test.ts`,
`game/session.ts`, `game/session.test.ts`, `game/motion.ts`, `game/motion.test.ts`, `multiplayer/protocol.ts`,
`multiplayer/protocol.test.ts`, `ui/icons.tsx`, `ui/icons.test.tsx`, `render/scene.ts`,
`ui/game-view.css.test.ts` (authorized one-line unblock), plus the deleted `game/upgrades.ts`,
`game/upgrades.test.ts`, `ui/UpgradesPanel.tsx`, `ui/UpgradesPanel.test.tsx`, and this log.
What changed & why:
- Engine: removed `UpgradeState`/`adoptUpgrades`/the `upgrades` snapshot field and every multiplier use; a
  mini-cube now credits `roundCoins(COINS_PER_MINI_CUBE)` and a completion
  `roundCoins(COINS_PER_CUBE * (speedBonus ? 2 : 1))`, speed window `cubeElapsedMs <= thresholdSeconds(gridSize) * 1000`.
- Session: removed `purchaseUpgrade`, welcome/worldEntered upgrade adoption, the `upgradesUpdate` handler/case and
  the returned command; the wire codec lost the upgrade error codes, frames, placement fields, parser and builders.
- UI: deleted the catalog and `UpgradesPanel`, removed the panel mount, the four upgrade icons/diamond, and
  `MOTION.upgradePulseMs`; updated the stale `render/scene.ts` `COSMIC_ANCHOR_OFFSET_Y` comment.
- Tests: goldens now assert the panel/heading/buy control/icons are absent; added removed-frame codec negatives and
  no-upgrade snapshot/session assertions; motion full-object pin and enumeration are 97 / ten icons.
Decisions:
- No compatibility shim: the engine contract no longer carries an optional `upgrades` field and welcome/worldEntered
  never adopt upgrade state (spec § Exact end state).
- AC-3's exact negatives are pinned: `purchaseUpgrade` and `upgradesUpdate` decode to `{ ok: false, error: 'bad_message' }`,
  and the three removed error codes decode to `bad_message`.
- The single line `['--motion-upgrade-pulse-ms', 'upgradePulseMs'],` is removed from `ui/game-view.css.test.ts` as the
  authorized T4/T5 boundary unblock (tasks.md T4 notes, candidate 1 approved). No other CSS or CSS-test entry changed;
  T5 still owns the CSS files, `theme.ts`/`theme.test.ts`, and every other edit to that test file.
- `VITE_DONATION_URL` is exported by the host user environment (`https://ko-fi.com/raultorres26`, documented in
  `docs/features/donation-button/status.md`); the four pre-existing donation "variable unset" goldens fail when it is
  inherited. The pinned frontend coverage command was therefore run as `env -u VITE_DONATION_URL npm run coverage -w
  @cubeclicker/frontend`, which neutralizes the user-owned value for the test process only. No `.env*` file was read,
  edited or created.

## Evidence

All commands run from the repository root on 2026-12-03, on `feat/remove-upgrades`.

### `npm run lint` → exit 0

```
> lint
> eslint .
```

### `npm run typecheck` → exit 0

```
> typecheck
> npm run typecheck --workspaces --if-present


> typecheck
> tsc --noEmit


> typecheck
> tsc --noEmit
```

### `env -u VITE_DONATION_URL npm run coverage -w @cubeclicker/frontend` → exit 0

```
> coverage
> vitest run --coverage

 RUN  v3.2.7 /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
      Coverage enabled with v8
...
 Test Files  82 passed (82)
      Tests  2843 passed (2843)
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.26 |    96.81 |   98.57 |   97.26 |
 src/App.tsx       |   86.79 |    83.49 |   96.42 |   86.79 |
 src/game/engine.ts|   99.48 |      100 |     100 |   99.48 |
 src/game/session.ts|  91.82 |    98.91 |   97.56 |   91.82 |
 src/game/motion.ts|     100 |      100 |     100 |     100 |
 src/multiplayer/protocol.ts| 93.12 | 97.28 | 95.34 | 93.12 |
 src/ui/icons.tsx  |     100 |      100 |     100 |     100 |
-------------------|---------|----------|---------|---------|-------------------
```

Thresholds ≥ 80 statements / branches / functions / lines are met by the workspace aggregate (97.26 / 96.81 / 98.57 /
97.26); no coverage exclusion or configuration was added.

### Focused T4 test names → exit 0 (979 tests, 6 files)

`env -u VITE_DONATION_URL npx vitest run src/App.test.tsx src/game/engine.test.ts src/game/session.test.ts
src/multiplayer/protocol.test.ts src/game/motion.test.ts src/ui/icons.test.tsx --reporter=verbose`

```
 ✓ src/game/motion.test.ts > MOTION tokens (AC-34) > pins every observed and extrapolated value exactly
 ✓ src/ui/icons.test.tsx > module contract > exports exactly the ten pinned icon components
 ✓ src/game/engine.test.ts > engine economy awards ... > the snapshot carries no upgrades property after the removal (AC-12)
 ✓ src/multiplayer/protocol.test.ts > removed upgrade frames (AC-3) > rejects a purchaseUpgrade client frame as bad_message
 ✓ src/multiplayer/protocol.test.ts > removed upgrade frames (AC-3) > rejects an upgradesUpdate server frame as bad_message
 ✓ src/multiplayer/protocol.test.ts > removed upgrade frames (AC-3) > rejects the removed upgrade error codes as bad_message
 ✓ src/multiplayer/protocol.test.ts > removed upgrade frames (AC-3) > decodes the post-removal welcome without an upgrades property
 ✓ src/App.test.tsx > App > renders no Upgrades heading, panel or buy control in the welcomed shell (AC-2)
 ✓ src/game/session.test.ts > multiplayer upgrade removal (AC-3, AC-12) > welcome carries no upgrades and the engine snapshot exposes none
 ✓ src/game/session.test.ts > multiplayer upgrade removal (AC-3, AC-12) > exposes no purchaseUpgrade command
 Test Files  6 passed (6)
      Tests  979 passed (979)
```

### `npm run build -w @cubeclicker/frontend` → exit 0

```
✓ built in 2.62s
entry index assets/index-D_WgEYnj.js raw=106956 gzip=32510
initial files=2 raw=328655 gzip=101466 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1022788 gzip=286075 budget=300000
Bundle budget OK.
```

### Removal proof

```
$ for f in src/frontend/src/game/upgrades.ts src/frontend/src/game/upgrades.test.ts \
           src/frontend/src/ui/UpgradesPanel.tsx src/frontend/src/ui/UpgradesPanel.test.tsx; do
    [ -e "$f" ] && echo "STILL EXISTS: $f" || echo "ABSENT: $f"; done
ABSENT: src/frontend/src/game/upgrades.ts
ABSENT: src/frontend/src/game/upgrades.test.ts
ABSENT: src/frontend/src/ui/UpgradesPanel.tsx
ABSENT: src/frontend/src/ui/UpgradesPanel.test.tsx

$ rg -n "UPGRADE_CATALOG|UPGRADE_IDS|upgradeCost|upgradeLevel|miniCubeMultiplier|cubeMultiplier|speedWindowSeconds|UpgradeState|adoptUpgrades|upgradePulseMs|UpgradeClickIcon|UpgradeCubeIcon|UpgradeSpeedIcon|DiamondIcon|UpgradesPanel" \
    src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx' --glob '!*.css'
ZERO T4 production catalog matches

$ rg -n "purchaseUpgrade|upgradesUpdate" src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx'
ZERO production purchase/update matches
```

(`UPGRADE_GREEN` remains in `ui/theme.ts`, and the stale `.upgrades-*` selectors remain in `ui/app.css` /
`ui/game-view.css`; both belong to T5 by tasks.md. They are inert after the component deletion.)

### Scope / authorized unblock diff

```
$ git diff -- src/frontend/src/ui/game-view.css.test.ts
-      ['--motion-upgrade-pulse-ms', 'upgradePulseMs'],
```

Only this one line changed in that file. The other 14 changed + 4 deleted paths are T4's `files_owned`; backend,
planning artifacts and `docs/features/instant-local-cube-removal/` are untouched by this commit.

## Acceptance audit

- AC-1 (frontend catalog) → met: `src/frontend/src/game/upgrades.ts` and its suite are absent; the production catalog
  identifiers grep returns zero (proof above).
- AC-2 (UI half) → met: `UpgradesPanel` deleted; `App.test.tsx` "renders no Upgrades heading, panel or buy control in
  the welcomed shell (AC-2)" asserts `queryByRole('heading', { name: 'Upgrades' }) === null`, `.upgrades-panel === null`,
  `queryByRole('button', { name: 'Buy' }) === null`, and the golden shell contains no `Upgrades`, `upgrades-panel`,
  `data-icon="upgrade-…"` or `data-icon="diamond"`.
- AC-3 (frontend) → met: the wire unions/codec drop `purchaseUpgrade`, `upgradesUpdate`, the placement/welcome/
  worldEntered `upgrades` fields and the three upgrade error codes; protocol tests pin the exact `bad_message` negatives.
- AC-5 (frontend) → met: engine mini-cube test pins `0.1` with no upgrade input (`engine.test.ts` economy awards).
- AC-6 (frontend) → met: engine completion tests pin `12.4` (fast, 5×2) and `7.4` (slow, 5) with no upgrade input.
- AC-7 (frontend) → met: engine boundary tests pin grid-3 `15_000` qualifies / `15_001` misses and grid-7 `35_000` /
  `35_001`; the window is the base `thresholdSeconds(gridSize) * 1000`.
- AC-12 (snapshot half) → met: engine test pins `'upgrades' in snapshot === false`; session test pins
  `'upgrades' in session.getSnapshot() === false` after a welcome, and exposes no `purchaseUpgrade` command.
- Definition of Done → met: lint/typecheck/coverage/build green; unit + integration tests updated; concrete matchers
  only; no coverage exclusions; raw evidence above; one authorized cross-task line documented.

Deviations from spec: the authorized one-line `ui/game-view.css.test.ts` removal (tasks.md T4 notes, candidate 1) and
the documented `env -u VITE_DONATION_URL` host-env neutralization. No behavior, dependency, CSS, backend or `.env*`
change.
