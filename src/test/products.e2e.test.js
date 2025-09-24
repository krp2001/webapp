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
      .send({ name:'Pen', description:'Blue ink', sku:'PEN-001', manufacturer:'BIC', quantity:1 });
    expect(r.status).toBe(401);
  });

  test('POST /v1/product missing required fields -> 400', async () => {
    const r = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ name:'Pen', quantity:10 }); // Missing description, sku, manufacturer
    expect(r.status).toBe(400);
  });

  test('POST /v1/product happy -> 201 (returns body)', async () => {
    const r = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ 
        name:'Pen', 
        description:'Blue ink pen', 
        sku:'PEN-001',
        manufacturer:'BIC',
        quantity:10 
      });

    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      name: 'Pen',
      description: 'Blue ink pen',
      sku: 'PEN-001',
      manufacturer: 'BIC',
      quantity: 10,
      owner_user_id: ownerId
    });
    expect(r.body.id).toBeDefined();
    expect(r.body.date_added).toBeDefined();
    expect(r.body.date_last_updated).toBeDefined();
    productId = r.body.id;
  });

  test('POST /v1/product duplicate SKU -> 400', async () => {
    const r = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ 
        name:'Another Pen', 
        description:'Red ink pen', 
        sku:'PEN-001', // Duplicate SKU
        manufacturer:'Pilot',
        quantity:5 
      });
    expect(r.status).toBe(400);
  });

  test('GET /v1/product/:id -> 200', async () => {
    const r = await request(app).get(`/v1/product/${productId}`);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      id: productId,
      name: 'Pen',
      description: 'Blue ink pen',
      sku: 'PEN-001',
      manufacturer: 'BIC',
      quantity: 10,
      owner_user_id: ownerId
    });
  });

  test('PUT /v1/product/:id by non-owner -> 403', async () => {
    // create another user
    const u2 = await request(app).post('/v1/user')
      .set('Content-Type','application/json')
      .send({ 
        first_name:'Other', 
        last_name:'User', 
        username:'other@example.com', 
        password:'Somepassw0rd!' 
      });

    const r = await request(app).put(`/v1/product/${productId}`)
      .set('Authorization', b64('other@example.com','Somepassw0rd!'))
      .set('Content-Type','application/json')
      .send({ 
        name: 'Updated Pen',
        description: 'Updated description',
        sku: 'PEN-001-UPDATED',
        manufacturer: 'BIC',
        quantity: 5 
      });
    expect(r.status).toBe(403);
    expect(r.text).toBe('');
  });

  test('PUT /v1/product/:id owner -> 204', async () => {
    const r = await request(app).put(`/v1/product/${productId}`)
      .set('Authorization', auth)
      .set('Content-Type','application/json')
      .send({ 
        name: 'Pen-Updated',
        description: 'Updated blue ink pen',
        sku: 'PEN-001-UPDATED',
        manufacturer: 'BIC',
        quantity: 7 
      });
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
      .send({ 
        name: 'Pen-Updated',
        description: 'Updated blue ink pen',
        sku: 'PEN-001-UPDATED',
        manufacturer: 'BIC',
        quantity: -1 
      });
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

  test('GET non-existent product -> 404', async () => {
    const r = await request(app).get('/v1/product/999999');
    expect(r.status).toBe(404);
  });
});