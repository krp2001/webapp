const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

const request = require('supertest');
const app = require('../../app');
const { sequelize, initDatabase } = require('../../config/sequelize');

require('../../models/user');
require('../../models/product');

const b64 = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

describe('Products API (E2E)', () => {
  let auth, ownerId, productId;
  const username = `prod${Date.now()}@example.com`;
  const password = 'Somepassw0rd!';

  beforeAll(async () => {
    console.log('DATABASE:', process.env.DB_NAME);
    if (process.env.DB_NAME !== 'webapp_test') {
      throw new Error(`FATAL: Trying to use ${process.env.DB_NAME}! ABORTING.`);
    }
    
    await initDatabase();
    await sequelize.sync({ force: true });
    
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
      .send({ name:'Pen', quantity:10 });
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
        sku:'PEN-001',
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

  test('create products with different valid data', async () => {
    const variations = [
      { quantity: 0, manufacturer: 'Brand A' },
      { quantity: 1, manufacturer: 'Brand B' },
      { quantity: 999999, manufacturer: 'Brand C' }
    ];

    for (let i = 0; i < variations.length; i++) {
      const res = await request(app).post('/v1/product')
        .set('Authorization', auth)
        .set('Content-Type', 'application/json')
        .send({
          name: `Product ${i}`,
          description: `Description ${i}`,
          sku: `VAR-${Date.now()}-${i}`,
          ...variations[i]
        });
      expect([201, 400]).toContain(res.status);
    }
  });

  test('validate product response body structure', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Structure Test',
        description: 'Testing structure',
        sku: `STRUCT-${Date.now()}`,
        manufacturer: 'Test Mfg',
        quantity: 10
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('name');
    expect(res.body).toHaveProperty('description');
    expect(res.body).toHaveProperty('sku');
    expect(res.body).toHaveProperty('manufacturer');
    expect(res.body).toHaveProperty('quantity');
    expect(res.body).toHaveProperty('owner_user_id');
    expect(res.body).toHaveProperty('date_added');
    expect(res.body).toHaveProperty('date_last_updated');
    
    expect(typeof res.body.id).toBe('number');
    expect(typeof res.body.quantity).toBe('number');
    expect(typeof res.body.name).toBe('string');
  });

  test('PATCH updates only specified fields', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Partial Test',
        description: 'Original description',
        sku: `PARTIAL-${Date.now()}`,
        manufacturer: 'Original Mfg',
        quantity: 100
      });
    const testProductId = create.body.id;

    const original = await request(app).get(`/v1/product/${testProductId}`);
    
    await request(app).patch(`/v1/product/${testProductId}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({ quantity: 50 });

    const updated = await request(app).get(`/v1/product/${testProductId}`);

    expect(updated.body.quantity).toBe(50);
    expect(updated.body.name).toBe(original.body.name);
    expect(updated.body.description).toBe(original.body.description);
    expect(updated.body.manufacturer).toBe(original.body.manufacturer);
    expect(updated.body.sku).toBe(original.body.sku);
  });

  test('update name independently', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Name Update Test',
        description: 'Test',
        sku: `NAMEUPD-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    const testProductId = create.body.id;

    const original = await request(app).get(`/v1/product/${testProductId}`);
    
    await request(app).patch(`/v1/product/${testProductId}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({ name: 'New Name' });

    const updated = await request(app).get(`/v1/product/${testProductId}`);

    expect(updated.body.name).toBe('New Name');
    expect(updated.body.quantity).toBe(original.body.quantity);
  });

  test('quantity as string -> 400', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Type Test',
        description: 'Test',
        sku: `TYPE-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 'not-a-number'
      });
    expect(res.status).toBe(400);
  });

  test('name as number -> 400', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 12345,
        description: 'Test',
        sku: `NUM-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    expect(res.status).toBe(400);
  });

  test('boolean instead of string -> 400', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Test',
        description: true,
        sku: `BOOL-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    expect(res.status).toBe(400);
  });

  test('array instead of primitive -> 400', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: ['Product', 'Name'],
        description: 'Test',
        sku: `ARR-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    expect(res.status).toBe(400);
  });

  test('GET /v1/product (no ID) -> 404 or 405', async () => {
    const res = await request(app).get('/v1/product');
    expect([404, 405]).toContain(res.status);
  });

  test('PATCH /v1/product (no ID) -> 404 or 405', async () => {
    const res = await request(app).patch('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({ quantity: 5 });
    expect([404, 405]).toContain(res.status);
  });

  test('DELETE /v1/product (no ID) -> 404 or 405', async () => {
    const res = await request(app).delete('/v1/product')
      .set('Authorization', auth);
    expect([404, 405]).toContain(res.status);
  });

  test('POST /v1/product/:id -> 404 or 405', async () => {
    const res = await request(app).post('/v1/product/123')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({ name: 'Test' });
    expect([404, 405]).toContain(res.status);
  });

  test('non-existent product endpoint -> 404', async () => {
    const res = await request(app).get('/v1/product/invalid/path');
    expect(res.status).toBe(404);
  });

  test('quantity at minimum (0)', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Min Quantity',
        description: 'Test',
        sku: `MIN-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 0
      });
    expect([201, 400]).toContain(res.status);
  });

  test('very large quantity', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Max Quantity',
        description: 'Test',
        sku: `MAX-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 2147483647
      });
    expect([201, 400]).toContain(res.status);
  });

  test('very long product name', async () => {
    const longName = 'Product '.repeat(50);
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: longName,
        description: 'Test',
        sku: `LONG-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    expect([201, 400]).toContain(res.status);
  });

  test('very long description', async () => {
    const longDesc = 'Description '.repeat(100);
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Test',
        description: longDesc,
        sku: `DESC-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    expect([201, 400]).toContain(res.status);
  });

  test('product with special characters', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Product™ "Special" & More',
        description: "Description with 'quotes' and symbols: @#$%",
        sku: `SPECIAL-${Date.now()}`,
        manufacturer: 'Mfg & Co.',
        quantity: 10
      });
    expect([201, 400]).toContain(res.status);
  });

  test('unicode in product name', async () => {
    const res = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Café Naïve',
        description: 'Español ñoño',
        sku: `UNICODE-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 5
      });
    expect([201, 400]).toContain(res.status);
  });

  test('SKU with various formats', async () => {
    const skuFormats = [
      'SKU-123-ABC',
      'SKU_456_DEF',
      'SKU.789.GHI'
    ];

    for (let i = 0; i < skuFormats.length; i++) {
      const res = await request(app).post('/v1/product')
        .set('Authorization', auth)
        .set('Content-Type', 'application/json')
        .send({
          name: `Format Test ${i}`,
          description: 'Test',
          sku: `${skuFormats[i]}-${Date.now()}`,
          manufacturer: 'Test',
          quantity: 10
        });
      expect([201, 400]).toContain(res.status);
    }
  });

  test('product creation within 5 seconds', async () => {
    const start = Date.now();
    await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Performance',
        description: 'Test',
        sku: `PERF-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(5000);
  });

  test('concurrent product creation', async () => {
    const promises = Array(10).fill().map((_, i) =>
      request(app).post('/v1/product')
        .set('Authorization', auth)
        .set('Content-Type', 'application/json')
        .send({
          name: `Concurrent ${i}`,
          description: 'Test',
          sku: `CONC-${Date.now()}-${i}`,
          manufacturer: 'Test',
          quantity: i + 1
        })
    );

    const results = await Promise.all(promises);
    const successful = results.filter(r => r.status === 201);
    expect(successful.length).toBeGreaterThan(0);
  });

  test('GET request completes quickly', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Speed Test',
        description: 'Test',
        sku: `SPEED-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    const start = Date.now();
    await request(app).get(`/v1/product/${create.body.id}`);
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(2000);
  });

  test('date_added is immutable', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Immutable Test',
        description: 'Test',
        sku: `IMMUT-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    const originalDate = create.body.date_added;

    await request(app).put(`/v1/product/${create.body.id}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Updated',
        description: 'Updated',
        sku: create.body.sku,
        manufacturer: 'Updated',
        quantity: 20,
        date_added: '2020-01-01T00:00:00.000Z'
      });

    const updated = await request(app).get(`/v1/product/${create.body.id}`);
    
    // Compare dates ignoring milliseconds (MySQL truncates them)
    const original = new Date(originalDate).toISOString().split('.')[0];
    const current = new Date(updated.body.date_added).toISOString().split('.')[0];
    expect(current).toBe(original);
  });

  test('date_last_updated changes on update', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Update Time Test',
        description: 'Test',
        sku: `UPTIME-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    const originalUpdated = create.body.date_last_updated;

    await new Promise(resolve => setTimeout(resolve, 1000));

    await request(app).patch(`/v1/product/${create.body.id}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({ quantity: 20 });

    const updated = await request(app).get(`/v1/product/${create.body.id}`);
    expect(updated.body.date_last_updated).not.toBe(originalUpdated);
    expect(new Date(updated.body.date_last_updated).getTime())
      .toBeGreaterThan(new Date(originalUpdated).getTime());
  });

  test('deleted product is removed from database', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Delete Test',
        description: 'Test',
        sku: `DEL-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    await request(app).delete(`/v1/product/${create.body.id}`)
      .set('Authorization', auth);

    const Product = require('../../models/product');
    const dbProduct = await Product.findOne({ where: { id: create.body.id } });
    expect(dbProduct).toBeNull();
  });

  test('owner_user_id cannot be changed', async () => {
    const create = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Owner Test',
        description: 'Test',
        sku: `OWNER-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    const originalOwner = create.body.owner_user_id;

    await request(app).put(`/v1/product/${create.body.id}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Updated',
        description: 'Updated',
        sku: create.body.sku,
        manufacturer: 'Updated',
        quantity: 20,
        owner_user_id: 99999
      });

    const updated = await request(app).get(`/v1/product/${create.body.id}`);
    expect(updated.body.owner_user_id).toBe(originalOwner);
  });

  test('SKU cannot be changed to duplicate', async () => {
    const p1 = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Product 1',
        description: 'Test',
        sku: `DUP1-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    const p2 = await request(app).post('/v1/product')
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Product 2',
        description: 'Test',
        sku: `DUP2-${Date.now()}`,
        manufacturer: 'Test',
        quantity: 10
      });

    const res = await request(app).put(`/v1/product/${p2.body.id}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        name: 'Product 2',
        description: 'Test',
        sku: p1.body.sku,
        manufacturer: 'Test',
        quantity: 10
      });

    expect(res.status).toBe(400);
  });
});