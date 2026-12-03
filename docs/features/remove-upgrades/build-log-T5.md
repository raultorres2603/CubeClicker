# Build log — T5 — Remove frontend upgrade CSS and update guards

Task: T5 (2026-12-03)
Status: **completed** — lint, typecheck, frontend coverage (≥80% all four metrics) and build green;
178 focused CSS tests and 2840 workspace tests pass; manual Chrome check at 1280×720, 768×1024 and
375×667 with the hangar open/closed shows no upgrade elements, no overlap and the retained band/phone
clearances.
Files changed: `src/frontend/src/ui/app.css`, `src/frontend/src/ui/app.css.test.ts`,
`src/frontend/src/ui/game-view.css`, `src/frontend/src/ui/game-view.css.test.ts`,
`src/frontend/src/ui/theme.ts`, `src/frontend/src/ui/theme.test.ts`, plus this log.
What changed & why:
- `app.css`: removed `.upgrades-panel` from the shared frame and pseudo-element groups, `.upgrades-title`
  from the AC-29 title role, `.upgrade-buy` from the button role, the bottom-right placement rule, the
  `+` buy glyph, and the comment naming upgrades. The shared frame/pseudo-element rules for the remaining
  surfaces are unchanged.
- `game-view.css`: removed `--upgrade-green`, `--motion-upgrade-pulse-ms`, the z-index/icon/scrollbar/
  focus-ring/reduced-motion members, the whole upgrades style block, the 721–1024 px upgrades lift, the
  phone upgrades rule, the phone support-link lift and the `data-customization-open` hide. Kept the
  `.support-link` 5rem / `.phase-announcement` 1.5rem / `.customization-panel:not([data-reveal-active])`
  8.5rem + `calc(60vh - 4.5rem)` band and the phone customization 8.5rem + `calc(45vh - 3.5rem)` rules.
  Updated the file/motion/band/scrollbar/mobile comments to the post-removal state.
- `theme.ts`/`theme.test.ts`: removed `UPGRADE_GREEN` and its contrast test; the reference HUD token
  wording and mirror are now eight.
- Both CSS tests: exact remaining rule lists, derived clearance identities (link/toggle/announcement,
  hangar lift = max-height reduction), absence guards for every upgrade selector/token/glyph and the
  removed `data-customization-open` hide, and retained customization/support-link guards.
Decisions:
- `tasks.md` T5 `files_owned` includes `ui/theme.ts` and `ui/theme.test.ts`, and T5 acceptance includes
  AC-1 (theme token); the orchestration brief listed only the four CSS files, so the two theme files were
  implemented and are staged with T5 (T4 explicitly did not own them).
- The frontend workspace has no `lint` script (`npm run lint -w @cubeclicker/frontend` exits 1 with
  "Missing script: lint"); the equivalent frontend-scoped `npx eslint src/frontend` was run. Root
  `npm run lint` is T8's job and was not run because T3 may be editing the backend in parallel.
- `VITE_DONATION_URL` was passed on the compose command line for the manual check only (no `.env*` file
  read, edited or created), so the retained `main[data-support-link='true']` band rules were exercised by
  the real app rather than only by static guards.
- Screenshots stay under `/tmp/opencode/t5-viewport/` and are not committed: T5's write scope is the six
  source files plus this log.

## Evidence

All commands run from the repository root on 2026-12-03, on `feat/remove-upgrades`.

### `npm run lint -w @cubeclicker/frontend` → exit 1 (script absent)

```
> npm error Lifecycle script `lint` failed with error:
> npm error workspace @cubeclicker/frontend
> npm error location /var/home/raultorraco/Documents/Projects/CubeClicker/src/frontend
> npm error Missing script: "lint"
```

Frontend-scoped equivalent (root ESLint config, frontend paths only) — exit 0, no output:

```
$ npx eslint src/frontend
EXIT:0
```

### `npm run typecheck -w @cubeclicker/frontend` → exit 0

```
> typecheck
> tsc --noEmit
```

### Focused T5 tests → exit 0 (178 tests, 3 files)

`npm test -w @cubeclicker/frontend -- src/ui/app.css.test.ts src/ui/game-view.css.test.ts src/ui/theme.test.ts`

