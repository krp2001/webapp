const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

const request = require('supertest');
const { sequelize, initDatabase } = require('../../config/sequelize');

let app; 

describe('Health Check 503 Test', () => {
  beforeAll(async () => {
    if (process.env.DB_NAME !== 'webapp_test') {
      throw new Error(`FATAL: Trying to use ${process.env.DB_NAME}! ABORTING.`);
    }
    // init DB FIRST so models can define safely
    await initDatabase();
    // load the app (models may call sequelize.define at require-time)
    app = require('../../app');
  });

  afterAll(async () => {
    try { await sequelize.close(); } catch {}
  });

  test('GET /healthz -> 503 when DB is unavailable', async () => {
    // healthy
    const before = await request(app).get('/healthz');
    expect(before.status).toBe(200);
    
    process.env.STRICT_SEQUELIZE = '1';

    // safety guard: only close the TEST DB
    if (process.env.NODE_ENV !== 'test' || process.env.DB_NAME !== 'webapp_test') {
      throw new Error('Refusing to close DB outside test DB');
    }

    // simulate outage
    await sequelize.close();
    await new Promise(r => setTimeout(r, 300));

    // should be 503 now
    const during = await request(app).get('/healthz');
    expect(during.status).toBe(503);
    expect(during.text).toBe('');

    // recover
    await initDatabase();
    await new Promise(r => setTimeout(r, 300));

    const after = await request(app).get('/healthz');
    expect(after.status).toBe(200);
    process.env.STRICT_SEQUELIZE = '0';
  }, 30000);
});
