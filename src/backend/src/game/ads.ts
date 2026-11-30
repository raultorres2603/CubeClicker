/**
 * Backend rewarded-ads constants and pure claim-id validation (T1).
 *
 * Pinned values from the rewarded-ads spec (revision 3). `AD_REWARD_COINS` is Q-1,
 * approved at the checkpoint at 25 coins (five cube completions at
 * `COINS_PER_CUBE = 5`); it must not change without owner approval.
 *
 * Everything here is pure: no I/O, no timers, no randomness. The feature ships dark;
 * `AD_REWARD_ENABLED` (parsed in `game/config.ts`) gates every runtime use.
 */

/** Lootboxes granted by one successful ad claim (AC-16). */
export const AD_REWARD_LOOTBOXES = 1;

/** Keys granted by one successful ad claim (AC-16). */
export const AD_REWARD_KEYS = 1;

/** Coins granted by one successful ad claim (AC-16; Q-1 approved: 25). */
export const AD_REWARD_COINS = 25;

/** Rolling cooldown between successful ad claims: exactly 24 hours (AC-20). */
export const AD_REWARD_COOLDOWN_MS = 86_400_000;

/** Maximum accepted `claimId` length in characters (AC-14). */
export const AD_CLAIM_ID_MAX_LENGTH = 64;

/** Admitted `claimAdReward` frames per account per trailing second (AC-21). */
export const AD_CLAIM_RATE_LIMIT_PER_SECOND = 5;

/**
 * Whether `value` is a valid ad claim id: a string of 1–64 characters (AC-14).
 *
 * The claim id is treated as an opaque value — no trimming, no charset restriction —
 * because the client only needs a stable token for latest-claim replay.
 */
export function isValidClaimId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= AD_CLAIM_ID_MAX_LENGTH;
}
