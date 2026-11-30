/**
 * Migration 008 contract tests (T3, AC-16).
 *
 * The static suite always runs: it pins the two additive, idempotent statements,
 * proves they add no NOT NULL constraint, no default, no index and no backfill, and
 * checks that `schema.sql` mirrors the columns after `updated_at`.
 *
 * The PostgreSQL suite (same `dbDescribe` pattern as `migration-007.test.ts`) applies
 * 001-007 to a throwaway `postgres:16-alpine` container first, proves the columns are
 * absent, then applies 008 and checks the real catalog: nullable with no default,
 * pre-existing rows read NULL, new rows read NULL, both value shapes are accepted,
 * the body re-executes idempotently, the migration is recorded once, and the table
 * keeps only its primary-key index. When no container runtime is available the DB
 * suite is skipped instead of faking a database.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { loadMigrations, runMigrations } from './migrate.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_NAME = '008_rewarded_ads.sql';
const PREVIOUS_MIGRATIONS = [
  '001_init.sql',
  '002_economy.sql',
  '003_upgrades.sql',
  '004_idle_accrual.sql',
  '005_spaceship_customization.sql',
  '006_granular_spaceship_parts.sql',
  '007_economy_revision.sql',
] as const;
const POSTGRES_IMAGE = 'docker.io/library/postgres:16-alpine';

const migrationSql = readFileSync(path.join(HERE, 'migrations', MIGRATION_NAME), 'utf8');
const schemaSql = readFileSync(path.join(HERE, 'schema.sql'), 'utf8');

const CLAIM_STATEMENTS = [
  'ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_reward_at TIMESTAMPTZ;',
  'ALTER TABLE user_economy ADD COLUMN IF NOT EXISTS last_ad_claim_id TEXT;',
] as const;

const EXISTING_USER = '10000000-0000-4000-8000-000000000081';
const NEW_USER = '10000000-0000-4000-8000-000000000082';
const CLAIM_USER = '10000000-0000-4000-8000-000000000083';

interface ColumnMeta {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

type ContainerRuntime = 'podman' | 'docker';

/** Removes `--` line comments so assertions inspect only executable DDL. */
function stripComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, '');
}

/** Splits the comment-free migration into normalized, non-empty statements. */
function migrationStatements(sql: string): string[] {
  return stripComments(sql)
    .split(';')
    .map((statement) => statement.replace(/\s+/g, ' ').trim())
    .filter((statement) => statement.length > 0);
}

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

