if (process.env.JEST_SILENT === '1') {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.warn = noop;
}
const path = require('path');

// Load test env
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

const { initDatabase, sequelize } = require('../../config/sequelize');

beforeAll(async () => {
  if (process.env.NODE_ENV !== 'test' || process.env.DB_NAME !== 'webapp_test') {
    throw new Error(`Wrong DB for tests: DB=${process.env.DB_NAME} NODE_ENV=${process.env.NODE_ENV}`);
  }
  await initDatabase();
  console.log('[TEST-SETUP] DB initialized for tests:', process.env.DB_NAME);
});

async function listTables() {
  const db = process.env.DB_NAME;
  const [rows] = await sequelize.query(
    `SELECT table_name AS name
       FROM information_schema.tables
      WHERE table_schema = ? AND table_type = 'BASE TABLE'`,
    { replacements: [db] }
  );
  // return array of strings (table names)
  return rows.map(r => r.name);
}


async function clearAll({ mode = 'delete', resetIds = false } = {}) {
  const db = process.env.DB_NAME;

  // re-open even if a test closed the pool
  const prevStrict = process.env.STRICT_SEQUELIZE;
  try {
    process.env.STRICT_SEQUELIZE = '0';
    await initDatabase();

    const tables = await listTables();

    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');

    if (mode === 'truncate') {
      for (const t of tables) {
        await sequelize.query(`TRUNCATE TABLE \`${db}\`.\`${t}\``);
      }
    } else {
      for (const t of tables) {
        await sequelize.query(`DELETE FROM \`${db}\`.\`${t}\``);
        if (resetIds) {
          await sequelize.query(`ALTER TABLE \`${db}\`.\`${t}\` AUTO_INCREMENT=1`);
        }
      }
    }

    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');

    const counts = {};
    for (const t of tables) {
      const [[row]] = await sequelize.query(`SELECT COUNT(*) AS n FROM \`${db}\`.\`${t}\``);
      counts[t] = row.n;
    }
    console.log('[TEST-TEARDOWN] Counts after cleanup:', counts);
  } finally {
    try { await sequelize.close(); } catch {}
    process.env.STRICT_SEQUELIZE = prevStrict;
  }
}

afterAll(async () => {
  try {
    if (process.env.NODE_ENV === 'test' && process.env.DB_NAME === 'webapp_test') {
      await clearAll({ mode: 'delete', resetIds: false });
    }
  } catch {
  }
});
