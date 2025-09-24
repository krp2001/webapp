const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.test') });

const request = require('supertest');
const app = require('../app'); // was ../src/app
const { sequelize, initDatabase } = require('../config/sequelize'); // was ../src/config/...
require('../models/user'); // was ../src/models/user

const b64 = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

describe('Users API (E2E)', () => {
  const username = `test${Date.now()}@example.com`;
  const password = 'Somepassw0rd!';
  let id;

  beforeAll(async () => {
    await initDatabase();
    // Fresh DB for tests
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
      .send({ first_name: 'Janet', last_name: 'Done' });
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
      .send({ password: newPass });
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
      .send({ username: 'hack@example.com', account_created: '2020-01-01' });
    expect(res.status).toBe(400);
    expect(res.text).toBe('');
  });

  test('GET other user -> 403 (empty body)', async () => {
    // create another user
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
});
