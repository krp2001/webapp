const bcrypt = require('bcrypt');
const User = require('../models/user');
const { createUserSchema, updateUserSchema } = require('../services/validation');

const COST = Number(process.env.BCRYPT_COST || 12);

async function createUser(req, res, next) {
  try {
    if ('account_created' in req.body || 'account_updated' in req.body) {
      return res.status(400).end();
    }

    const parse = createUserSchema.safeParse(req.body);
    if (!parse.success) return res.status(400).end();

    const { username, password, first_name, last_name } = parse.data;
    
    const exists = await User.findOne({ where: { username } });
    if (exists) return res.status(400).end();

    const salt = await bcrypt.genSalt(COST);
    const password_hash = await bcrypt.hash(password, salt);

    const user = await User.create({ username, password_hash, first_name, last_name });
    return res.status(201).json(user.toJSON());
  } catch (err) {
    return next(err);
  }
}

async function getSelf(req, res) {
  const user = await User.findByPk(req.user.id, {
    attributes: ['id', 'username', 'first_name', 'last_name', 'account_created', 'account_updated']
  });
  if (!user) return res.status(404).end();
  return res.json(user);
}

async function updateSelf(req, res, next) {
  try {
    const parse = updateUserSchema.safeParse(req.body);
    if (!parse.success) return res.status(400).end();

    if ('account_created' in req.body || 'account_updated' in req.body || 'username' in req.body) {
      return res.status(400).end();
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).end();

    if (parse.data.first_name !== undefined) user.first_name = parse.data.first_name;
    if (parse.data.last_name !== undefined) user.last_name = parse.data.last_name;
    if (parse.data.password !== undefined) {
      const salt = await bcrypt.genSalt(COST);
      user.password_hash = await bcrypt.hash(parse.data.password, salt);
    }

    await user.save();
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { createUser, getSelf, updateSelf };
