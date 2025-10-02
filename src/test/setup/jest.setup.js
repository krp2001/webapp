const path = require('path');

// Load test env first (so DB points at webapp_test)
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

const { initDatabase, sequelize } = require('../../config/sequelize');

beforeAll(async () => {
  if (process.env.DB_NAME !== 'webapp_test') {
    throw new Error(`Wrong DB for tests: ${process.env.DB_NAME}`);
  }
  // Initialize once so models can define safely when test files import app
  await initDatabase();
});

afterAll(async () => {
  try { await sequelize.close(); } catch {}
});
