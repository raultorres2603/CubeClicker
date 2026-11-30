/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DeferredFreeLootboxPanel,
  type FreeLootboxPanelModule,
  type LoadFreeLootboxPanel,
} from './DeferredFreeLootboxPanel';
import type { AdsConfig } from '../ads/config';
import type { AdProvider } from '../ads/provider';
import type { FreeLootboxPanelProps } from './FreeLootboxPanel';

/**
 * Deferred free-lootbox loader integration tests (AC-4): a fake panel module behind the
 * injected loader proves the async lifecycle (loading, resolved, rejected, retry) and that
 * the chunk is only requested when the wrapper mounts — the `App` shape while the panel is
 * closed.
 */

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function FakePanel(props: FreeLootboxPanelProps): ReactElement {
  return (
    <section className="free-lootbox-panel" data-mode={props.mode} aria-label="Fake panel">
      <p>Fake free lootbox panel</p>
      <button type="button" onClick={props.onClose}>
        Close
      </button>
    </section>
  );
}

/** The App-shaped mount gate: the wrapper exists only while the panel is open. */
function ClosedByDefault({
  loadPanel,
}: {
  loadPanel: LoadFreeLootboxPanel;
}): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open free lootbox
      </button>
      {open ? <DeferredFreeLootboxPanel loadPanel={loadPanel} adsConfig={ADS_CONFIG} adProvider={AD_PROVIDER} mode="guest" onClaim={() => {}} onSignIn={() => {}} onClose={() => {}} /> : null}
    </div>
  );
}

afterEach(() => {
  cleanup();
});

const ADS_CONFIG: AdsConfig = {
  enabled: false,
  client: null,
  provider: 'fake',
  supportUrl: null,
};

const AD_PROVIDER: AdProvider = {
  init: async () => true,
  isReady: () => true,
  showRewarded: () => {},
};

describe('DeferredFreeLootboxPanel (AC-4)', () => {
  it('renders the resolved panel and forwards the existing props', async () => {
    const onClose = vi.fn();
    const loadPanel = vi.fn<LoadFreeLootboxPanel>().mockResolvedValue({
      FreeLootboxPanel: FakePanel,
    });

    render(
      <DeferredFreeLootboxPanel
        loadPanel={loadPanel}
        mode="account"
        adProvider={{ init: async () => true, isReady: () => true, showRewarded: () => {} }}
        adsConfig={{ enabled: true, client: null, provider: 'fake', supportUrl: null }}
        onClaim={() => {}}
        onSignIn={() => {}}
        onClose={onClose}
      />,
    );

    expect(loadPanel).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('Loading free lootbox…');

    const text = await screen.findByText('Fake free lootbox panel');
    const panel = text.closest('section');
    expect(panel?.className).toBe('free-lootbox-panel');
    expect(panel?.getAttribute('data-mode')).toBe('account');
    expect(screen.queryByRole('status')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the pinned loading status until the panel import resolves', async () => {
    const pending = deferred<FreeLootboxPanelModule>();
    const loadPanel = vi.fn<LoadFreeLootboxPanel>().mockReturnValue(pending.promise);

    render(
      <DeferredFreeLootboxPanel
        loadPanel={loadPanel}
        adsConfig={ADS_CONFIG}
        adProvider={AD_PROVIDER}
        mode="guest"
        onClaim={() => {}}
        onSignIn={() => {}}
        onClose={() => {}}
      />,
    );

    const status = screen.getByRole('status');
    expect(status.tagName).toBe('SECTION');
    expect(status.className).toBe('free-lootbox-panel free-lootbox-panel-status');
    expect(status.getAttribute('aria-label')).toBe('Free lootbox');
    expect(status.textContent).toBe('Loading free lootbox…');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.querySelectorAll('[data-mode]')).toHaveLength(0);

    await act(async () => {
      pending.resolve({ FreeLootboxPanel: FakePanel });
      await pending.promise;
    });

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Fake free lootbox panel').tagName).toBe('P');
  });

  it('shows the pinned alert when the import rejects', async () => {
    const loadPanel = vi
      .fn<LoadFreeLootboxPanel>()
      .mockRejectedValue(new Error('chunk load failed'));

    render(
      <DeferredFreeLootboxPanel
        loadPanel={loadPanel}
        adsConfig={ADS_CONFIG}
        adProvider={AD_PROVIDER}
        mode="guest"
        onClaim={() => {}}
        onSignIn={() => {}}
        onClose={() => {}}
      />,
    );

    const alert = await screen.findByRole('alert');
    expect(alert.tagName).toBe('SECTION');
    expect(alert.className).toBe('free-lootbox-panel free-lootbox-panel-error');
    expect(alert.textContent).toBe('Free lootbox could not be loaded. Try again');
    expect(screen.queryByRole('status')).toBeNull();
    expect(loadPanel).toHaveBeenCalledTimes(1);
  });

  it('re-runs the loader on Try again and renders the panel when the retry resolves', async () => {
    const retry = deferred<FreeLootboxPanelModule>();
    const loadPanel = vi
      .fn<LoadFreeLootboxPanel>()
      .mockRejectedValueOnce(new Error('chunk load failed'))
      .mockReturnValueOnce(retry.promise);

    render(
      <DeferredFreeLootboxPanel
        loadPanel={loadPanel}
        adsConfig={ADS_CONFIG}
        adProvider={AD_PROVIDER}
        mode="guest"
        onClaim={() => {}}
        onSignIn={() => {}}
        onClose={() => {}}
      />,
    );

    await screen.findByRole('alert');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(loadPanel).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Loading free lootbox…');

    await act(async () => {
      retry.resolve({ FreeLootboxPanel: FakePanel });
      await retry.promise;
    });

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Fake free lootbox panel').tagName).toBe('P');
    expect(loadPanel).toHaveBeenCalledTimes(2);
  });

  it('resolves the real panel through the production dynamic loader', async () => {
    render(
      <DeferredFreeLootboxPanel
        mode="guest"
        adsConfig={ADS_CONFIG}
        adProvider={AD_PROVIDER}
        onClaim={() => {}}
        onSignIn={() => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByRole('status').textContent).toBe('Loading free lootbox…');
    expect((await screen.findByText('Daily free lootbox')).textContent).toBe(
      'Daily free lootbox',
    );
    expect(screen.getByText('Sign in to claim your free lootbox').textContent).toBe(
      'Sign in to claim your free lootbox',
    );
  });

  it('never calls loadPanel while the free-lootbox toggle is closed', async () => {
    const loadPanel = vi.fn<LoadFreeLootboxPanel>().mockResolvedValue({
      FreeLootboxPanel: FakePanel,
    });

    render(<ClosedByDefault loadPanel={loadPanel} />);

    expect(loadPanel).toHaveBeenCalledTimes(0);
    expect(screen.queryByRole('status')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Open free lootbox' }));

    expect(loadPanel).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('Loading free lootbox…');

    const text = await screen.findByText('Fake free lootbox panel');
    expect(text.closest('section')?.className).toBe('free-lootbox-panel');
  });
});
