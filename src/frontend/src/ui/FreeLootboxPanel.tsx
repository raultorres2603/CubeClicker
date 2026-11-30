import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';

import type { AdsConfig } from '../ads/config';
import { createTcfConsentGate, type AdConsentGate } from '../ads/consent';
import type { AdMetrics } from '../ads/metrics';
import {
  createAdClaimId,
  type AdClaimIdFactory,
  type AdClaimState,
  type AdClaimStatus,
} from '../ads/pending-claim';
import type { AdProvider } from '../ads/provider';
import { LOOTABLE_PARTS, deriveLootOdds } from '../game/parts-v3';
import type { AdRewardState } from '../multiplayer/protocol';
import { SupportLink } from './SupportLink';

/**
 * Rewarded-ads free-lootbox panel (T9; spec AC-4…AC-8, AC-12, AC-13, AC-22, AC-30, AC-34).
 *
 * Presentation-only by contract (plan § 6): the panel owns the user-visible ad-flow state
 * machine, calls the injected consent gate/provider and the `onClaim`/`onSignIn`/`onClose`
 * callbacks, and never persists, grants or sends a reward itself. `App` (T11) supplies
 * `adsConfig`, the provider (`FakeAdProvider` in dev/tests, `AdSenseAdProvider` only when
 * the owner opts in), the session's `adReward`/`adClaim` snapshot and the callbacks.
 *
 * Invariants:
 * - Opening the panel performs no consent query, provider init, script insert or adBreak
 *   (AC-7): only the explicit `Watch ad` click starts the flow.
 * - A guest never gets a `Watch ad` control and never claims (AC-8).
 * - No `Watch ad` control exists in any `unavailableReason` state, and no account without a
 *   server `adReward` can watch (AC-12/AC-34).
 * - The countdown is derived from `nextAvailableAt - serverTime` (never the local clock)
 *   and rendered as `Math.ceil(remainingMs / 1000)` in a silent `role="timer"` (AC-6/AC-30).
 * - Only `adViewed` (`onViewed`) creates a claim id; dismissal/no-fill/error consume no
 *   cooldown and show no success. The success copy is driven exclusively by the session's
 *   matching `adClaim.status === 'success'` — never by a local optimistic grant (AC-13).
 * - The disclosure derives every count/percentage from `parts-v3.ts` and paginates exactly
 *   50 rows across 27 pages; all 1,340 lootable ids are reachable (AC-5).
 */

/** One row per disclosure page. */
export const FREE_LOOTBOX_PAGE_SIZE = 50;

/**
 * The rewarded grant copy (Q-1 approved default 25 coins). The inventory values mirror the
 * server constants; the panel never sends or persists them.
 */
export const FREE_LOOTBOX_REWARD = { lootboxes: 1, keys: 1, coins: 25 } as const;

/** The exact matching-success copy (AC-13). */
export const FREE_LOOTBOX_SUCCESS_COPY =
  `Claimed: +${FREE_LOOTBOX_REWARD.lootboxes} lootbox, ` +
  `+${FREE_LOOTBOX_REWARD.keys} key, +${FREE_LOOTBOX_REWARD.coins} coins`;

/** The pinned non-viewed terminal status copy (AC-12). */
export const FREE_LOOTBOX_NO_AD_COPY = 'No ad available right now. Try again later.';

/** The claim-in-flight copy while the session holds a pending/retry claim. */
export const FREE_LOOTBOX_PENDING_COPY = 'Confirming your reward…';

/** The storage-failure warning (AC-32). */
export const FREE_LOOTBOX_STORAGE_WARNING =
  'Storage is unavailable; a reload may lose this claim.';

/** The factory-failure copy; the claim is never created locally without an id. */
export const FREE_LOOTBOX_CLAIM_ERROR_COPY = 'Could not create a reward claim. Try again.';

/** The three fail-closed copies pinned by AC-11/AC-12/AC-34. */
export const FREE_LOOTBOX_UNAVAILABLE_COPY = {
  consent: 'Ads need your consent to load.',
  script: 'Ads are unavailable.',
  flag: 'Ad rewards are unavailable right now',
} as const;

