import { useEffect, useState, type ComponentType, type ReactElement } from 'react';

import type { FreeLootboxPanelProps } from './FreeLootboxPanel';

/**
 * The module shape the deferred loader resolves. The panel's props are imported as a type
 * only: a value import would pull `FreeLootboxPanel` (and the mirrored v3 catalog it reads)
 * back into the entry graph (AC-4).
 */
export interface FreeLootboxPanelModule {
  FreeLootboxPanel: ComponentType<FreeLootboxPanelProps>;
}

/** Test seam: production resolves the real panel chunk, tests resolve a fake one. */
export type LoadFreeLootboxPanel = () => Promise<FreeLootboxPanelModule>;

export interface DeferredFreeLootboxPanelProps extends FreeLootboxPanelProps {
  /**
   * The chunk loader. Defined as a module-scope default so the effect dependency is stable
   * across renders; tests inject their own deferred/rejected loader.
   */
  loadPanel?: LoadFreeLootboxPanel;
}

/** The production loader: the only static reference to the panel's dynamic chunk. */
const loadFreeLootboxPanel: LoadFreeLootboxPanel = () => import('./FreeLootboxPanel');

/**
 * The free-lootbox panel behind a dynamic import (AC-4).
 *
 * `App` renders this wrapper only while the free lootbox is open, so a closed panel never
 * requests the chunk. A pending import renders the pinned `Loading free lootbox…` status; a
 * rejection renders the pinned `Free lootbox could not be loaded.` alert with a `Try again`
 * button that re-runs the loader; a resolved import renders the existing panel with the
 * forwarded props unchanged.
 *
 * The resolved component is stored through the updater form
 * (`setComponent(() => module.FreeLootboxPanel)`) so React never invokes the component as an
 * updater function.
 */
export function DeferredFreeLootboxPanel({
  loadPanel = loadFreeLootboxPanel,
  ...panelProps
}: DeferredFreeLootboxPanelProps): ReactElement {
  const [Component, setComponent] = useState<ComponentType<FreeLootboxPanelProps> | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // A retry re-enters the loading state before the second import settles.
    setFailed(false);
    void loadPanel().then(
      (module) => {
        if (cancelled) {
          return;
        }
        setComponent(() => module.FreeLootboxPanel);
      },
      () => {
        if (cancelled) {
          return;
        }
        setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [loadPanel, attempt]);

  if (Component !== null) {
    return <Component {...panelProps} />;
  }

  if (failed) {
    return (
      <section
        className="free-lootbox-panel free-lootbox-panel-error"
        aria-label="Free lootbox"
        role="alert"
      >
        Free lootbox could not be loaded.{' '}
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>
          Try again
        </button>
      </section>
    );
  }

  return (
    <section
      className="free-lootbox-panel free-lootbox-panel-status"
      aria-label="Free lootbox"
      role="status"
    >
      Loading free lootbox…
    </section>
  );
}
