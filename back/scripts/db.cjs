const { ConfigModule, ConfigService } = require('@nestjs/config');
const { NestFactory } = require('@nestjs/core');
const { DataSource, MigrationExecutor } = require('typeorm');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

async function main(command) {
  if (!['seed', 'migrate'].includes(command))
    throw new Error('Expected migrate or seed');
  const context = await NestFactory.createApplicationContext(
    await ConfigModule.forRoot(),
    { logger: false },
  );
  try {
    await runDatabaseCommand(
      command,
      context.get(ConfigService).get('DATABASE_URL'),
    );
  } finally {
    await context.close();
  }
}

async function runDatabaseCommand(command, url) {
  const source = new DataSource({
    type: 'postgres',
    url,
    migrations: [join(__dirname, 'migrations/*.cjs').replaceAll('\\', '/')],
  });
  await source.initialize();
  try {
    await source.transaction(async (manager) => {
      // Share the legacy runner's lock, including during the history handoff.
      await manager.query('SELECT pg_advisory_xact_lock(709921)');
      if (command === 'seed') {
        await manager.query(
          await readFile(join(__dirname, '../db/seed.sql'), 'utf8'),
        );
        return;
      }
      const executor = new MigrationExecutor(source, manager.queryRunner);
      await executor.executePendingMigrations();
    });
  } finally {
    await source.destroy();
  }
}

main(process.argv[2]).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
