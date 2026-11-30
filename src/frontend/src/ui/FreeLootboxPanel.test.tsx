/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AdsConfig } from '../ads/config';
import { createFakeConsentGate } from '../ads/consent';
import { createFakeAdProvider } from '../ads/fake-provider';
import { createAdMetrics } from '../ads/metrics';
import type { AdClaimState } from '../ads/pending-claim';
import type { AdProvider, AdRewardedHandlers } from '../ads/provider';
import type { AdRewardState } from '../multiplayer/protocol';
import { FreeLootboxToggle } from './FreeLootboxToggle';
import {
  FreeLootboxPanel,
  FREE_LOOTBOX_NO_AD_COPY,
  FREE_LOOTBOX_SUCCESS_COPY,
  serverRemainingMs,
  type FreeLootboxPanelProps,
} from './FreeLootboxPanel';

/**
 * Free-lootbox panel integration tests (AC-4…AC-8, AC-12, AC-13, AC-22, AC-30, AC-34).
 *
 * Every ad-flow case uses `FakeAdProvider`/a fake consent gate and injects the claim id
 * factory, so no network, script or real ad is involved. The panel is exercised through
 * React's real DOM boundary (render/click/keyboard/timers), not by calling internals.
 */

const SERVER_NOW = '2026-11-28T12:00:00.000Z';
const NEXT_AVAILABLE = '2026-11-29T12:00:00.000Z';

const ADS_ON: AdsConfig = {
  enabled: true,
  client: 'ca-pub-1234567890123456',
  provider: 'fake',
  supportUrl: null,
};

const ADS_OFF: AdsConfig = {
  enabled: false,
  client: null,
  provider: 'fake',
  supportUrl: null,
};

const AVAILABLE: AdRewardState = {
  lastClaimedAt: null,
  nextAvailableAt: null,
  serverTime: SERVER_NOW,
};

const COOLDOWN: AdRewardState = {
  lastClaimedAt: SERVER_NOW,
  nextAvailableAt: NEXT_AVAILABLE,
  serverTime: SERVER_NOW,
};

const IDLE_CLAIM: AdClaimState = { status: 'idle', pending: null, storageWarning: false };

function panelProps(overrides: Partial<FreeLootboxPanelProps> = {}): FreeLootboxPanelProps {
  return {
    mode: 'account',
    adReward: AVAILABLE,
    adClaim: IDLE_CLAIM,
    adsConfig: ADS_ON,
    adProvider: createFakeAdProvider({ mode: 'viewed' }),
    consent: createFakeConsentGate(true),
    supportUrl: null,
    onClaim: () => {},
    onSignIn: () => {},
    onClose: () => {},
    createClaimId: () => 'claim-1',
    ...overrides,
  };
}

function renderPanel(overrides: Partial<FreeLootboxPanelProps> = {}): ReturnType<typeof render> {
  return render(<FreeLootboxPanel {...panelProps(overrides)} />);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('free-lootbox disclosure (AC-5, AC-30)', () => {
  it('renders the title, Ad label, exact reward, derived odds and policy copy', () => {
    renderPanel();

    const panel = screen.getByRole('region', { name: 'Daily free lootbox' });
    expect(panel.tagName).toBe('SECTION');
    expect(panel.className).toBe('free-lootbox-panel');
    expect(screen.getByText('Ad').tagName).toBe('SPAN');

    const reward = screen.getByRole('list', { name: 'Reward' });
    expect(reward.textContent).toBe('+1 lootbox+1 key+25 coins');
    expect(screen.getByText('75% rare / 25% epic').textContent).toBe('75% rare / 25% epic');
    expect(screen.getByText('1,340 lootable parts').textContent).toBe('1,340 lootable parts');
    expect(screen.getByText('Per part: 0.1119% rare / 0.0373% epic').textContent).toBe(
      'Per part: 0.1119% rare / 0.0373% epic',
    );
    expect(screen.getByText('No reward if you do not complete the ad.').textContent).toBe(
      'No reward if you do not complete the ad.',
    );
    expect(screen.getByText('Watch one ad to earn this reward.').textContent).toBe(
      'Watch one ad to earn this reward.',
    );
  });

  it('links privacy, cookies and terms', () => {
    const { container } = renderPanel();

    const links = Array.from(container.querySelectorAll('.free-lootbox-legal a'));
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Privacy', '/privacy.html'],
      ['Cookies', '/cookies.html'],
      ['Terms', '/terms.html'],
    ]);
  });

  it('renders one donation link when the URL is valid and none when it is unset', () => {
    const { container, unmount } = renderPanel({
      supportUrl: 'https://ko-fi.com/cubeclicker',
    });

    const support = Array.from(container.querySelectorAll('a.free-lootbox-support'));
    expect(support).toHaveLength(1);
    expect(support[0]!.textContent).toBe('Support CubeClicker');
    expect(support[0]!.getAttribute('href')).toBe('https://ko-fi.com/cubeclicker');
    expect(support[0]!.getAttribute('target')).toBe('_blank');
    expect(support[0]!.getAttribute('rel')).toBe('noopener noreferrer');
    unmount();

    const { container: withoutSupport } = renderPanel({ supportUrl: null });
    expect(withoutSupport.querySelectorAll('.free-lootbox-support')).toHaveLength(0);
  });

  it('falls back to the config support URL when the prop is omitted', () => {
    const { container } = renderPanel({
      supportUrl: undefined,
      adsConfig: { ...ADS_ON, supportUrl: 'https://github.com/sponsors/raultorres2603' },
    });

    expect(
      container.querySelector('a.free-lootbox-support')?.getAttribute('href'),
    ).toBe('https://github.com/sponsors/raultorres2603');
  });
});