/** Why the panel shows no ad controls. */
export type FreeLootboxUnavailableReason = keyof typeof FREE_LOOTBOX_UNAVAILABLE_COPY;

/** The panel's local ad-flow phase; the claim lifecycle lives in the session snapshot. */
type FreeLootboxFlow = 'idle' | 'loading' | 'prompt' | 'playing';

/** Props pinned by plan § 6 so `App` (T11) can wire the panel without edits here. */
export interface FreeLootboxPanelProps {
  /** Guest sees the sign-in gate; account sees the rewarded flow. */
  mode: 'guest' | 'account';
  /** The authoritative server state; an account without it never sees `Watch ad`. */
  adReward?: AdRewardState | null;
  /** The session's claim snapshot (T8 `AdClaimState`). */
  adClaim?: AdClaimState;
  /** The resolved build-time ads configuration (dark by default). */
  adsConfig: AdsConfig;
  /** The provider seam; `FakeAdProvider` in tests/dev. */
  adProvider: AdProvider;
  /**
   * The consent gate awaited before `adProvider.init()` (AC-11). The production default is
   * the client-side TCF v2 gate; tests inject a fake.
   */
  consent?: AdConsentGate;
  /** Optional pure counters (AC-26); the panel records only user-visible ad steps. */
  metrics?: AdMetrics;
  /** The validated donation URL; falls back to `adsConfig.supportUrl` when omitted. */
  supportUrl?: string | null;
  /** Disables the panel's transitions for the session reduced-motion preference. */
  reducedMotion?: boolean;
  /** A fail-closed reason supplied by `App` (consent denial, script failure, flag mismatch). */
  unavailableReason?: FreeLootboxUnavailableReason;
  /** Creates + persists the claim in the session (the panel only generates the id). */
  onClaim: (claimId: string) => void;
  /** Opens the auth gate at the login view (`AuthGate.backToLogin`). */
  onSignIn: () => void;
  /** Closes the panel; Escape and the Close button both use it. */
  onClose: () => void;
  /** Test seam for a deterministic claim id; defaults to `createAdClaimId()`. */
  createClaimId?: AdClaimIdFactory;
}

const defaultCreateClaimId: AdClaimIdFactory = () => createAdClaimId();

const LOOT_ODDS = deriveLootOdds();

const REWARD_ITEMS = [`+${FREE_LOOTBOX_REWARD.lootboxes} lootbox`, `+${FREE_LOOTBOX_REWARD.keys} key`, `+${FREE_LOOTBOX_REWARD.coins} coins`] as const;

/** Formats an integer with grouping separators without depending on the host locale. */
export function formatLootboxCount(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** `HH:MM:SS` from the server-derived remaining milliseconds, rounded up (AC-6). */
export function formatLootboxCountdown(remainingMs: number): string {
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => part.toString().padStart(2, '0'))
    .join(':');
}

/**
 * The server-derived remaining cooldown at receipt: `max(0, nextAvailableAt - serverTime)`.
 * The local clock is never used to compute eligibility (AC-6).
 */
export function serverRemainingMs(adReward: AdRewardState | null | undefined): number {
  if (adReward === null || adReward === undefined || adReward.nextAvailableAt === null) {
    return 0;
  }
  const next = Date.parse(adReward.nextAvailableAt);
  const server = Date.parse(adReward.serverTime);
  if (Number.isNaN(next) || Number.isNaN(server)) {
    return 0;
  }
  return Math.max(0, next - server);
}

function unavailableCopy(reason: FreeLootboxUnavailableReason): string {
  return FREE_LOOTBOX_UNAVAILABLE_COPY[reason];
}

/**
 * The free-lootbox disclosure and rewarded flow (non-modal `<section>`).
 *
 * The panel deliberately has no dialog role, no scrim and no focus trap. Escape closes it
 * and the cleanup restores focus to the element that was focused when it opened (the
 * `Free lootbox` toggle in `App`), so keyboard users return to their previous control.
 */
