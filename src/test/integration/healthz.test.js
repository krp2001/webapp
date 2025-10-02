const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

const request = require('supertest');
const app = require('../../app');
const { sequelize, initDatabase } = require('../../config/sequelize');

describe('Health Check API (E2E)', () => {
  beforeAll(async () => {
    console.log('DATABASE:', process.env.DB_NAME);
    if (process.env.DB_NAME !== 'webapp_test') {
      throw new Error(`FATAL: Trying to use ${process.env.DB_NAME}! ABORTING.`);
    }
    
    await initDatabase();
    await sequelize.sync({ force: true });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  test('GET /healthz -> 200 (empty body)', async () => {
    const res = await request(app).get('/healthz');
    
    expect(res.status).toBe(200);
    expect(res.text).toBe('');
  });

  test('GET /healthz with payload -> 400', async () => {
    const res = await request(app)
      .get('/healthz')
      .send({ data: 'test' });
    
    expect(res.status).toBe(400);
    expect(res.text).toBe('');
  });

  test('GET /healthz with query params -> 400', async () => {
    const res = await request(app).get('/healthz?param=value');
    
    expect(res.status).toBe(400);
    expect(res.text).toBe('');
  });

  test('GET /healthz with Authorization -> 400', async () => {
    const res = await request(app)
      .get('/healthz')
      .set('Authorization', 'Basic test');
    
    expect(res.status).toBe(400);
    expect(res.text).toBe('');
  });

  test('POST /healthz -> 405', async () => {
    const res = await request(app).post('/healthz');
    
    expect(res.status).toBe(405);
    expect(res.text).toBe('');
  });

  test('PUT /healthz -> 405', async () => {
    const res = await request(app).put('/healthz');
    
    expect(res.status).toBe(405);
    expect(res.text).toBe('');
  });

  test('DELETE /healthz -> 405', async () => {
    const res = await request(app).delete('/healthz');
    
    expect(res.status).toBe(405);
    expect(res.text).toBe('');
  });

  test('HEAD /healthz -> 405', async () => {
    const res = await request(app).head('/healthz');
    
    expect(res.status).toBe(405);
  });
});