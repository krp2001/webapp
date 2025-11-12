jest.mock('../../models/user', () => ({ findOne: jest.fn() }));
jest.mock('bcrypt', () => ({ compare: jest.fn() }));

const User = require('../../models/user');
const bcrypt = require('bcrypt');
const basicAuth = require('../../middleware/basicAuth'); 

const makeRes = () => {
  const res = {
    statusCode: 0, headers: {}, ended: false,
    set(k,v){ this.headers[k.toLowerCase()] = v; },
    status(c){ this.statusCode = c; return this; },
    end(){ this.ended = true; return this; }
  };
  return res;
};

describe('basicAuth unit', () => {
  test('401 when header missing', async () => {
    const req = { headers: {} };
    const res = makeRes();
    const next = jest.fn();
    await basicAuth(req, res, next);
    expect(res.statusCode).toBe(401);
    expect(res.headers['www-authenticate']).toMatch(/Basic/i);
    expect(next).not.toHaveBeenCalled();
  });

  test('401 when user not found', async () => {
    User.findOne.mockResolvedValue(null);
    const req = { headers: { authorization: 'Basic ' + Buffer.from('a@b.com:x').toString('base64') } };
    const res = makeRes();
    await basicAuth(req, res, () => {});
    expect(res.statusCode).toBe(401);
  });

  test('401 when bad password', async () => {
    User.findOne.mockResolvedValue({ id: 1, email: 'a@b.com', password_hash: 'h',email_verified: true });
    bcrypt.compare.mockResolvedValue(false);
    const req = { headers: { authorization: 'Basic ' + Buffer.from('a@b.com:x').toString('base64') } };
    const res = makeRes();
    await basicAuth(req, res, () => {});
    expect(res.statusCode).toBe(401);
  });

  test('next() on success and sets req.user', async () => {
    User.findOne.mockResolvedValue({ id: 1, email: 'a@b.com', password_hash: 'h',email_verified: true });
    bcrypt.compare.mockResolvedValue(true);
    const req = { headers: { authorization: 'Basic ' + Buffer.from('a@b.com:x').toString('base64') } };
    const res = makeRes();
    const next = jest.fn();
    await basicAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: 1, username: 'a@b.com' });
  });
});