export function FreeLootboxPanel({
  mode,
  adReward,
  adClaim,
  adsConfig,
  adProvider,
  consent,
  metrics,
  supportUrl,
  reducedMotion = false,
  unavailableReason,
  onClaim,
  onSignIn,
  onClose,
  createClaimId = defaultCreateClaimId,
}: FreeLootboxPanelProps): ReactElement {
  const titleId = useId();
  const listId = useId();
  const defaultConsentGate = useMemo(() => createTcfConsentGate(), []);
  const consentGate = consent ?? defaultConsentGate;
  const supportDestination = supportUrl === undefined ? adsConfig.supportUrl : supportUrl;

  const [flow, setFlow] = useState<FreeLootboxFlow>('idle');
  const [localUnavailable, setLocalUnavailable] =
    useState<FreeLootboxUnavailableReason | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingShowAd, setPendingShowAd] = useState<{ showAd: () => void } | null>(null);
  const [rewardListOpen, setRewardListOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [remainingMs, setRemainingMs] = useState(() => serverRemainingMs(adReward));

  const mountedRef = useRef(true);
  const menuRecordedRef = useRef(false);
  const lastClaimStatusRef = useRef<AdClaimStatus | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // AC-7: opening records the menu open and does nothing ad-related.
  useEffect(() => {
    if (menuRecordedRef.current) return;
    menuRecordedRef.current = true;
    metrics?.recordMenuOpen();
  }, [metrics]);

  // Reset the countdown only when the server-derived remainder changes.
  const serverRemaining = serverRemainingMs(adReward);
  useEffect(() => {
    setRemainingMs(serverRemaining);
  }, [serverRemaining]);

  const counting = remainingMs > 0;
  useEffect(() => {
    if (!counting) return undefined;
    const timer = setInterval(() => {
      setRemainingMs((value) => Math.max(0, value - 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [counting]);

  const claimStatus = adClaim?.status ?? 'idle';
  useEffect(() => {
    if (claimStatus === lastClaimStatusRef.current) return;
    lastClaimStatusRef.current = claimStatus;
    if (claimStatus === 'success') {
      metrics?.recordClaimSuccess();
    } else if (claimStatus === 'cooldown') {
      metrics?.recordClaimCooldown();
    } else if (claimStatus === 'expired') {
      metrics?.recordClaimError();
    }
  }, [claimStatus, metrics]);

  // Escape closes the non-modal panel and the cleanup returns focus to the opener.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (opener !== null && opener.isConnected) {
        opener.focus();
      }
    };
  }, [onClose]);

  const createClaim = useCallback((): void => {
    let claimId: string;
    try {
      claimId = createClaimId();
    } catch {
      setNotice(FREE_LOOTBOX_CLAIM_ERROR_COPY);
      return;
    }
    metrics?.recordClaimAttempt();
    onClaim(claimId);
  }, [createClaimId, metrics, onClaim]);

  const inferredUnavailable: FreeLootboxUnavailableReason | null =
    mode === 'account' && (!adsConfig.enabled || adReward === null || adReward === undefined)
      ? 'flag'
      : null;
  const unavailable =
    mode === 'guest' ? null : (unavailableReason ?? localUnavailable ?? inferredUnavailable);

  const claimInFlight = claimStatus === 'pending' || claimStatus === 'retry';
  const claimExpired = claimStatus === 'expired';
  const claimDefinitive = claimStatus === 'cooldown';
  const success = claimStatus === 'success';
  const cooldownActive = remainingMs > 0;

  const canStartPlacement =
    mode === 'account' &&
    unavailable === null &&
    claimStatus === 'idle' &&
    flow === 'idle' &&
    !cooldownActive;

  const startPlacement = useCallback(async (): Promise<void> => {
    if (!canStartPlacement) return;
    setNotice(null);
    setLocalUnavailable(null);
    setPendingShowAd(null);
    setFlow('loading');
    metrics?.recordAdRequest();

    const allowed = await consentGate.ensureConsent();
    if (!mountedRef.current) return;
    if (!allowed) {
      setFlow('idle');
      setLocalUnavailable('consent');
      return;
    }

    let ready = false;
    try {
      ready = await adProvider.init();
    } catch {
      ready = false;
    }
    if (!mountedRef.current) return;
    if (!ready) {
      setFlow('idle');
      setLocalUnavailable('script');
      return;
    }

    let scriptFailed = false;
    adProvider.showRewarded({
      onRewardAvailable(showAd) {
        if (!mountedRef.current) return;
        setPendingShowAd({ showAd });
        setFlow('prompt');
      },
      onViewed() {
        if (!mountedRef.current) return;
        metrics?.recordViewed();
        createClaim();
      },
      onDismissed() {
        if (!mountedRef.current) return;
        metrics?.recordDismissed();
        setFlow('idle');
      },
      onError(reason) {
        if (!mountedRef.current) return;
        if (reason === 'script') {
          scriptFailed = true;
          setLocalUnavailable('script');
        }
      },
      onDone(status) {
        metrics?.recordBreakDone(status);
        if (!mountedRef.current) return;
        setFlow('idle');
        if (status !== 'viewed' && status !== 'dismissed' && !scriptFailed) {
          setNotice(FREE_LOOTBOX_NO_AD_COPY);
        }
      },
    });
  }, [adProvider, canStartPlacement, consentGate, createClaim, metrics]);

  const confirmWatchAd = useCallback((): void => {
    if (pendingShowAd === null) return;
    setFlow('playing');
    pendingShowAd.showAd();
  }, [pendingShowAd]);

  const pageCount = Math.ceil(LOOTABLE_PARTS.length / FREE_LOOTBOX_PAGE_SIZE);
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = LOOTABLE_PARTS.slice(
    currentPage * FREE_LOOTBOX_PAGE_SIZE,
    (currentPage + 1) * FREE_LOOTBOX_PAGE_SIZE,
  );
  const lootableCount = formatLootboxCount(LOOT_ODDS.lootableCount);
  const countdownLabel = cooldownActive
    ? `Next free lootbox in ${formatLootboxCountdown(remainingMs)}`
    : 'Available now';

  return (
    <section
      className="free-lootbox-panel"
      aria-labelledby={titleId}
      {...(reducedMotion ? { 'data-reduced-motion': 'true' } : {})}
    >
      <header className="free-lootbox-header">
        <h2 className="free-lootbox-title" id={titleId}>
          Daily free lootbox
        </h2>
        <span className="free-lootbox-ad-label">Ad</span>
        <button type="button" className="free-lootbox-close" onClick={onClose}>
          Close
        </button>
      </header>

      {mode === 'guest' ? (
        <div className="free-lootbox-guest">
          <p className="free-lootbox-guest-copy">Sign in to claim your free lootbox</p>
          <button type="button" className="gf-cta free-lootbox-sign-in" onClick={onSignIn}>
            Sign in
          </button>
        </div>
      ) : null}

      {unavailable !== null ? (
        <div className="free-lootbox-unavailable-state">
          <p className="free-lootbox-unavailable">{unavailableCopy(unavailable)}</p>
          {unavailable === 'consent' ? (
            <p className="free-lootbox-privacy-choices">
              <a href="/cookies.html">Privacy choices</a>
            </p>
          ) : null}
        </div>
      ) : null}

      <ul className="free-lootbox-reward" aria-label="Reward">
        {REWARD_ITEMS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="free-lootbox-action-copy">Watch one ad to earn this reward.</p>
      <p className="free-lootbox-odds">
        {LOOT_ODDS.rarePercent.toFixed(0)}% rare / {LOOT_ODDS.epicPercent.toFixed(0)}% epic
      </p>
      <p className="free-lootbox-per-part">
        Per part: {LOOT_ODDS.rarePartPercent.toFixed(4)}% rare /{' '}
        {LOOT_ODDS.epicPartPercent.toFixed(4)}% epic
      </p>
      <p className="free-lootbox-lootable">{lootableCount} lootable parts</p>

      {mode === 'account' && unavailable === null && !claimExpired ? (
        <p className="free-lootbox-countdown" role="timer" aria-live="off">
          {countdownLabel}
        </p>
      ) : null}

      {success ? (
        <p className="free-lootbox-status" role="status">
          {FREE_LOOTBOX_SUCCESS_COPY}
        </p>
      ) : null}

      {claimInFlight ? (
        <div className="free-lootbox-pending" role="status">
          <p>{FREE_LOOTBOX_PENDING_COPY}</p>
          {adClaim?.storageWarning === true ? <p>{FREE_LOOTBOX_STORAGE_WARNING}</p> : null}
        </div>
      ) : null}

      {claimExpired || claimDefinitive ? (
        <div className="free-lootbox-help" role="status">
          <p className="free-lootbox-help-title">Reward not confirmed</p>
          <p className="free-lootbox-help-copy">
            Keep this tab open and try again. If it still does not arrive,{' '}
            <a href="/help.html">Get help</a>.
          </p>
        </div>
      ) : null}

      {notice !== null ? (
        <p className="free-lootbox-notice" role="status">
          {notice}
        </p>
      ) : null}

      {mode === 'account' && unavailable === null && !claimExpired ? (
        flow === 'prompt' && pendingShowAd !== null ? (
          <div className="free-lootbox-prompt" role="group" aria-label="Ad confirmation">
            <p>Ad is ready to play.</p>
            <button type="button" className="gf-cta free-lootbox-watch" onClick={confirmWatchAd}>
              Watch ad
            </button>
          </div>
        ) : flow === 'loading' ? (
          <p className="free-lootbox-loading" role="status">
            Loading ad…
          </p>
        ) : flow === 'playing' ? (
          <p className="free-lootbox-loading" role="status">
            Ad in progress…
          </p>
        ) : (
          <button
            type="button"
            className="gf-cta free-lootbox-watch"
            disabled={!canStartPlacement}
            onClick={() => {
              void startPlacement();
            }}
          >
            Watch ad
          </button>
        )
      ) : null}

      <p className="free-lootbox-policy">No reward if you do not complete the ad.</p>

      <div className="free-lootbox-disclosure">
        <button
          type="button"
          className="free-lootbox-secondary free-lootbox-rewards-toggle"
          aria-expanded={rewardListOpen}
          aria-controls={listId}
          onClick={() => setRewardListOpen((open) => !open)}
        >
          View all {lootableCount} possible rewards
        </button>
        {rewardListOpen ? (
          <div className="free-lootbox-reward-disclosure" id={listId}>
            <ul className="free-lootbox-reward-list" aria-label="Possible rewards">
              {pageRows.map((part) => (
                <li key={part.id} className="free-lootbox-reward-row" data-part-id={part.id}>
                  <span className="free-lootbox-reward-name">{part.name}</span>
                  <span className="free-lootbox-reward-id">{part.id}</span>
                </li>
              ))}
            </ul>
            <div className="free-lootbox-pagination">
              <button
                type="button"
                className="free-lootbox-secondary"
                disabled={currentPage === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
              >
                Previous page
              </button>
              <p className="free-lootbox-page-info">
                Page {currentPage + 1} of {pageCount}
              </p>
              <button
                type="button"
                className="free-lootbox-secondary"
                disabled={currentPage === pageCount - 1}
                onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
              >
                Next page
              </button>
            </div>
            <p className="free-lootbox-standard-note">
              All {LOOT_ODDS.standardCount} standard parts are always owned and never looted.
            </p>
          </div>
        ) : null}
      </div>

      <footer className="free-lootbox-links">
        <SupportLink supportUrl={supportDestination} />
        <nav className="free-lootbox-legal" aria-label="Legal">
          <a href="/privacy.html">Privacy</a>
          <a href="/cookies.html">Cookies</a>
          <a href="/terms.html">Terms</a>
        </nav>
      </footer>
    </section>
  );
}
