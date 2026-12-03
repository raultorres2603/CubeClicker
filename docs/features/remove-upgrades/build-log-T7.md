# Build log — T7 — Documentation pass

Task: T7 (2026-12-03)
Branch: `feat/remove-upgrades`
Base commit: `f0d8072` (T6)

Files changed:
- `docs/product/glossary.md`
- `docs/product/vision.md`
- `docs/architecture/realtime.md`
- `docs/architecture/observability.md`
- `docs/architecture/frontend-rendering.md`
- `docs/architecture/deployment.md`
- `docs/architecture/vercel-render-neon.md`
- `docs/features/remove-upgrades/build-log-T7.md` (this log)

Sketch (≤5 lines):
- Product docs: delete the `upgrade`/`upgrades` glossary entries, restate `points` as the click
  score distinct from coins, drop upgrades from the appearance-privacy list, and replace the vision
  loop with the shipped click → coins → lootboxes → customize loop.
- `realtime.md`: economy coalescing (one revision guard, no purchase flush), reconnect snapshot,
  fast-clear predicate, leaderboard privacy/clipping, and appearance privacy all move to the
  post-removal contract; keep the "WebSocket upgrade" wording untouched.
- `observability.md`: drop the two upgrade labels, delete the upgrade-rejection row, and restate
  the catalog count 30 → 29 (the shipped catalog is 29).
- `frontend-rendering.md`: remove the upgrades panel from the layer table and name only the
  customization panel in the support-link band.
- Deployment docs: keep the historical seven-at-provisioning sentence and append the current set
  (eight), change the future re-provisioning step to eight, record the single owner-approved
  destructive drop as the dormant `upgrades` column, and add the exact Q-5 cutover sentence.

What changed & why:
- `glossary.md`: removed both upgrade entries; `points` is now the core clicker score (the HUD click
  total), explicitly distinct from coins, with an example that no longer promises an upgrade; the
  appearance projection privacy list is now "inventory counts, coins and account identity". Also
  corrected the motion-token count 21 → 20: T5 removed `--motion-upgrade-pulse-ms`, and the guard
  now asserts twenty CSS-mapped tokens (`game-view.css.test.ts`); leaving 21 would be a stale live
  claim caused directly by this removal.
- `vision.md`: core loop replaced with `Click a cube → earn points and coins → complete cubes to
  earn lootboxes → open lootboxes and customize your ship → repeat.` (the shipped loop).
- `realtime.md`: economy coalescing now describes one `lastAppliedRevision` guard, removal of the
  purchase flush/upgrade revision guard, `customizationUpdate` as the one remaining immediate
  message, and the write catalog without `purchaseUpgrade`; the reconnect welcome carries
  economy only; the fast-clear predicate is `elapsedMs <= thresholdSeconds(previousGridSize) *
  1000`; the leaderboard exclusion paragraph no longer says income is upgrade-scaled or that
  upgrades are ranked/read; the short-viewport clipping sentence now names the open customization
  panel (later in the DOM at the same layer, so it paints above the leaderboard); leaderboard and
  appearance privacy lists no longer name upgrade levels.
- `observability.md`: received label list drops `purchaseUpgrade`, encoded list drops
  `upgradesUpdate`, the `cubeclicker_upgrade_revision_rejections_total` row is deleted, and both
  "exactly 30 metrics" statements become 29 (the shipped `METRIC_DEFINITIONS` catalog is 29).
- `frontend-rendering.md`: the layer-3 panel list no longer names upgrades; the 721–1024 px band
  names only the customization panel (lift `8.5rem`, max-height reduced by `4.5rem`) and the phone
  band names the customization panel and its reveal sheet (`8.5rem`, max-heights reduced by
  `3.5rem`), matching the T5 CSS.
- `deployment.md`: appended "The current migration set is eight." to the historical
  seven-at-provisioning bullet; replaced the add-only policy with "Migrations are forward-only;
  add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the
  dormant `upgrades` column)."; added the exact Q-5 cutover sentence as a § Neon migrations bullet.
- `vercel-render-neon.md`: replaced the Neon-contract and rollback add-only policy sentences with
  the same exception wording; appended "The current migration set is eight." to the historical
  seven-at-provisioning bullet; changed the future re-provisioning step to "apply the eight
  numbered migrations" / "the eight names"; added the exact Q-5 cutover sentence after the Neon
  contract bullet.

Decisions:
- The Q-5 sentence is the verbatim T7 sentence used as its own bullet in both deployment docs, so
  the wording is identical and easy to audit; the surrounding section supplies context.
- The migration-policy exception is phrased identically in all three occurrences and always names
  the dormant `upgrades` column, never the forbidden "upgrade levels"/"upgrade multiplier" phrases.
