const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

class InitialSchema1790000000000 {
  async up(runner) {
    const [legacy] = await runner.query(
      "SELECT to_regclass('schema_migrations') IS NOT NULL AS present",
    );
    if (legacy.present) {
      const history = await runner.query('SELECT name FROM schema_migrations');
      if (history.some(({ name }) => name !== '001.sql')) {
        throw new Error(
          'Unknown legacy migration. Map its history before upgrading.',
        );
      }
      if (history.some(({ name }) => name === '001.sql')) return;
    }
    await runner.query(
      await readFile(join(__dirname, '../../db/001.sql'), 'utf8'),
    );
  }

  async down() {
    throw new Error(
      'The initial schema may contain existing user data and cannot be reverted.',
    );
  }
}

module.exports = { InitialSchema1790000000000 };