```
 ✓ src/ui/theme.test.ts (16 tests) 6ms
 ✓ src/ui/app.css.test.ts (47 tests) 146ms
 ✓ src/ui/game-view.css.test.ts (115 tests) 392ms

 Test Files  3 passed (3)
      Tests  178 passed (178)
```

### `env -u VITE_DONATION_URL npm run coverage -w @cubeclicker/frontend` → exit 0

```
 Test Files  82 passed (82)
      Tests  2840 passed (2840)
 % Coverage report from v8
-------------------|---------|----------|---------|---------|
File               | % Stmts | % Branch | % Funcs | % Lines |
-------------------|---------|----------|---------|---------|
All files          |   97.26 |    96.81 |   98.57 |   97.26 |
 src/ui/theme.ts   |     100 |      100 |     100 |     100 |
 src/game/engine.ts|   99.48 |      100 |     100 |   99.48 |
 src/game/session.ts|  91.82 |    98.91 |   97.56 |   91.82 |
 src/multiplayer/protocol.ts| 93.12 | 97.28 | 95.34 | 93.12 |
-------------------|---------|----------|---------|---------|
```

Thresholds ≥ 80 statements / branches / functions / lines are met by the workspace aggregate
(97.26 / 96.81 / 98.57 / 97.26); no coverage exclusion or configuration was added. The complete raw log
(656 lines, including the pre-existing jsdom WebGL/`getContext` stderr noise) is at
`/tmp/opencode/t5-coverage.txt`.

### `npm run build -w @cubeclicker/frontend` → exit 0

```
✓ 116 modules transformed.
dist/assets/index-ga3cTWRK.css   45.53 kB │ gzip:  8.14 kB
✓ built in 1.51s
entry index assets/index-mthCkWoY.js raw=106956 gzip=32514
initial files=2 raw=328655 gzip=101470 budget=150000
three assets/three-Ddozhxko.js raw=610563 gzip=154647 budget=165000
total files=6 raw=1022788 gzip=286078 budget=300000
Bundle budget OK.
```

### Removal grep (AC-2 production identifiers) — zero matches

```
$ rg -n "UpgradesPanel|upgrades-panel|upgrades-title|upgrades-balance|upgrade-row|upgrade-pip|upgrade-buy|data-affordable|data-purchased|data-filled|--upgrade-green|--motion-upgrade-pulse-ms" src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx'
AC2_GREP_EXIT:1        # no matches

$ rg -n "UPGRADE_GREEN" src/frontend/src --glob '!*.test.ts' --glob '!*.test.tsx'
THEME_GREP_EXIT:1      # no matches
```

`rg -ni "upgrad" src/frontend/src/ui` now matches only the intentional absence guards/titles in
`app.css.test.ts` and `game-view.css.test.ts` (the two `removes every upgrade…` guards and the upgrade
removal-guards describe); both stylesheets and both production test targets contain no upgrade wording.

### Manual viewport check (real Chrome + real app)

Google Chrome 158.0.8127.107 (Flatpak) headless over CDP (`--headless=new --remote-debugging-port=9222
--remote-allow-origins='*'`), driving the real Vite dev stack. The compose frontend was started with
`VITE_DONATION_URL=https://example.com/` on the command line so the real support link and
`main[data-support-link='true']` band apply; the backend answered `GET /healthz` with
`{"status":"ok"}`. A guest joined the welcomed shell, and at each viewport the real
`.customization-toggle` was clicked to open the hangar, measured, screenshotted, then clicked again to
close and measured. The full raw driver output and `result.json` are at `/tmp/opencode/t5-manual.txt`
and `/tmp/opencode/t5-viewport/result.json`; screenshots are
`/tmp/opencode/t5-viewport/{1280x720,768x1024,375x667}-{closed,open}.png`.

