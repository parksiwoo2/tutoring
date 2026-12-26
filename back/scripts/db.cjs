require('dotenv/config');
const { Pool } = require('pg');
const fs = require('node:fs/promises');
const path = require('node:path');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function main() {
  const client = await pool.connect();
  const dir = path.join(__dirname, '../db');
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(709921)');
    if (process.argv[2] === 'seed') {
      await client.query(await fs.readFile(path.join(dir, 'seed.sql'), 'utf8'));
    } else {
      await client.query(
        'CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())',
      );
      for (const name of (await fs.readdir(dir))
        .filter((name) => /^\d+.*\.sql$/.test(name))
        .sort()) {
        if (
          (
            await client.query(
              'SELECT 1 FROM schema_migrations WHERE name=$1',
              [name],
            )
          ).rowCount
        )
          continue;
        await client.query(await fs.readFile(path.join(dir, name), 'utf8'));
        await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [
          name,
        ]);
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