describe('guest gate (AC-8)', () => {
  it('shows the exact sign-in gate without any Watch ad control', () => {
    renderPanel({ mode: 'guest', adReward: null });

    expect(screen.getByText('Sign in to claim your free lootbox').textContent).toBe(
      'Sign in to claim your free lootbox',
    );
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByText('1,340 lootable parts').textContent).toBe('1,340 lootable parts');
  });

  it('calls onSignIn once and never the consent gate or provider', async () => {
    const onSignIn = vi.fn();
    const ensureConsent = vi.fn(async () => true);
    const provider = createFakeAdProvider({ mode: 'viewed' });
    const init = vi.spyOn(provider, 'init');
    const showRewarded = vi.spyOn(provider, 'showRewarded');

    renderPanel({
      mode: 'guest',
      adReward: null,
      consent: { ensureConsent },
      adProvider: provider,
      onSignIn,
    });

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(ensureConsent).toHaveBeenCalledTimes(0);
    expect(init).toHaveBeenCalledTimes(0);
    expect(showRewarded).toHaveBeenCalledTimes(0);
  });
});

describe('cooldown and countdown (AC-6, AC-30)', () => {
  it('shows Available now and enables Watch ad before the first claim', () => {
    renderPanel();

    const timer = screen.getByRole('timer');
    expect(timer.textContent).toBe('Available now');
    expect(timer.getAttribute('aria-live')).toBe('off');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('shows exactly 24:00:00 and disables Watch ad when serverTime equals lastClaimedAt', () => {
    const init = vi.fn(async () => true);
    const showRewarded = vi.fn();

    renderPanel({
      adReward: COOLDOWN,
      adProvider: { init, isReady: () => true, showRewarded },
    });

    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 24:00:00');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(init).toHaveBeenCalledTimes(0);
    expect(showRewarded).toHaveBeenCalledTimes(0);
  });

  it('shows 23:59:59 when 1,001 ms elapsed at receipt', () => {
    renderPanel({
      adReward: {
        lastClaimedAt: SERVER_NOW,
        nextAvailableAt: NEXT_AVAILABLE,
        serverTime: '2026-11-28T12:00:01.001Z',
      },
    });

    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 23:59:59');
  });

  it('decrements locally once per second and becomes available at zero', () => {
    vi.useFakeTimers();
    renderPanel({
      adReward: {
        lastClaimedAt: SERVER_NOW,
        nextAvailableAt: '2026-11-28T12:00:02.000Z',
        serverTime: SERVER_NOW,
      },
    });

    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 00:00:02');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      true,
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 00:00:01');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('timer').textContent).toBe('Available now');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      false,
    );
  });
});

describe('ad flow (AC-7, AC-12, AC-13)', () => {
  it('opening the panel performs no consent, init, adBreak or script insert', () => {
    const ensureConsent = vi.fn(async () => true);
    const provider = createFakeAdProvider({ mode: 'viewed' });
    const init = vi.spyOn(provider, 'init');
    const showRewarded = vi.spyOn(provider, 'showRewarded');

    renderPanel({ consent: { ensureConsent }, adProvider: provider });

    expect(ensureConsent).toHaveBeenCalledTimes(0);
    expect(init).toHaveBeenCalledTimes(0);
    expect(showRewarded).toHaveBeenCalledTimes(0);
    expect(document.querySelector('script[src*="adsbygoogle"]')).toBeNull();
  });

  it('Watch ad runs consent then init then showRewarded and shows the confirmation prompt', async () => {
    const ensureConsent = vi.fn(async () => true);
    const provider = createFakeAdProvider({ mode: 'viewed' });
    const init = vi.spyOn(provider, 'init');
    const showRewarded = vi.spyOn(provider, 'showRewarded');

    renderPanel({ consent: { ensureConsent }, adProvider: provider });

    expect(
      screen.queryByText('Ad is ready to play.'),
      'the prompt is not shown before the explicit click',
    ).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByText('Ad is ready to play.')).textContent).toBe(
      'Ad is ready to play.',
    );
    expect(ensureConsent).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledTimes(1);
    expect(showRewarded).toHaveBeenCalledTimes(1);
    expect(ensureConsent.mock.invocationCallOrder[0]!).toBeLessThan(
      init.mock.invocationCallOrder[0]!,
    );
    expect(init.mock.invocationCallOrder[0]!).toBeLessThan(
      showRewarded.mock.invocationCallOrder[0]!,
    );
  });

  it('the confirmation Watch ad calls showAd and onViewed creates one claim id', async () => {
    const onClaim = vi.fn();
    const createClaimId = vi.fn(() => 'claim-42');
    const provider = createFakeAdProvider({ mode: 'viewed' });

    renderPanel({ adProvider: provider, onClaim, createClaimId });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));
    await screen.findByText('Ad is ready to play.');
    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect(createClaimId).toHaveBeenCalledTimes(1);
    expect(onClaim).toHaveBeenCalledTimes(1);
    expect(onClaim).toHaveBeenCalledWith('claim-42');
    expect(screen.queryByText(FREE_LOOTBOX_SUCCESS_COPY)).toBeNull();
  });

  it('a dismissed ad sends no claim and returns to the available state', async () => {
    const onClaim = vi.fn();
    const provider = createFakeAdProvider({ mode: 'dismissed' });

    renderPanel({ adProvider: provider, onClaim });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));
    await screen.findByText('Ad is ready to play.');
    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect(onClaim).toHaveBeenCalledTimes(0);
    expect(screen.queryByText(FREE_LOOTBOX_SUCCESS_COPY)).toBeNull();
    expect(screen.getByRole('timer').textContent).toBe('Available now');
  });

  it('a no-fill shows the pinned copy, keeps the cooldown untouched and allows a retry', async () => {
    const onClaim = vi.fn();
    const provider = createFakeAdProvider({ mode: 'no_fill' });

    renderPanel({ adProvider: provider, onClaim });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByRole('status')).textContent).toBe(FREE_LOOTBOX_NO_AD_COPY);
    expect(onClaim).toHaveBeenCalledTimes(0);
    expect(screen.getByRole('timer').textContent).toBe('Available now');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('an API error shows the pinned no-ad copy and allows a retry', async () => {
    const provider = createFakeAdProvider({ mode: 'error' });

    renderPanel({ adProvider: provider });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByRole('status')).textContent).toBe(FREE_LOOTBOX_NO_AD_COPY);
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('a script failure shows Ads are unavailable. and removes Watch ad', async () => {
    const provider = createFakeAdProvider({ mode: 'not_ready' });

    renderPanel({ adProvider: provider });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByText('Ads are unavailable.')).textContent).toBe(
      'Ads are unavailable.',
    );
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
    expect(screen.queryByText(FREE_LOOTBOX_NO_AD_COPY)).toBeNull();
  });

  it('a rejected init shows Ads are unavailable. without an ad request', async () => {
    const provider = { init: vi.fn(async () => false), isReady: () => false, showRewarded: vi.fn() };

    renderPanel({ adProvider: provider });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByText('Ads are unavailable.')).textContent).toBe(
      'Ads are unavailable.',
    );
    expect(provider.showRewarded).toHaveBeenCalledTimes(0);
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
  });

  it('a throwing init fails closed with the script copy', async () => {
    const provider = {
      init: vi.fn(async () => {
        throw new Error('script blocked');
      }),
      isReady: () => false,
      showRewarded: vi.fn(),
    };

    renderPanel({ adProvider: provider });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByText('Ads are unavailable.')).textContent).toBe(
      'Ads are unavailable.',
    );
    expect(provider.showRewarded).toHaveBeenCalledTimes(0);
  });

  it('a denied consent shows the consent copy with a privacy-choices link and no Watch ad', async () => {
    const init = vi.fn(async () => true);
    const provider = { init, isReady: () => true, showRewarded: vi.fn() };

    renderPanel({ adProvider: provider, consent: createFakeConsentGate(false) });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect((await screen.findByText('Ads need your consent to load.')).textContent).toBe(
      'Ads need your consent to load.',
    );
    expect(screen.getByRole('link', { name: 'Privacy choices' }).getAttribute('href')).toBe(
      '/cookies.html',
    );
    expect(init).toHaveBeenCalledTimes(0);
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
  });

  it('a failed claim-id factory reports the claim error and never calls onClaim', async () => {
    const onClaim = vi.fn();
    const provider = createFakeAdProvider({ mode: 'viewed' });

    renderPanel({
      adProvider: provider,
      onClaim,
      createClaimId: () => {
        throw new Error('no crypto');
      },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));
    await screen.findByText('Ad is ready to play.');
    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect(onClaim).toHaveBeenCalledTimes(0);
    expect(screen.getByRole('status').textContent).toBe(
      'Could not create a reward claim. Try again.',
    );
  });

  it('records menu, request, viewed, break status and claim counters', async () => {
    const metrics = createAdMetrics();
    const provider = createFakeAdProvider({ mode: 'viewed' });

    const { rerender } = renderPanel({ adProvider: provider, metrics });

    expect(metrics.snapshot().menuOpen).toBe(1);
    expect(metrics.snapshot().adRequest).toBe(0);

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));
    await screen.findByText('Ad is ready to play.');
    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect(metrics.snapshot().adRequest).toBe(1);
    expect(metrics.snapshot().viewed).toBe(1);
    expect(metrics.snapshot().dismissed).toBe(0);
    expect(metrics.snapshot().breakDone.viewed).toBe(1);
    expect(metrics.snapshot().claimAttempt).toBe(1);

    rerender(
      <FreeLootboxPanel
        {...panelProps({
          adProvider: provider,
          metrics,
          adClaim: { status: 'success', pending: null, storageWarning: false },
        })}
      />,
    );

    expect(metrics.snapshot().claimSuccess).toBe(1);
  });
});

