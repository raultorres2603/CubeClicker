import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { loadMigrations, runMigrations } from './migrate.js';

/**
 * Migration 008 contract tests.
 *
 * The static suite pins the destructive statement and always runs. The PostgreSQL suite
 * (same `dbDescribe` pattern as `migration-006.test.ts`/`migration-007.test.ts`) applies
 * the real migrations to a throwaway `postgres:16-alpine` container: it seeds a complete
 * `user_economy` row (including an upgrade map) before 008, proves the column is absent
 * afterwards while every other value survives unchanged (no coin refund), re-runs the
 * body to prove idempotency, and finally runs the full 001–008 set from an empty schema
 * to prove the post-drop insert shape. When no container runtime is available the DB
 * suite is skipped.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_NAME = '008_drop_upgrades.sql';
const PREVIOUS_MIGRATIONS = [
  '001_init.sql',
  '002_economy.sql',
  '003_upgrades.sql',
  '004_idle_accrual.sql',
  '005_spaceship_customization.sql',
  '006_granular_spaceship_parts.sql',
  '007_economy_revision.sql',
] as const;
const MIGRATIONS_001_TO_008 = [...PREVIOUS_MIGRATIONS, MIGRATION_NAME] as const;
const POSTGRES_IMAGE = 'docker.io/library/postgres:16-alpine';

const migrationSql = readFileSync(path.join(HERE, 'migrations', MIGRATION_NAME), 'utf8');
const schemaSql = readFileSync(path.join(HERE, 'schema.sql'), 'utf8');

const FIXTURE_USER = '10000000-0000-4000-8000-000000000081';
const FRESH_USER = '10000000-0000-4000-8000-000000000082';
const FIXTURE_PARTS = { 'wings-silver': 1 };
const FIXTURE_APPEARANCE = { wings: 'wings-silver' };
const FIXTURE_UPGRADES = { mini_cube_value: 2 };
const FIXTURE_LAST_SEEN_AT = '2026-01-01T00:00:00Z';
const FRESH_PARTS = { 'engine-blue': 2 };
const FRESH_APPEARANCE = { hull: 'hull-gold' };
const FRESH_LAST_SEEN_AT = '2026-02-02T03:04:05Z';

interface EconomyRow {
  user_id: string;
  coins: string;
  clicks: string;
  faces_destroyed: string;
  cubes_destroyed: string;
  economy_revision: string;
  lootboxes: number;
  keys: number;
  parts: Record<string, number>;
  appearance: Record<string, string>;
  customization_version: number;
  last_seen_at: string;
}

type ContainerRuntime = 'podman' | 'docker';

function detectContainerRuntime(): ContainerRuntime | null {
  for (const candidate of ['podman', 'docker'] as const) {
    const result = spawnSync(candidate, ['info'], {
      stdio: 'ignore',
      timeout: 10_000,
    });
    if (result.status === 0) {
      return candidate;
    }
  }
  return null;
}

function startPostgres(runtime: ContainerRuntime): {
  connectionString: string;
  stop: () => void;
} {
  const name = `cubeclicker-migration-008-${process.pid}-${Date.now()}`;
  const run = spawnSync(
    runtime,
    [
      'run',
      '-d',
      '--rm',
      '--name',
      name,
      '-e',
      'POSTGRES_USER=cubeclicker',
      '-e',
      'POSTGRES_PASSWORD=cubeclicker',
      '-e',
      'POSTGRES_DB=cubeclicker',
      '-p',
      '127.0.0.1::5432',
      POSTGRES_IMAGE,
    ],
    { encoding: 'utf8', timeout: 120_000 },
  );
  if (run.status !== 0) {
    throw new Error(`failed to start ${POSTGRES_IMAGE}: ${run.stderr}`);
  }

  const stop = (): void => {
    spawnSync(runtime, ['rm', '-f', name], { stdio: 'ignore', timeout: 30_000 });
  };

  try {
    const portResult = spawnSync(runtime, ['port', name, '5432/tcp'], {
      encoding: 'utf8',
      timeout: 15_000,
    });
    if (portResult.status !== 0) {
      throw new Error(`failed to read mapped port: ${portResult.stderr}`);
    }
    const match =
      portResult.stdout.match(/127\.0\.0\.1:(\d+)/) ??
      portResult.stdout.match(/0\.0\.0\.0:(\d+)/) ??
      portResult.stdout.match(/:(\d+)\s*$/m);
    if (match === null) {
      throw new Error(`could not parse mapped port from: ${portResult.stdout}`);
    }
    return {
      connectionString: `postgres://cubeclicker:cubeclicker@127.0.0.1:${match[1]}/cubeclicker`,
      stop,
    };
  } catch (error) {
    stop();
    throw error;
  }
}

async function waitForPostgres(connectionString: string): Promise<Client> {
  const deadline = Date.now() + 60_000;
  let lastError: unknown = new Error('not attempted');
  while (Date.now() < deadline) {
    const client = new Client({ connectionString });
    try {
      await client.connect();
      await client.query('SELECT 1');
      return client;
    } catch (error) {
      lastError = error;
      await client.end().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`PostgreSQL did not become ready: ${String(lastError)}`);
}

/** Drops and recreates `public`, so the fresh full run starts from an empty schema. */
async function resetPublicSchema(client: Client): Promise<void> {
  await client.query('DROP SCHEMA IF EXISTS public CASCADE');
  await client.query('CREATE SCHEMA public');
}