describe('migration 008 statements', () => {
  it('loads the committed migration after 007', () => {
    const names = loadMigrations().map((migration) => migration.name);
    const index008 = names.indexOf(MIGRATION_NAME);
    expect(index008).toBeGreaterThan(-1);
    expect(names.slice(0, index008)).toEqual([...PREVIOUS_MIGRATIONS]);
  });

  it('adds exactly the two additive, idempotent claim columns', () => {
    expect(migrationStatements(migrationSql).map((statement) => `${statement};`)).toEqual([
      ...CLAIM_STATEMENTS,
    ]);
    expect(stripComments(migrationSql).match(/ALTER TABLE/g)).toHaveLength(2);
  });

  it('adds no NOT NULL constraint, no default, no index and no backfill', () => {
    const body = stripComments(migrationSql);
    expect(body).not.toMatch(/\bNOT NULL\b/);
    expect(body).not.toMatch(/\bDEFAULT\b/);
    expect(body).not.toMatch(/CREATE\s+(?:UNIQUE\s+)?INDEX/i);
    expect(body).not.toMatch(/\b(?:INSERT|UPDATE|DELETE)\b/);
  });

  it('mirrors both nullable columns in schema.sql after updated_at', () => {
    expect(schemaSql).toContain(
      [
        '  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),',
        '  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),',
        '  last_ad_reward_at TIMESTAMPTZ,',
        '  last_ad_claim_id TEXT',
        ');',
      ].join('\n'),
    );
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
  let preColumnCount = -1;
  let columnMeta: ColumnMeta[] = [];
  let existingRow: { last_ad_reward_at: Date | null; last_ad_claim_id: string | null } | undefined;
  let newRow: { last_ad_reward_at: Date | null; last_ad_claim_id: string | null } | undefined;
  let recordedMigration: string | undefined;
  let claimedRow:
    | { last_ad_reward_at: Date | null; last_ad_claim_id: string | null }
    | undefined;
  let rerunRow:
    | { last_ad_reward_at: Date | null; last_ad_claim_id: string | null }
    | undefined;
  let indexDefinitions: string[] = [];

  beforeAll(async () => {
    const database = startPostgres(containerRuntime as ContainerRuntime);
    stopContainer = database.stop;
    client = await waitForPostgres(database.connectionString);
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');

    appliedInitial = await runMigrations(client, {
      migrations: loadMigrations().filter((migration) => migration.name !== MIGRATION_NAME),
    });

    await client.query(
      'INSERT INTO users (id, username, email, password_hash) VALUES ($1, $2, $3, $4)',
      [EXISTING_USER, 'migration008existing', 'migration008existing@example.test', 'hash'],
    );
    await client.query(
      `INSERT INTO user_economy (user_id, coins, clicks, faces_destroyed, cubes_destroyed)
       VALUES ($1, 7.5, 11, 5, 3)`,
      [EXISTING_USER],
    );

    const before = await client.query(
      `SELECT column_name
         FROM information_schema.columns
        WHERE table_name = 'user_economy'
          AND column_name IN ('last_ad_reward_at', 'last_ad_claim_id')`,
    );
    preColumnCount = before.rows.length;

    appliedEight = await runMigrations(client);

    const meta = await client.query<ColumnMeta>(
      `SELECT column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
        WHERE table_name = 'user_economy'
          AND column_name IN ('last_ad_reward_at', 'last_ad_claim_id')
        ORDER BY column_name`,
    );
    columnMeta = meta.rows;

    const existing = await client.query<{
      last_ad_reward_at: Date | null;
      last_ad_claim_id: string | null;
    }>(
      `SELECT last_ad_reward_at, last_ad_claim_id
         FROM user_economy
        WHERE user_id = $1`,
      [EXISTING_USER],
    );
    existingRow = existing.rows[0];

    await client.query(
      'INSERT INTO users (id, username, email, password_hash) VALUES ($1, $2, $3, $4)',
      [NEW_USER, 'migration008new', 'migration008new@example.test', 'hash'],
    );
    await client.query('INSERT INTO user_economy (user_id) VALUES ($1)', [NEW_USER]);
    const inserted = await client.query<{
      last_ad_reward_at: Date | null;
      last_ad_claim_id: string | null;
    }>(
      `SELECT last_ad_reward_at, last_ad_claim_id
         FROM user_economy
        WHERE user_id = $1`,
      [NEW_USER],
    );
    newRow = inserted.rows[0];

    const recorded = await client.query<{ name: string }>(
      'SELECT name FROM schema_migrations WHERE name = $1',
      [MIGRATION_NAME],
    );
    recordedMigration = recorded.rows[0]?.name;

    await client.query(
      'INSERT INTO users (id, username, email, password_hash) VALUES ($1, $2, $3, $4)',
      [CLAIM_USER, 'migration008claim', 'migration008claim@example.test', 'hash'],
    );
    await client.query('INSERT INTO user_economy (user_id) VALUES ($1)', [CLAIM_USER]);
    await client.query(
      `UPDATE user_economy
          SET last_ad_reward_at = to_timestamp($2 / 1000.0),
              last_ad_claim_id = $3
        WHERE user_id = $1`,
      [CLAIM_USER, 1_700_000_000_000, 'claim-008-fixture'],
    );
    const claimed = await client.query<{
      last_ad_reward_at: Date | null;
      last_ad_claim_id: string | null;
    }>(
      `SELECT last_ad_reward_at, last_ad_claim_id
         FROM user_economy
        WHERE user_id = $1`,
      [CLAIM_USER],
    );
    claimedRow = claimed.rows[0];

    // Re-execute the SQL body directly to prove both ADD COLUMN IF NOT EXISTS
    // statements are idempotent and preserve stored claim values.
    await client.query(migrationSql);
    const rerun = await client.query<{
      last_ad_reward_at: Date | null;
      last_ad_claim_id: string | null;
    }>(
      `SELECT last_ad_reward_at, last_ad_claim_id
         FROM user_economy
        WHERE user_id = $1`,
      [CLAIM_USER],
    );
    rerunRow = rerun.rows[0];
    appliedAgain = await runMigrations(client);

    const indexes = await client.query<{ indexdef: string }>(
      `SELECT indexdef
         FROM pg_indexes
        WHERE schemaname = 'public' AND tablename = 'user_economy'
        ORDER BY indexname`,
    );
    indexDefinitions = indexes.rows.map((row) => row.indexdef);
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

  it('did not exist before 008', () => {
    expect(preColumnCount).toBe(0);
  });

  it('lands both columns nullable with no default', () => {
    expect(columnMeta).toEqual([
      {
        column_name: 'last_ad_claim_id',
        data_type: 'text',
        is_nullable: 'YES',
        column_default: null,
      },
      {
        column_name: 'last_ad_reward_at',
        data_type: 'timestamp with time zone',
        is_nullable: 'YES',
        column_default: null,
      },
    ]);
  });

  it('leaves pre-existing and newly inserted rows reading NULL', () => {
    expect(existingRow).toEqual({ last_ad_reward_at: null, last_ad_claim_id: null });
    expect(newRow).toEqual({ last_ad_reward_at: null, last_ad_claim_id: null });
  });

  it('stores a timestamp and an opaque claim id', () => {
    expect(claimedRow).toEqual({
      last_ad_reward_at: new Date('2023-11-14T22:13:20.000Z'),
      last_ad_claim_id: 'claim-008-fixture',
    });
  });

  it('is idempotent when the migration body is re-run', () => {
    expect(rerunRow).toEqual({
      last_ad_reward_at: new Date('2023-11-14T22:13:20.000Z'),
      last_ad_claim_id: 'claim-008-fixture',
    });
  });

  it('adds no index beyond the user_id primary key', () => {
    expect(indexDefinitions).toEqual([
      'CREATE UNIQUE INDEX user_economy_pkey ON public.user_economy USING btree (user_id)',
    ]);
  });
});