- The historical seven-at-provisioning sentences at `deployment.md` line 84 and
  `vercel-render-neon.md` line 164 are byte-identical to before; the new current-eight sentence is
  appended after them. The future re-provisioning step is the only count that changed.
- `docs/features/README.md` is not edited (orchestrator-owned historical ledger). Proposed row for
  the orchestrator to append at acceptance (see § Proposed feature-index diff below); the
  orchestrator also updates the three upgrade rows (`spending-upgrades`,
  `upgrades-panel-bottom-right`, `upgrades-buy-icon`) per AC-16.
- Status/tasks/reviews/build logs of other tasks and historical feature artifacts were not touched.

Evidence:

- `npm run lint` → exit 0:
```
> lint
> eslint .
```

- `npm run test -w @cubeclicker/frontend` → exit 1, and the failure is the host shell's exported
  `VITE_DONATION_URL` (pre-existing host condition recorded in `build-log-T6.md`), not a docs
  change: all 8 failures are the donation support-link goldens, which expect
  `data-support-link="false"` and receive `data-support-link="true"` plus the `ko-fi.com` anchor.
```
printenv VITE_DONATION_URL
https://ko-fi.com/raultorres26

 Test Files  1 failed | 81 passed (82)
      Tests  8 failed | 2832 passed (2840)
```

- `env -u VITE_DONATION_URL npm run test -w @cubeclicker/frontend` (documented unset default, same
  form used by T6) → exit 0:
```
 Test Files  82 passed (82)
      Tests  2840 passed (2840)
   Duration  3.58s
```
  (The log contains the pre-existing `Not implemented: HTMLCanvasElement's getContext()` /
  `THREE.WebGLRenderer: Error creating WebGL context.` environment warnings; the suite still
  reports 82/82 files and 2840/2840 tests passed.)

- `! rg -ni "upgrad" docs/product/glossary.md docs/product/vision.md docs/architecture/frontend-rendering.md docs/architecture/realtime.md` → zero matches (rg exit 1):
```
$ rg -ni "upgrad" docs/product/glossary.md docs/product/vision.md docs/architecture/frontend-rendering.md docs/architecture/realtime.md
EXIT=1
```

- `! rg -ni "purchaseUpgrade|upgradesUpdate|upgrade levels|upgrade multiplier|upgrade-scaled|rank upgrades|upgrades panel|--upgrade|cubeclicker_upgrade|UPGRADE_GREEN|upgrade_revision" README.md docs/product docs/architecture` → zero matches (rg exit 1):
```
$ rg -ni "purchaseUpgrade|upgradesUpdate|upgrade levels|upgrade multiplier|upgrade-scaled|rank upgrades|upgrades panel|--upgrade|cubeclicker_upgrade|UPGRADE_GREEN|upgrade_revision" README.md docs/product docs/architecture
EXIT=1
```

- `rg -n "add-only except" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` → both docs (3 occurrences):
```
docs/architecture/vercel-render-neon.md:36:- **Neon contract.** ... Migrations are forward-only; add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the dormant `upgrades` column). ...
docs/architecture/vercel-render-neon.md:378:- Migrations are forward-only; add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the dormant `upgrades` column); there are no automatic down migrations.
docs/architecture/deployment.md:88:- Migrations are forward-only; add-only except the single owner-approved destructive drop in `008_drop_upgrades.sql` (the dormant `upgrades` column). ...
```

- `rg -n "owner-approved destructive" docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` → both docs (same three lines above); `! rg -n "forward-only and add-only" ...` → zero matches (exit 1).

- Q-5 cutover phrases, each present in both docs (verbatim sentence at `deployment.md:89` and `vercel-render-neon.md:37`):
```
=== pre-migration Neon PITR ===
docs/architecture/deployment.md:89:- Q-5 cutover: record a pre-migration Neon PITR/branch checkpoint, stop/suspend the Render backend before the CI migration, run migrate → Render deploy → frontend deploy, confirm no old backend serves against the dropped column, then resume traffic and run the deployed smoke.
docs/architecture/vercel-render-neon.md:37:- Q-5 cutover: record a pre-migration Neon PITR/branch checkpoint, stop/suspend the Render backend before the CI migration, run migrate → Render deploy → frontend deploy, confirm no old backend serves against the dropped column, then resume traffic and run the deployed smoke.
```
  (`stop/suspend the Render backend before the CI migration`, `no old backend serves against the
  dropped column`, and `resume traffic and run the deployed smoke` each matched both docs.)

