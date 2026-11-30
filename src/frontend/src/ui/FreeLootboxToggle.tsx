import type { ReactElement } from 'react';

/**
 * The dedicated `Free lootbox` entry (spec AC-4).
 *
 * Pinned markup contract: a real `<button type="button">` carrying
 * `class="free-lootbox-toggle"` and `aria-expanded={open}`, with the exact visible label
 * `Free lootbox`. It owns no state and only forwards one activation to `onToggle`;
 * `App` (T11) owns the open/closed state and renders `DeferredFreeLootboxPanel` only while
 * open. `app.css` owns the bottom-centre placement and 44 px target, `game-view.css` the
 * `:focus-visible` ring.
 */
export function FreeLootboxToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}): ReactElement {
  return (
    <button
      type="button"
      className="free-lootbox-toggle"
      aria-expanded={open}
      onClick={onToggle}
    >
      Free lootbox
    </button>
  );
}
