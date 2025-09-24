const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.test') });

const request = require('supertest');
const app = require('../app');
const { sequelize, initDatabase } = require('../config/sequelize');

require('../models/user');
require('../models/product');

const b64 = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

describe('Products API (E2E)', () => {
  let auth, ownerId, productId;
  const username = `prod${Date.now()}@example.com`;
  const password = 'Somepassw0rd!';

  beforeAll(async () => {
    await initDatabase();
    await sequelize.sync({ force: true });

    // create owner user
    const u = await request(app).post('/v1/user')
      .set('Content-Type','application/json')
      .send({ first_name:'Owner', last_name:'One', username, password });
    ownerId = u.body.id;
    auth = b64(username, password);
  });

  afterAll(async () => {
    await sequelize.close();
  });

  test('POST /v1/product requires auth -> 401', async () => {
    const r = await request(app).post('/v1/product')
      .send({ name:'Pen', quantity:1 });
    expect(r.status).toBe(401);
  });

  test('POST /v1/product happy -> 201 (returns body)', async () => {
    const r = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ name:'Pen', description:'Blue ink', quantity:10, price:1.99 });

    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      name: 'Pen',
      description: 'Blue ink',
      quantity: 10,
      owner_id: ownerId
    });
    productId = r.body.id;
  });

  test('GET /v1/product/:id -> 200 (public)', async () => {
    const r = await request(app).get(`/v1/product/${productId}`);
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(productId);
  });

  test('PUT /v1/product/:id by non-owner -> 403', async () => {
    // create another user
    const u2 = await request(app).post('/v1/user')
      .set('Content-Type','application/json')
      .send({ first_name:'Other', last_name:'User', username:'other@example.com', password:'Somepassw0rd!' });

    const r = await request(app).put(`/v1/product/${productId}`)
      .set('Authorization', b64('other@example.com','Somepassw0rd!'))
      .set('Content-Type','application/json')
      .send({ quantity: 5 });
    expect(r.status).toBe(403);
    expect(r.text).toBe('');
  });

  test('PUT /v1/product/:id owner -> 204', async () => {
    const r = await request(app).put(`/v1/product/${productId}`)
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ quantity: 7, name: 'Pen-Updated' });
    expect(r.status).toBe(204);
  });

  test('PATCH /v1/product/:id owner -> 204', async () => {
    const r = await request(app).patch(`/v1/product/${productId}`)
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ quantity: 8 });
    expect(r.status).toBe(204);
  });

  test('quantity cannot be negative -> 400', async () => {
    const r = await request(app).put(`/v1/product/${productId}`)
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ quantity: -1 });
    expect(r.status).toBe(400);
    expect(r.text).toBe('');
  });

  test('DELETE by non-owner -> 403', async () => {
    const r = await request(app).delete(`/v1/product/${productId}`)
      .set('Authorization', b64('other@example.com','Somepassw0rd!'));
    expect(r.status).toBe(403);
    expect(r.text).toBe('');
  });

  test('DELETE by owner -> 204 then GET -> 404', async () => {
    const del = await request(app).delete(`/v1/product/${productId}`)
      .set('Authorization', auth);
    expect(del.status).toBe(204);

    const get = await request(app).get(`/v1/product/${productId}`);
    expect(get.status).toBe(404);
  });

  test('GET invalid id -> 400', async () => {
    const r = await request(app).get('/v1/product/not-a-number');
    expect(r.status).toBe(400);
    expect(r.text).toBe('');
  });
});
