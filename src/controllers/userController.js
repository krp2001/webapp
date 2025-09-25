const bcrypt = require('bcrypt');
const User = require('../models/user');
const { 
  createUserSchema, 
  updateUserSchemaPUT, 
  updateUserSchemaPATCH 
} = require('../services/validation');

// BCrypt cost factor from environment variable
const COST = Number(process.env.BCRYPT_COST || 12);

async function createUser(req, res, next) {
  try {
    console.log('=== CREATE USER CALLED ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    if (!req.body) {
      console.log('No request body provided, returning 400');
      return res.status(400).end();
    }

    // Prevent audit trail manipulation
    if ('account_created' in req.body || 'account_updated' in req.body) {
      console.log('Audit fields detected, returning 400');
      return res.status(400).end();
    }

    console.log('About to validate schema...');
    // Validate request body against schema
    const parse = createUserSchema.safeParse(req.body);
    console.log('Validation result:', parse.success);
    if (!parse.success) {
      console.log('Validation errors:', parse.error);
      return res.status(400).end();
    }

    const { username, password, first_name, last_name } = parse.data;
    
    // Prevent duplicate accounts
    const exists = await User.findOne({ where: { username } });
    if (exists) return res.status(400).end();

    // Generate unique salt for this password
    const salt = await bcrypt.genSalt(COST);
    const password_hash = await bcrypt.hash(password, salt);

    const user = await User.create({ username, password_hash, first_name, last_name });
    return res.status(201).json(user.toJSON());
  } catch (err) {
    return next(err);
  }
}

async function getUser(req, res) {
  const id = Number.parseInt(String(req.params.userId).trim(), 10);
  if (!Number.isFinite(id)) return res.status(400).end();

  const target = await User.findByPk(id, {
    attributes: ['id','username','first_name','last_name','account_created','account_updated']
  });
  if (!target) return res.status(404).end();

  // Authorization check - users can only access their own account information
  if (id !== req.user.id) return res.status(403).end();

  return res.status(200).json(target);
}

async function updateUserPUT(req, res, next) {
  try {
    // Validate ALL required fields are present for PUT
    const parse = updateUserSchemaPUT.safeParse(req.body);
    if (!parse.success) return res.status(400).end();

    if ('account_created' in req.body || 'account_updated' in req.body || 'username' in req.body) {
      return res.status(400).end();
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).end();

    user.first_name = parse.data.first_name;
    user.last_name = parse.data.last_name;
    
    const salt = await bcrypt.genSalt(COST);
    user.password_hash = await bcrypt.hash(parse.data.password, salt);


    // Only save if data actually changed
    if (user.changed()) {
      await user.save();
    }

    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

async function updateUserPATCH(req, res, next) {
  try {
    // Validate provided fields and ensure at least one field is present
    const parse = updateUserSchemaPATCH.safeParse(req.body);
    if (!parse.success) return res.status(400).end();

    // Audit trail protection - reject attempts to modify read-only fields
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

    // Only save if data actually changed
    if (user.changed()) {
      await user.save();
    }    
    
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { 
  createUser, 
  getUser, 
  updateUserPUT, 
  updateUserPATCH 
};