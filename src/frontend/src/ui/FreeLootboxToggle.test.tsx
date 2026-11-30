/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FreeLootboxToggle } from './FreeLootboxToggle';

afterEach(() => {
  cleanup();
});

/**
 * FreeLootboxToggle tests (AC-4, AC-30): the exact native-button markup, the
 * `aria-expanded` state and keyboard operability.
 */

describe('FreeLootboxToggle markup (AC-4)', () => {
  it('renders the closed toggle as one native button with the pinned class and label', () => {
    const html = renderToStaticMarkup(<FreeLootboxToggle open={false} onToggle={() => {}} />);

    expect(html).toBe(
      '<button type="button" class="free-lootbox-toggle" aria-expanded="false">Free lootbox</button>',
    );
  });

  it('sets aria-expanded to true when open', () => {
    const html = renderToStaticMarkup(<FreeLootboxToggle open onToggle={() => {}} />);

    expect(html).toBe(
      '<button type="button" class="free-lootbox-toggle" aria-expanded="true">Free lootbox</button>',
    );
  });

  it('renders exactly one focusable button with the exact accessible name', () => {
    const { container } = render(<FreeLootboxToggle open={false} onToggle={() => {}} />);
    const button = screen.getByRole('button', { name: 'Free lootbox' });

    expect(container.querySelectorAll('button')).toHaveLength(1);
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('class')).toBe('free-lootbox-toggle');
    expect(button.textContent).toBe('Free lootbox');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('reflects the open prop on aria-expanded across a re-render', () => {
    const { rerender } = render(<FreeLootboxToggle open={false} onToggle={() => {}} />);
    const button = screen.getByRole('button', { name: 'Free lootbox' });

    rerender(<FreeLootboxToggle open onToggle={() => {}} />);

    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('FreeLootboxToggle interaction (AC-4, AC-30)', () => {
  it('calls onToggle exactly once per click', async () => {
    const onToggle = vi.fn();
    render(<FreeLootboxToggle open={false} onToggle={onToggle} />);

    await userEvent.click(screen.getByRole('button', { name: 'Free lootbox' }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Free lootbox' }));
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it('is keyboard operable: tab focus plus Enter activates it once', async () => {
    const onToggle = vi.fn();
    render(<FreeLootboxToggle open={false} onToggle={onToggle} />);
    const button = screen.getByRole('button', { name: 'Free lootbox' });

    await userEvent.tab();
    expect(document.activeElement).toBe(button);

    await userEvent.keyboard('{Enter}');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('activates once with Space as well', async () => {
    const onToggle = vi.fn();
    render(<FreeLootboxToggle open={false} onToggle={onToggle} />);
    const button = screen.getByRole('button', { name: 'Free lootbox' });

    button.focus();
    await userEvent.keyboard(' ');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
