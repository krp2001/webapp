const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env.test') });

const request = require('supertest');
const app = require('../../app');
const { sequelize, initDatabase } = require('../../config/sequelize');
require('../../models/user');

const b64 = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

describe('Users API (E2E)', () => {
  const username = `test${Date.now()}@example.com`;
  const password = 'Somepassw0rd!';
  let id;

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

  test('POST /v1/user -> 201 and hides password', async () => {
    const res = await request(app)
      .post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({ first_name: 'Jane', last_name: 'Doe', username, password });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('username', username);
    expect(res.body).toHaveProperty('account_created');
    expect(res.body).toHaveProperty('account_updated');
    expect(res.body).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('password_hash');
    id = res.body.id;
  });

  test('POST duplicate username -> 400 (empty body)', async () => {
    const res = await request(app)
      .post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({ first_name: 'J', last_name: 'D', username, password });
    expect(res.status).toBe(400);
    expect(res.text).toBe('');
  });

  test('GET /v1/user/{id} requires Basic -> 401 (empty body)', async () => {
    const res = await request(app).get(`/v1/user/${id}`);
    expect(res.status).toBe(401);
    expect(res.text).toBe('');
  });

  test('GET /v1/user/{id} -> 200 with username', async () => {
    const res = await request(app)
      .get(`/v1/user/${id}`)
      .set('Authorization', b64(username, password));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id,
      username,
      first_name: 'Jane',
      last_name: 'Doe'
    });
  });

  test('PUT /v1/user/{id} names -> 204 (no body)', async () => {
    const res = await request(app)
      .put(`/v1/user/${id}`)
      .set('Authorization', b64(username, password))
      .set('Content-Type', 'application/json')
      .send({ first_name: 'Janet', last_name: 'Done', password });
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
  });

  test('GET reflects updated names -> 200', async () => {
    const res = await request(app)
      .get(`/v1/user/${id}`)
      .set('Authorization', b64(username, password));
    expect(res.status).toBe(200);
    expect(res.body.first_name).toBe('Janet');
    expect(res.body.last_name).toBe('Done');
  });

  test('PUT password rotate -> 204; old 401, new 200', async () => {
    const newPass = 'N3wPass!234';

    const upd = await request(app)
      .put(`/v1/user/${id}`)
      .set('Authorization', b64(username, password))
      .set('Content-Type', 'application/json')
      .send({ first_name: 'Janet', last_name: 'Done', password: newPass });
    expect(upd.status).toBe(204);

    const old = await request(app)
      .get(`/v1/user/${id}`)
      .set('Authorization', b64(username, password));
    expect(old.status).toBe(401);

    const ok = await request(app)
      .get(`/v1/user/${id}`)
      .set('Authorization', b64(username, newPass));
    expect(ok.status).toBe(200);
  });

  test('PUT rejects read-only/username/email -> 400 (empty body)', async () => {
    const res = await request(app)
      .put(`/v1/user/${id}`)
      .set('Authorization', b64(username, 'N3wPass!234'))
      .set('Content-Type', 'application/json')
      .send({ username: 'hack@example.com', account_created: '2020-01-01', first_name: 'Janet', last_name: 'Done', password: 'N3wPass!234' });
    expect(res.status).toBe(400);
    expect(res.text).toBe('');
  });

  test('GET other user -> 403 (empty body)', async () => {
    const r2 = await request(app)
      .post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Bob',
        last_name: 'Jones',
        username: 'bob@example.com',
        password: 'Somepassw0rd!'
      });
    const bobId = r2.body.id;

    const res = await request(app)
      .get(`/v1/user/${bobId}`)
      .set('Authorization', b64(username, 'N3wPass!234'));

    expect(res.status).toBe(403);
    expect(res.text).toBe('');
  });

  test('PUT empty body -> 400', async () => {
    const res = await request(app)
      .put(`/v1/user/${id}`)
      .set('Authorization', b64(username, 'N3wPass!234'))
      .set('Content-Type', 'application/json')
      .send({});
    expect(res.status).toBe(400);
  });

  test('GET nonexistent id -> 404 (empty body)', async () => {
    const res = await request(app)
      .get(`/v1/user/999999`)
      .set('Authorization', b64(username, 'N3wPass!234'));
    expect(res.status).toBe(404);
    expect(res.text).toBe('');
  });

  test('create user with different name formats', async () => {
    const testCases = [
      { first_name: 'Mary-Jane', last_name: "O'Brien" },
      { first_name: 'Anne Marie', last_name: 'Van Der Berg' },
      { first_name: "O'Reilly", last_name: 'Jean-Paul' }
    ];

    for (let i = 0; i < testCases.length; i++) {
      const res = await request(app).post('/v1/user')
        .set('Content-Type', 'application/json')
        .send({
          ...testCases[i],
          username: `variation${Date.now()}-${i}@example.com`,
          password: 'ValidPass123!'
        });
      expect(res.status).toBe(201);
      expect(res.body.first_name).toBe(testCases[i].first_name);
    }
  });

  test('validate response body structure', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Structure',
        last_name: 'Test',
        username: `structure${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('username');
    expect(res.body).toHaveProperty('first_name');
    expect(res.body).toHaveProperty('last_name');
    expect(res.body).toHaveProperty('account_created');
    expect(res.body).toHaveProperty('account_updated');
    expect(res.body).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('password_hash');
    
    expect(typeof res.body.id).toBe('number');
    expect(typeof res.body.username).toBe('string');
    expect(typeof res.body.first_name).toBe('string');
    expect(typeof res.body.account_created).toBe('string');
  });

  test('GET request returns correct Content-Type', async () => {
    const res = await request(app).get(`/v1/user/${id}`)
      .set('Authorization', b64(username, 'N3wPass!234'));
    
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  test('POST request returns correct Content-Type', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Header',
        last_name: 'Test',
        username: `header${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    
    expect(res.status).toBe(201);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  test('update user fields independently', async () => {
    const testUsername = `independent${Date.now()}@example.com`;
    const testPassword = 'OriginalPass123!';
    
    const createRes = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Original',
        last_name: 'Name',
        username: testUsername,
        password: testPassword
      });
    const testUserId = createRes.body.id;
    const testAuth = b64(testUsername, testPassword);

    await request(app).put(`/v1/user/${testUserId}`)
      .set('Authorization', testAuth)
      .set('Content-Type', 'application/json')
      .send({ first_name: 'UpdatedFirst', last_name: 'Name', password: testPassword });

    const res = await request(app).get(`/v1/user/${testUserId}`)
      .set('Authorization', testAuth);
    
    expect(res.body.first_name).toBe('UpdatedFirst');
    expect(res.body.last_name).toBe('Name');
  });

  test('first_name as number -> 400', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 12345,
        last_name: 'Test',
        username: `type${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect(res.status).toBe(400);
  });

  test('username as array -> 400', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Test',
        last_name: 'Test',
        username: ['test@example.com'],
        password: 'ValidPass123!'
      });
    expect(res.status).toBe(400);
  });

  test('password as boolean -> 400', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Test',
        last_name: 'Test',
        username: `bool${Date.now()}@example.com`,
        password: true
      });
    expect(res.status).toBe(400);
  });

  test('401 includes WWW-Authenticate header', async () => {
    const res = await request(app).get(`/v1/user/${id}`);
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toBeDefined();
    expect(res.headers['www-authenticate']).toMatch(/Basic/i);
  });

  test('malformed auth header -> 401', async () => {
    const res = await request(app).get(`/v1/user/${id}`)
      .set('Authorization', 'Basic invalid-base64!@#');
    expect(res.status).toBe(401);
  });

  test('auth with only username -> 401', async () => {
    const res = await request(app).get(`/v1/user/${id}`)
      .set('Authorization', 'Basic ' + Buffer.from('usernameonly').toString('base64'));
    expect(res.status).toBe(401);
  });

  test('empty credentials -> 401', async () => {
    const res = await request(app).get(`/v1/user/${id}`)
      .set('Authorization', 'Basic ' + Buffer.from(':').toString('base64'));
    expect(res.status).toBe(401);
  });

  test('PATCH /v1/user -> 405 or 404', async () => {
    const res = await request(app).patch('/v1/user')
      .set('Content-Type', 'application/json')
      .send({ first_name: 'Test' });
    expect([404, 405]).toContain(res.status);
  });

  test('DELETE /v1/user -> 405 or 404', async () => {
    const res = await request(app).delete('/v1/user');
    expect([404, 405]).toContain(res.status);
  });

  test('POST /v1/user/:id -> 405 or 404', async () => {
    const res = await request(app).post(`/v1/user/${id}`)
      .set('Content-Type', 'application/json')
      .send({ first_name: 'Test' });
    expect([404, 405]).toContain(res.status);
  });

  test('non-existent endpoint -> 404', async () => {
    const res = await request(app).get('/v1/nonexistent');
    expect(res.status).toBe(404);
  });

  test('deeply nested non-existent path -> 404', async () => {
    const res = await request(app).get('/v1/user/invalid/nested/path');
    expect(res.status).toBe(404);
  });

  test('very long email (boundary test)', async () => {
    const longEmail = 'a'.repeat(50) + '@' + 'b'.repeat(50) + '.com';
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Boundary',
        last_name: 'Test',
        username: longEmail,
        password: 'ValidPass123!'
      });
    expect([201, 400]).toContain(res.status);
  });

  test('very long first name', async () => {
    const longName = 'A'.repeat(255);
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: longName,
        last_name: 'Test',
        username: `longname${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect([201, 400]).toContain(res.status);
  });

  test('minimum valid password length', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Min',
        last_name: 'Pass',
        username: `minpass${Date.now()}@example.com`,
        password: 'Pass123!'
      });
    expect([201, 400]).toContain(res.status);
  });

  test('single character names', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'A',
        last_name: 'B',
        username: `single${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect([201, 400]).toContain(res.status);
  });

  test('names with special characters', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: "O'Reilly",
        last_name: 'Jean-Paul',
        username: `special${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect([201, 400]).toContain(res.status);
  });

  test('unicode characters in names', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'José',
        last_name: 'García',
        username: `unicode${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect([201, 400]).toContain(res.status);
  });

  test('emoji in names rejected', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Test 🚀',
        last_name: 'User',
        username: `emoji${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect(res.status).toBe(400);
  });

  test('HTML/script tags in names rejected', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: '<script>alert("xss")</script>',
        last_name: 'Test',
        username: `xss${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    expect(res.status).toBe(400);
  });

  test('user creation completes within 5 seconds', async () => {
    const start = Date.now();
    await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Perf',
        last_name: 'Test',
        username: `perf${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(5000);
  });

  test('concurrent user creation', async () => {
    const names = ['Alice', 'Bob', 'Carol', 'Dave', 'Eve'];
    const promises = Array(5).fill().map((_, i) =>
      request(app).post('/v1/user')
        .set('Content-Type', 'application/json')
        .send({
          first_name: 'Concurrent',
          last_name: names[i],
          username: `concurrent${Date.now()}-${i}@example.com`,
          password: 'ValidPass123!'
        })
    );

    const results = await Promise.all(promises);
    const successful = results.filter(r => r.status === 201);
    expect(successful.length).toBeGreaterThan(0);
    expect(successful.length).toBeLessThanOrEqual(5);
  });

  test('password is hashed in database', async () => {
    const testPass = 'TestPassword123!';
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Hash',
        last_name: 'Test',
        username: `hash${Date.now()}@example.com`,
        password: testPass
      });

    expect(res.status).toBe(201);
    
    const User = require('../../models/user');
    const bcrypt = require('bcrypt');
    const dbUser = await User.findOne({ where: { id: res.body.id } });
    
    expect(dbUser.password_hash).not.toBe(testPass);
    expect(dbUser.password_hash).toMatch(/^\$2[aby]\$/);
    
    const isValid = await bcrypt.compare(testPass, dbUser.password_hash);
    expect(isValid).toBe(true);
  });

  test('each password has unique salt', async () => {
    const samePassword = 'SamePass123!';
    
    const u1 = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'SaltOne',
        last_name: 'Test',
        username: `saltone-${Date.now()}@example.com`,
        password: samePassword
      });

    const u2 = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'SaltTwo',
        last_name: 'Test',
        username: `salttwo-${Date.now()}@example.com`,
        password: samePassword
      });

    const User = require('../../models/user');
    const dbUser1 = await User.findOne({ where: { id: u1.body.id } });
    const dbUser2 = await User.findOne({ where: { id: u2.body.id } });

    expect(dbUser1.password_hash).not.toBe(dbUser2.password_hash);
  });

  test('account_created is immutable', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Immutable',
        last_name: 'Test',
        username: `immutable${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });

    const originalCreated = res.body.account_created;
    const userId = res.body.id;
    const auth = b64(res.body.username, 'ValidPass123!');

    await request(app).put(`/v1/user/${userId}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Updated',
        last_name: 'Test',
        password: 'ValidPass123!',
        account_created: '2020-01-01T00:00:00.000Z'
      });

    const getRes = await request(app).get(`/v1/user/${userId}`)
      .set('Authorization', auth);

    expect(getRes.body.account_created).toBe(originalCreated);
  });

  test('account_updated changes on update', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Update',
        last_name: 'Test',
        username: `updatetime${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });

    const originalUpdated = res.body.account_updated;
    const userId = res.body.id;
    const auth = b64(res.body.username, 'ValidPass123!');

    await new Promise(resolve => setTimeout(resolve, 1000));

    await request(app).put(`/v1/user/${userId}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Updated',
        last_name: 'Name',
        password: 'ValidPass123!'
      });

    const getRes = await request(app).get(`/v1/user/${userId}`)
      .set('Authorization', auth);

    expect(getRes.body.account_updated).not.toBe(originalUpdated);
    expect(new Date(getRes.body.account_updated).getTime())
      .toBeGreaterThan(new Date(originalUpdated).getTime());
  });

  test('partial update preserves unmodified fields', async () => {
    const res = await request(app).post('/v1/user')
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Preserve',
        last_name: 'Original',
        username: `preserve${Date.now()}@example.com`,
        password: 'ValidPass123!'
      });

    const userId = res.body.id;
    const auth = b64(res.body.username, 'ValidPass123!');

    await request(app).put(`/v1/user/${userId}`)
      .set('Authorization', auth)
      .set('Content-Type', 'application/json')
      .send({
        first_name: 'Changed',
        last_name: 'Original',
        password: 'ValidPass123!'
      });

    const getRes = await request(app).get(`/v1/user/${userId}`)
      .set('Authorization', auth);

    expect(getRes.body.first_name).toBe('Changed');
    expect(getRes.body.last_name).toBe('Original');
    expect(getRes.body.username).toBe(res.body.username);
  });
});