async function columnCount(client: Client, table: string, column: string): Promise<number> {
  const result = await client.query<{ count: string }>(
    `SELECT count(*)::text AS count
       FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
    [table, column],
  );
  const row = result.rows[0];
  if (row === undefined) {
    throw new Error('column count query returned no row');
  }
  return Number(row.count);
}

/** Reads every surviving economy value with exact text/bigint/jsonb shaping. */
async function readEconomyRow(client: Client, userId: string): Promise<EconomyRow> {
  const result = await client.query<EconomyRow>(
    `SELECT user_id,
            coins::text AS coins,
            clicks::text AS clicks,
            faces_destroyed::text AS faces_destroyed,
            cubes_destroyed::text AS cubes_destroyed,
            economy_revision::text AS economy_revision,
            lootboxes,
            keys,
            parts,
            appearance,
            customization_version,
            to_char(last_seen_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_seen_at
       FROM user_economy
      WHERE user_id = $1`,
    [userId],
  );
  const row = result.rows[0];
  if (row === undefined) {
    throw new Error(`missing user_economy row for: ${userId}`);
  }
  return row;
}

describe('migration 008 statements', () => {
  it('loads the committed migration after 007', () => {
    const names = loadMigrations().map((migration) => migration.name);
    const index008 = names.indexOf(MIGRATION_NAME);
    expect(index008).toBeGreaterThan(-1);
    expect(names.slice(0, index008)).toEqual([...PREVIOUS_MIGRATIONS]);
  });

  it('drops exactly the upgrades column in one idempotent statement', () => {
    expect(migrationSql).toMatch(
      /ALTER TABLE user_economy\s+DROP COLUMN IF EXISTS upgrades;/,
    );
    expect(migrationSql.match(/ALTER TABLE/g)).toHaveLength(1);
    expect(migrationSql).not.toContain('ADD COLUMN');
    expect(migrationSql).not.toContain('DROP TABLE');
    expect(migrationSql).not.toContain('UPDATE');
  });

  it('mirrors the post-drop schema.sql row without an upgrades column', () => {
    expect(schemaSql).not.toContain('upgrades');
    expect(schemaSql).toContain('economy_revision BIGINT NOT NULL DEFAULT 0');
    expect(schemaSql).toContain('lootboxes INT NOT NULL DEFAULT 0');
  });
});

const containerRuntime = detectContainerRuntime();
const dbDescribe = containerRuntime === null ? describe.skip : describe;

dbDescribe('migration 008 against PostgreSQL', () => {
  let client: Client;
  let stopContainer: () => void;
  let appliedInitial: string[] = [];
  let appliedEight: string[] = [];
  let appliedAgain: string[] = [];
  let appliedFresh: string[] = [];
  let preDropColumnCount = -1;
  let preDropUpgrades: Record<string, number> | undefined;
  let postDropColumnCount = -1;
  let postDropRow: EconomyRow | undefined;
  let recordedMigration: string | undefined;
  let rerunColumnCount = -1;
  let rerunRow: EconomyRow | undefined;
  let freshColumnCount = -1;
  let freshRow: EconomyRow | undefined;

  beforeAll(async () => {
    const database = startPostgres(containerRuntime as ContainerRuntime);
    stopContainer = database.stop;
    client = await waitForPostgres(database.connectionString);
    await resetPublicSchema(client);

    const allMigrations = loadMigrations();
    const pinnedMigrations = MIGRATIONS_001_TO_008.map((name) => {
      const migration = allMigrations.find((entry) => entry.name === name);
      if (migration === undefined) {
        throw new Error(`missing committed migration: ${name}`);
      }
      return migration;
    });

    appliedInitial = await runMigrations(client, {
      migrations: pinnedMigrations.filter((migration) => migration.name !== MIGRATION_NAME),
    });

    await client.query(
      'INSERT INTO users (id, username, email, password_hash) VALUES ($1, $2, $3, $4)',
      [FIXTURE_USER, 'migration008fixture', 'migration008fixture@example.test', 'hash'],
    );
    await client.query(
      `INSERT INTO user_economy (
         user_id, coins, clicks, faces_destroyed, cubes_destroyed, economy_revision,
         lootboxes, keys, parts, appearance, last_seen_at, upgrades
       ) VALUES ($1, 3.25, 9, 4, 2, 1, 2, 3, $2::jsonb, $3::jsonb, $4, $5::jsonb)`,
      [
        FIXTURE_USER,
        JSON.stringify(FIXTURE_PARTS),
        JSON.stringify(FIXTURE_APPEARANCE),
        FIXTURE_LAST_SEEN_AT,
        JSON.stringify(FIXTURE_UPGRADES),
      ],
    );

    preDropColumnCount = await columnCount(client, 'user_economy', 'upgrades');
    const seeded = await client.query<{ upgrades: Record<string, number> }>(
      'SELECT upgrades FROM user_economy WHERE user_id = $1',
      [FIXTURE_USER],
    );
    preDropUpgrades = seeded.rows[0]?.upgrades;

    appliedEight = await runMigrations(client, {
      migrations: pinnedMigrations.filter((migration) => migration.name === MIGRATION_NAME),
    });
    postDropColumnCount = await columnCount(client, 'user_economy', 'upgrades');
    postDropRow = await readEconomyRow(client, FIXTURE_USER);

    const recorded = await client.query<{ name: string }>(
      'SELECT name FROM schema_migrations WHERE name = $1',
      [MIGRATION_NAME],
    );
    recordedMigration = recorded.rows[0]?.name;

    // Re-execute the SQL body directly to prove the drop is idempotent.
    await client.query(migrationSql);
    rerunColumnCount = await columnCount(client, 'user_economy', 'upgrades');
    rerunRow = await readEconomyRow(client, FIXTURE_USER);
    appliedAgain = await runMigrations(client, { migrations: pinnedMigrations });

    // A fresh database applies the whole set and accepts the post-drop insert shape.
    await resetPublicSchema(client);
    appliedFresh = await runMigrations(client, { migrations: allMigrations });
    freshColumnCount = await columnCount(client, 'user_economy', 'upgrades');

    await client.query(
      'INSERT INTO users (id, username, email, password_hash) VALUES ($1, $2, $3, $4)',
      [FRESH_USER, 'migration008fresh', 'migration008fresh@example.test', 'hash'],
    );
    await client.query(
      `INSERT INTO user_economy (
         user_id, coins, clicks, faces_destroyed, cubes_destroyed, economy_revision,
         lootboxes, keys, parts, appearance, last_seen_at
       ) VALUES ($1, 1.5, 2, 3, 4, 5, 6, 7, $2::jsonb, $3::jsonb, $4)`,
      [
        FRESH_USER,
        JSON.stringify(FRESH_PARTS),
        JSON.stringify(FRESH_APPEARANCE),
        FRESH_LAST_SEEN_AT,
      ],
    );
    freshRow = await readEconomyRow(client, FRESH_USER);
  }, 120_000);

  afterAll(async () => {
    await client?.end().catch(() => undefined);
    stopContainer?.();
  }, 60_000);

  it('applies 001-007 first, then exactly 008 once', () => {
    expect(appliedInitial).toEqual([...PREVIOUS_MIGRATIONS]);
    expect(appliedEight).toEqual([MIGRATION_NAME]);
    expect(appliedAgain).toEqual([]);
    expect(recordedMigration).toBe(MIGRATION_NAME);
  });

  it('has the seeded upgrade map before 008', () => {
    expect(preDropColumnCount).toBe(1);
    expect(preDropUpgrades).toEqual({ mini_cube_value: 2 });
  });

  it('drops the column and preserves every other economy value (no refund)', () => {
    expect(postDropColumnCount).toBe(0);
    expect(postDropRow).toEqual({
      user_id: FIXTURE_USER,
      coins: '3.25',
      clicks: '9',
      faces_destroyed: '4',
      cubes_destroyed: '2',
      economy_revision: '1',
      lootboxes: 2,
      keys: 3,
      parts: { 'wings-silver': 1 },
      appearance: { wings: 'wings-silver' },
      customization_version: 2,
      last_seen_at: '2026-01-01T00:00:00Z',
    });
  });

  it('is idempotent when the migration body is re-run', () => {
    expect(rerunColumnCount).toBe(0);
    expect(rerunRow).toEqual(postDropRow);
  });

  it('a fresh full migration applies 001-008 and accepts the post-drop row', () => {
    expect(appliedFresh).toEqual([...MIGRATIONS_001_TO_008]);
    expect(freshColumnCount).toBe(0);
    expect(freshRow).toEqual({
      user_id: FRESH_USER,
      coins: '1.50',
      clicks: '2',
      faces_destroyed: '3',
      cubes_destroyed: '4',
      economy_revision: '5',
      lootboxes: 6,
      keys: 7,
      parts: { 'engine-blue': 2 },
      appearance: { hull: 'hull-gold' },
      customization_version: 2,
      last_seen_at: '2026-02-02T03:04:05Z',
    });
  });
});