| Viewport | State | Panel rect (x, y, w × h) | Panel `bottom` | Panel `max-height` | Support-link top | Panel-bottom → link-top gap | z: panel / link / toggle | Overlaps | Upgrade elements |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1280×720 | closed | none | — | — | 660 | — | — / 4 / 21 | — | 0 |
| 1280×720 | open | 16, 224, 352 × 432 | 64px (4rem) | 432px (60vh) | 660 | 4px | 3 / 4 / 21 | none; inside viewport | 0 |
| 768×1024 | closed | none | — | — | 900 | — | — / 4 / 21 | — | 0 |
| 768×1024 | open | 16, 345.61, 352 × 542.39 | 136px (8.5rem) | 542.4px (`calc(60vh - 4.5rem)`) | 900 | 12px | 3 / 4 / 21 | none; inside viewport | 0 |
| 375×667 | closed | none | — | — | 543 | — | — / 4 / 21 | — | 0 |
| 375×667 | open | 16, 286.86, 343 × 244.14 | 136px (8.5rem) | 244.15px (`calc(45vh - 3.5rem)`) | 543 | 12px | 3 / 4 / 21 | none; inside viewport | 0 |

Derived raw values from the run:

```
1280×720 open:  panel bottom 656, support-link top 660, toggle top 660,
                maxHeight 432px, overlaps {supportLink:false, toggle:false, phaseAnnouncement:false, insideViewport:true}
768×1024 open:  panel bottom 888, support-link top 900, maxHeight 542.4px (= 614.4 − 72),
                overlaps {supportLink:false, toggle:false, phaseAnnouncement:false, insideViewport:true}
375×667 open:   panel bottom 531, support-link top 543, maxHeight 244.15px (= 300.15 − 56),
                overlaps {supportLink:false, toggle:false, phaseAnnouncement:false, insideViewport:true}
all states:     document.scrollWidth == viewport width, scrollHeight == viewport height,
                mainSupport "true", mainCustomizationOpen "false"/"true" matches the state,
                upgradeElementCount 0
```

The 768×1024 open measurement proves the retained 721–1024 px band (link 5rem, announcement 1.5rem,
customization 8.5rem with `calc(60vh - 4.5rem)`); the 375×667 open measurement proves the retained
phone rule (8.5rem with `calc(45vh - 3.5rem)`); the 1280×720 open measurement proves the customization
base (4rem/60vh) and the 4 px gap above the always-visible toggle/link.

Environment note: the compose stack's own healthchecks report `unhealthy` on this host because
`podman exec` fails with `crun: write to /proc/self/oom_score_adj: Permission denied`; the containers
themselves are reachable (frontend 200, DB port open, backend `/healthz` 200 after a manual
`podman start`). This is a host/container-runtime issue, not an application failure, and was bypassed
only for the manual check. The containers were started for the check and are left in the
pre-existing stopped state afterwards.

## Acceptance audit

- AC-1 (theme token) → met: `UPGRADE_GREEN` is gone from `ui/theme.ts`; the four remaining exact
  `:root`/theme-mirror tests pin eight tokens; the production `UPGRADE_GREEN` grep is zero.
- AC-2 (CSS half) → met: both stylesheets contain no upgrade selector, variable, grouped-selector
  member, placement, glyph, scrollbar entry, focus-ring member or reduced-motion entry; the production
  AC-2 grep is zero; the new absence guards fail on any reintroduction; the real welcomed app has
  `upgradeElementCount: 0` at all three viewports in both states.
- AC-14 → met: `app.css.test.ts` asserts the customization base `bottom: calc(4rem + …)` /
  `max-height: 60vh`; `game-view.css.test.ts` asserts the 721–1024 px band exactly (`.support-link`
  5rem, `.phase-announcement` 1.5rem, `.customization-panel:not([data-reveal-active='true'])` 8.5rem +
  `calc(60vh - 4.5rem)`) and the phone customization rule (8.5rem + `calc(45vh - 3.5rem)`); no
  `.upgrades-panel` rule or `main[data-customization-open='true'] .upgrades-panel` hide remains; the
  manual 768/375 measurements match the declarations.
- Testing bar / Definition of Done → met: unit + integration CSS tests updated, concrete expected
  values and exact selector lists only, no wildcard matchers, no coverage exclusions, raw evidence
  above, focused 178 tests and 2840 workspace tests green, coverage 97.26/96.81/98.57/97.26.

Deviations from spec: none in behavior. The two theme files are T5's per `tasks.md`/T5 notes/AC-1
(the orchestration brief listed only four CSS files); the frontend lint workspace script is absent, so
the frontend-scoped `npx eslint` equivalent was used; the manual check passed `VITE_DONATION_URL` on the
compose command line and left its screenshots in `/tmp` rather than committing new artifacts.
