-- CubeClicker rewarded-ads claim state (PostgreSQL 16) — migration 008.
-- Adds the latest successful rewarded-ad claim to user_economy so the hub can
-- enforce one claim per rolling 24 h and replay only that latest claim id.
-- Both columns are nullable without a default: NULL means "never claimed", the
-- pre-feature code ignores them, and no backfill is required (safe to leave in
-- place on rollback). Additive and idempotent; every read/write is a
-- primary-key lookup on user_id, so no index is created.

ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_reward_at TIMESTAMPTZ;
ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_claim_id TEXT;