describe('unavailable states (AC-12, AC-34)', () => {
  it('renders each fail-closed copy and never a Watch ad', () => {
    const cases = [
      ['consent', 'Ads need your consent to load.'],
      ['script', 'Ads are unavailable.'],
      ['flag', 'Ad rewards are unavailable right now'],
    ] as const;

    for (const [reason, copy] of cases) {
      const { unmount } = renderPanel({ unavailableReason: reason });
      expect(screen.getByText(copy).textContent).toBe(copy);
      expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
      expect(screen.queryByRole('timer')).toBeNull();
      unmount();
    }
  });

  it('treats an account without a server adReward as the flag state', () => {
    renderPanel({ adReward: null, unavailableReason: undefined });

    expect(screen.getByText('Ad rewards are unavailable right now').textContent).toBe(
      'Ad rewards are unavailable right now',
    );
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
  });

  it('treats a disabled frontend config as the flag state', () => {
    renderPanel({ adsConfig: ADS_OFF });

    expect(screen.getByText('Ad rewards are unavailable right now').textContent).toBe(
      'Ad rewards are unavailable right now',
    );
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
  });
});

describe('claim states (AC-13, AC-33)', () => {
  it('shows Claimed exactly once and no Watch ad for a matching success', () => {
    renderPanel({
      adReward: COOLDOWN,
      adClaim: { status: 'success', pending: null, storageWarning: false },
    });

    expect(screen.getAllByText(FREE_LOOTBOX_SUCCESS_COPY)).toHaveLength(1);
    expect(screen.getByText(FREE_LOOTBOX_SUCCESS_COPY).textContent).toBe(
      'Claimed: +1 lootbox, +1 key, +25 coins',
    );
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 24:00:00');
  });

  it('never shows the success copy for another claim status', () => {
    for (const status of ['idle', 'pending', 'retry', 'cooldown', 'expired'] as const) {
      const { unmount } = renderPanel({
        adReward: status === 'idle' ? AVAILABLE : COOLDOWN,
        adClaim: {
          status,
          pending:
            status === 'pending' || status === 'retry'
              ? { claimId: 'claim-1', watchedAtMs: 1, nextRetryAtMs: 2, attempts: 1 }
              : null,
          storageWarning: false,
        },
      });
      expect(screen.queryByText(FREE_LOOTBOX_SUCCESS_COPY), status).toBeNull();
      unmount();
    }
  });

  it('shows the confirming status and the storage warning while a claim is pending', () => {
    renderPanel({
      adClaim: {
        status: 'pending',
        pending: { claimId: 'claim-1', watchedAtMs: 1, nextRetryAtMs: 2, attempts: 1 },
        storageWarning: true,
      },
    });

    expect(screen.getByText('Confirming your reward…').textContent).toBe(
      'Confirming your reward…',
    );
    expect(
      screen.getByText('Storage is unavailable; a reload may lose this claim.').textContent,
    ).toBe('Storage is unavailable; a reload may lose this claim.');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('shows the Reward not confirmed notice with Get help on expiry and no Watch ad', () => {
    const { container } = renderPanel({
      adClaim: { status: 'expired', pending: null, storageWarning: false },
    });

    expect(screen.getByText('Reward not confirmed').textContent).toBe('Reward not confirmed');
    const help = screen.getByRole('link', { name: 'Get help' });
    expect(help.getAttribute('href')).toBe('/help.html');
    expect(screen.queryByRole('button', { name: 'Watch ad' })).toBeNull();
    expect(container.querySelectorAll('.free-lootbox-support')).toHaveLength(0);
  });

  it('keeps the donation and help links distinct on a definitive cooldown rejection', () => {
    const { container } = renderPanel({
      adReward: COOLDOWN,
      adClaim: { status: 'cooldown', pending: null, storageWarning: false },
      supportUrl: 'https://ko-fi.com/cubeclicker',
    });

    const help = screen.getByRole('link', { name: 'Get help' });
    const support = screen.getByRole('link', { name: 'Support CubeClicker' });
    expect(help.getAttribute('href')).toBe('/help.html');
    expect(support.getAttribute('href')).toBe('https://ko-fi.com/cubeclicker');
    expect(help.getAttribute('href')).not.toBe(support.getAttribute('href'));
    expect(container.querySelectorAll('.free-lootbox-help a')).toHaveLength(1);
    expect(screen.getByText('Reward not confirmed').textContent).toBe('Reward not confirmed');
    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 24:00:00');
    expect(screen.getByRole('button', { name: 'Watch ad' }).hasAttribute('disabled')).toBe(
      true,
    );
  });
});

describe('paginated reward disclosure (AC-5)', () => {
  const STANDARD_IDS = [
    'hull-default',
    'nose-default',
    'cockpit-default',
    'wing-left-default',
    'wing-right-default',
    'engine-left-default',
    'engine-right-default',
    'ignition-left-default',
    'ignition-right-default',
    'tail-fin-default',
    'shot-default',
  ];

  function rowIds(): string[] {
    return Array.from(document.querySelectorAll<HTMLElement>('.free-lootbox-reward-row')).map(
      (row) => row.dataset.partId ?? '',
    );
  }

  it('opens an accessible 50-row page with 27 pages and the standard-parts note', () => {
    renderPanel();

    const toggle = screen.getByRole('button', { name: 'View all 1,340 possible rewards' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Page 1 of 27').textContent).toBe('Page 1 of 27');
    expect(rowIds()).toHaveLength(50);
    expect(rowIds()[0]).toBe('hull-obsidian');
    expect(rowIds()[49]).toBe('hull-manta-solar');
    expect(
      screen.getByText('All 11 standard parts are always owned and never looted.').textContent,
    ).toBe('All 11 standard parts are always owned and never looted.');
    expect(screen.getByRole('button', { name: 'Previous page' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('navigates every page to exactly 1,340 unique ids, 27 pages and 40 on the last page', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'View all 1,340 possible rewards' }));

    const ids = new Set<string>();
    const sizes: number[] = [];
    for (let page = 0; page < 27; page += 1) {
      const pageIds = rowIds();
      sizes.push(pageIds.length);
      for (const id of pageIds) ids.add(id);
      if (page < 26) {
        fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
      }
    }

    expect(sizes[0]).toBe(50);
    expect(sizes[26]).toBe(40);
    expect(sizes.reduce((total, size) => total + size, 0)).toBe(1340);
    expect(ids.size).toBe(1340);
    expect(ids.has('shot-kite-solar')).toBe(true);
    expect(STANDARD_IDS.filter((id) => ids.has(id))).toEqual([]);
    expect(screen.getByText('Page 27 of 27').textContent).toBe('Page 27 of 27');
    expect(screen.getByRole('button', { name: 'Next page' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('paginates with the keyboard and hides the list again on collapse', async () => {
    const user = userEvent.setup();
    renderPanel();

    const toggle = screen.getByRole('button', { name: 'View all 1,340 possible rewards' });
    await user.click(toggle);

    const next = screen.getByRole('button', { name: 'Next page' });
    next.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByText('Page 2 of 27').textContent).toBe('Page 2 of 27');
    expect(rowIds()[0]).toBe('hull-hauler-chrome');

    await user.keyboard('{Enter}');
    expect(screen.getByText('Page 3 of 27').textContent).toBe('Page 3 of 27');

    await user.click(toggle);
    expect(document.querySelectorAll('.free-lootbox-reward-row')).toHaveLength(0);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('accessibility and focus (AC-30)', () => {
  it('is a non-modal labelled section with no dialog role, no focus trap and a silent timer', () => {
    renderPanel();

    const panel = screen.getByRole('region', { name: 'Daily free lootbox' });
    expect(panel.tagName).toBe('SECTION');
    expect(panel.getAttribute('aria-modal')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' }).textContent).toBe('Close');

    const timer = screen.getByRole('timer');
    expect(timer.getAttribute('aria-live')).toBe('off');
  });

  it('Escape closes the panel and returns focus to the toggle', async () => {
    const user = userEvent.setup();

    function Harness(): ReactElement {
      const [open, setOpen] = useState(false);
      return (
        <>
          <FreeLootboxToggle open={open} onToggle={() => setOpen((value) => !value)} />
          {open ? (
            <FreeLootboxPanel {...panelProps({ onClose: () => setOpen(false) })} />
          ) : null}
        </>
      );
    }

    render(<Harness />);
    const toggle = screen.getByRole('button', { name: 'Free lootbox' });

    await user.click(toggle);
    expect(screen.getByRole('region', { name: 'Daily free lootbox' }).tagName).toBe(
      'SECTION',
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('region', { name: 'Daily free lootbox' })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('sets the session reduced-motion marker and keeps the countdown readable', () => {
    renderPanel({ adReward: COOLDOWN, reducedMotion: true });

    const panel = screen.getByRole('region', { name: 'Daily free lootbox' });
    expect(panel.getAttribute('data-reduced-motion')).toBe('true');
    expect(screen.getByRole('timer').textContent).toBe('Next free lootbox in 24:00:00');
  });

  it('omits the reduced-motion marker by default', () => {
    renderPanel();

    expect(
      screen.getByRole('region', { name: 'Daily free lootbox' }).getAttribute(
        'data-reduced-motion',
      ),
    ).toBeNull();
  });
});

describe('server-derived remaining time (AC-6)', () => {
  it('returns 0 for no state, no next availability and unparseable timestamps', () => {
    expect(serverRemainingMs(undefined)).toBe(0);
    expect(serverRemainingMs(null)).toBe(0);
    expect(serverRemainingMs(AVAILABLE)).toBe(0);
    expect(
      serverRemainingMs({
        lastClaimedAt: null,
        nextAvailableAt: '2026-11-29T12:00:00.000Z',
        serverTime: 'not-a-date',
      }),
    ).toBe(0);
    expect(
      serverRemainingMs({
        lastClaimedAt: null,
        nextAvailableAt: 'not-a-date',
        serverTime: SERVER_NOW,
      }),
    ).toBe(0);
  });

  it('clamps a next availability in the past to 0', () => {
    expect(
      serverRemainingMs({
        lastClaimedAt: SERVER_NOW,
        nextAvailableAt: '2026-11-27T12:00:00.000Z',
        serverTime: SERVER_NOW,
      }),
    ).toBe(0);
  });
});

describe('in-progress placement (AC-12)', () => {
  it('shows Ad in progress after the confirmation until the provider settles', async () => {
    const provider: AdProvider = {
      init: async () => true,
      isReady: () => true,
      showRewarded(handlers: AdRewardedHandlers) {
        handlers.onRewardAvailable(() => {});
      },
    };

    renderPanel({ adProvider: provider });

    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));
    await screen.findByText('Ad is ready to play.');
    await userEvent.click(screen.getByRole('button', { name: 'Watch ad' }));

    expect(screen.getByText('Ad in progress…').textContent).toBe('Ad in progress…');
    expect(screen.queryByText(FREE_LOOTBOX_NO_AD_COPY)).toBeNull();
  });
});
