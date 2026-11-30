import { describe, expect, it } from 'vitest';

import {
  AD_CLAIM_ID_MAX_LENGTH,
  AD_CLAIM_RATE_LIMIT_PER_SECOND,
  AD_REWARD_COINS,
  AD_REWARD_COOLDOWN_MS,
  AD_REWARD_KEYS,
  AD_REWARD_LOOTBOXES,
  isValidClaimId,
} from './ads.js';

describe('ad reward constants', () => {
  it('pins the approved reward values', () => {
    expect(AD_REWARD_LOOTBOXES).toBe(1);
    expect(AD_REWARD_KEYS).toBe(1);
    expect(AD_REWARD_COINS).toBe(25);
  });

  it('pins the exactly-24-hour cooldown', () => {
    expect(AD_REWARD_COOLDOWN_MS).toBe(86_400_000);
    expect(AD_REWARD_COOLDOWN_MS).toBe(24 * 60 * 60 * 1000);
  });

  it('pins the claim-id and rate-limit bounds', () => {
    expect(AD_CLAIM_ID_MAX_LENGTH).toBe(64);
    expect(AD_CLAIM_RATE_LIMIT_PER_SECOND).toBe(5);
  });
});

describe('isValidClaimId', () => {
  it('accepts a one-character claim id (lower boundary)', () => {
    expect(isValidClaimId('a')).toBe(true);
  });

  it('accepts a 64-character claim id (upper boundary)', () => {
    expect(isValidClaimId('a'.repeat(AD_CLAIM_ID_MAX_LENGTH))).toBe(true);
  });

  it('accepts an opaque mixed-character claim id', () => {
    expect(isValidClaimId('claim-2026-11-29T12:00:00.000Z_AbC-123')).toBe(true);
  });

  it('rejects an empty claim id (zero length)', () => {
    expect(isValidClaimId('')).toBe(false);
  });

  it('rejects a 65-character claim id (one past the boundary)', () => {
    expect(isValidClaimId('a'.repeat(AD_CLAIM_ID_MAX_LENGTH + 1))).toBe(false);
  });

  it('rejects a very long claim id', () => {
    expect(isValidClaimId('a'.repeat(1_024))).toBe(false);
  });

  it('rejects every non-string value', () => {
    expect(isValidClaimId(undefined)).toBe(false);
    expect(isValidClaimId(null)).toBe(false);
    expect(isValidClaimId(123)).toBe(false);
    expect(isValidClaimId({ claimId: 'abc' })).toBe(false);
    expect(isValidClaimId(['abc'])).toBe(false);
    expect(isValidClaimId(true)).toBe(false);
  });
});
