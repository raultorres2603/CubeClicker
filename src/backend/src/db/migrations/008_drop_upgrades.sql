-- CubeClicker upgrades removal (PostgreSQL 16) — migration 008.
-- Drops the per-account upgrade levels added by migration 003. Idempotent.

ALTER TABLE user_economy DROP COLUMN IF EXISTS upgrades;