- Migration counts:
```
=== migrated with the seven numbered migrations (historical, expect both) ===
docs/architecture/vercel-render-neon.md:165:- The Neon `production` branch is not protected on the free plan. ... migrated with the seven numbered migrations and zero application rows at provisioning; it is never created, deleted or branched from `development`. The current migration set is eight.
docs/architecture/deployment.md:84:- One Neon project with the `production` branch (... migrated with the seven numbered migrations and zero application rows at provisioning) ... The current migration set is eight.

=== current migration set is eight (expect both) ===
docs/architecture/deployment.md:84:... The current migration set is eight.
docs/architecture/vercel-render-neon.md:165:... The current migration set is eight.

=== apply the eight numbered migrations|eight names (future step) ===
docs/architecture/vercel-render-neon.md:212:1. **Neon:** ... apply the eight numbered migrations, and verify `schema_migrations` has the eight names with the four application tables at zero rows.

$ rg -n "apply the seven numbered migrations|schema_migrations.*seven names" docs/architecture/vercel-render-neon.md
EXIT=1
```

- `git diff --stat -- docs/architecture/deployment.md docs/architecture/vercel-render-neon.md` (reviewed line by line):
```
 docs/architecture/deployment.md         | 5 ++-
 docs/architecture/vercel-render-neon.md | 9 ++--
```

  Review result: the deployment diff contains only (a) the appended current-eight sentence on the
  historical seven-at-provisioning bullet per doc, (b) the add-only policy replacement in the three
  pinned occurrences (deployment `88`; vercel `36`, `377`/`378`), (c) the verbatim Q-5 cutover
  sentence in both docs, and (d) the future re-provisioning step `seven → eight` with
  "apply the eight numbered migrations" and "the eight names". No other migration-count sentence
  changed; the SMTP row's "these seven names" was not touched.

- Overall documentation diff (7 owned files):
```
 docs/architecture/deployment.md         |  5 ++-
 docs/architecture/frontend-rendering.md |  4 +-
 docs/architecture/observability.md      |  9 ++--
 docs/architecture/realtime.md           | 74 ++++++++++++++------------------
 docs/architecture/vercel-render-neon.md |  9 ++--
 docs/product/glossary.md                | 18 ++------
 docs/product/vision.md                  |  2 +-
 7 files changed, 52 insertions(+), 68 deletions(-)
```

- `git diff --name-only -- docs/features/spending-upgrades docs/features/upgrades-panel-bottom-right docs/features/upgrades-buy-icon` → empty (exit 0); `git diff --name-only -- docs` lists only the seven owned docs plus the orchestrator-owned `remove-upgrades/status.md` and `tasks.md` that this task did not touch or stage.

- Observability catalog row count after the deletion:
```
$ rg -c '^\| `cubeclicker_' docs/architecture/observability.md
29
```
  (matches `src/backend/src/observability/metrics.ts` "exactly the 29 metrics".)

Acceptance audit:
- AC-16 → met. The four feature docs have zero case-insensitive `upgrad` matches; the live
  feature-term negative grep over `README.md`, `docs/product` and `docs/architecture` is zero; the
  deployment docs keep the historical seven-at-provisioning statements, state the current set is
  eight, apply eight in the future re-provisioning step, record the single owner-approved
  destructive-drop exception as the dormant `upgrades` column, and contain the verbatim Q-5
  PITR/maintenance cutover sentence with no old backend serving against the dropped column.
  Historical feature artifacts are unchanged. `docs/features/README.md` was not edited; the
  proposed row follows.

Proposed feature-index diff (orchestrator-owned; builder does not apply):
```diff
@@ docs/features/README.md
 | donation-button-bottom-center-restyle | Donation Button Reposition & Restyle (bottom-centre support button) | accepted | 2026-12-01 |
+| remove-upgrades | Remove Upgrades Feature (delete upgrade catalog, purchase path, persisted column, panel/CSS and metrics; live docs at the eight-migration state) | accepted | 2026-12-03 |
```
The orchestrator also updates the three existing upgrade rows (`spending-upgrades`,
`upgrades-panel-bottom-right`, `upgrades-buy-icon`) per AC-16; this task does not edit the ledger.

Deviations from spec:
- The pinned bare `npm run test -w @cubeclicker/frontend` fails only because the host shell exports
  `VITE_DONATION_URL=https://ko-fi.com/raultorres26`, which flips the pre-existing donation-link
  goldens; running the same command with the variable unset (the documented default, the form T6
  used for coverage) is green at 82/82 files and 2840/2840 tests. No test was changed or weakened.
- `glossary.md`'s motion-token count 21 → 20 is an accuracy correction directly caused by T5's
  removal of the upgrade pulse token; T7's notes enumerate the glossary upgrade entries, `points`
  and appearance privacy but do not name the count. Leaving 21 would contradict the shipped
  20-token mirror and the CSS guard, so it was fixed in this owned file.
- Everything else follows T7's notes exactly; no wording was invented for the migration policy or
  the cutover (both are the pinned strings).
