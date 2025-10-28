const bcrypt = require('bcrypt');
const User = require('../models/user');
const { 
  createUserSchema, 
  updateUserSchemaPUT, 
  updateUserSchemaPATCH 
} = require('../services/validation');
const logger = require('../config/logger');
const { trackDBQuery } = require('../config/metrics');

const COST = Number(process.env.BCRYPT_COST || 12);

async function createUser(req, res, next) {
  try {
    logger.info('Create user request', {
      hasBody: !!req.body,
      bodyKeys: req.body ? Object.keys(req.body) : []
    });

    if (!req.body) {
      logger.warn('No request body provided');
      return res.status(400).end();
    }

    if ('account_created' in req.body || 'account_updated' in req.body) {
      logger.warn('Audit field manipulation attempt', {
        fields: Object.keys(req.body).filter(k => 
          k === 'account_created' || k === 'account_updated'
        )
      });
      return res.status(400).end();
    }

    const parse = createUserSchema.safeParse(req.body);
    if (!parse.success) {
      logger.warn('User creation validation failed', {
        errors: parse.error.errors
      });
      return res.status(400).end();
    }

    const { username, password, first_name, last_name } = parse.data;
    
    // Check for duplicate
    const dbStart1 = Date.now();
    const exists = await User.findOne({ where: { username } });
    trackDBQuery('user_findOne_by_username', Date.now() - dbStart1);
    
    if (exists) {
      logger.warn('Duplicate username attempt', { username });
      return res.status(400).end();
    }

    // Create user
    const salt = await bcrypt.genSalt(COST);
    const password_hash = await bcrypt.hash(password, salt);

    const dbStart2 = Date.now();
    const user = await User.create({ username, password_hash, first_name, last_name });
    trackDBQuery('user_create', Date.now() - dbStart2);
    
    logger.info('User created successfully', {
      userId: user.id,
      username: user.username
    });
    
    return res.status(201).json(user.toJSON());
  } catch (err) {
    logger.error('User creation failed', {
      error: err.message,
      stack: err.stack
    });
    return next(err);
  }
}

async function getUser(req, res) {
  const id = Number.parseInt(String(req.params.userId).trim(), 10);
  
  if (!Number.isFinite(id)) {
    logger.warn('Invalid user ID format', { userId: req.params.userId });
    return res.status(400).end();
  }

  logger.info('Get user request', {
    requestedUserId: id,
    authenticatedUserId: req.user.id
  });

  // Check if user exists BEFORE authorization check
  const dbStart = Date.now();
  const target = await User.findByPk(id, {
    attributes: ['id','username','first_name','last_name','account_created','account_updated']
  });
  trackDBQuery('user_findByPk', Date.now() - dbStart);
  
  if (!target) {
    logger.warn('User not found', { userId: id });
    return res.status(404).end();
  }

  // Authorization check - users can only access their own account information
  if (id !== req.user.id) {
    logger.warn('Unauthorized access attempt', {
      requestedUserId: id,
      authenticatedUserId: req.user.id
    });
    return res.status(403).end();
  }

  logger.info('User retrieved successfully', { userId: id });
  return res.status(200).json(target);
}

async function updateUserPUT(req, res, next) {
  try {
    logger.info('Update user (PUT) request', {
      userId: req.user.id,
      bodyKeys: Object.keys(req.body)
    });

    const parse = updateUserSchemaPUT.safeParse(req.body);
    if (!parse.success) {
      logger.warn('User update validation failed', {
        errors: parse.error.errors
      });
      return res.status(400).end();
    }

    if ('account_created' in req.body || 'account_updated' in req.body || 'username' in req.body) {
      logger.warn('Attempt to modify read-only fields', {
        fields: Object.keys(req.body)
      });
      return res.status(400).end();
    }

    const dbStart1 = Date.now();
    const user = await User.findByPk(req.user.id);
    trackDBQuery('user_findByPk', Date.now() - dbStart1);
    
    if (!user) {
      logger.warn('User not found for update', { userId: req.user.id });
      return res.status(404).end();
    }

    user.first_name = parse.data.first_name;
    user.last_name = parse.data.last_name;
    
    const salt = await bcrypt.genSalt(COST);
    user.password_hash = await bcrypt.hash(parse.data.password, salt);

    const dbStart2 = Date.now();
    await user.save();
    trackDBQuery('user_update', Date.now() - dbStart2);

    logger.info('User updated successfully (PUT)', { userId: user.id });
    return res.status(204).end();
  } catch (err) {
    logger.error('User update failed (PUT)', {
      error: err.message,
      stack: err.stack,
      userId: req.user.id
    });
    return next(err);
  }
}

async function updateUserPATCH(req, res, next) {
  try {
    logger.info('Update user (PATCH) request', {
      userId: req.user.id,
      bodyKeys: Object.keys(req.body)
    });

    const parse = updateUserSchemaPATCH.safeParse(req.body);
    if (!parse.success) {
      logger.warn('User patch validation failed', {
        errors: parse.error.errors
      });
      return res.status(400).end();
    }

    if ('account_created' in req.body || 'account_updated' in req.body || 'username' in req.body) {
      logger.warn('Attempt to modify read-only fields', {
        fields: Object.keys(req.body)
      });
      return res.status(400).end();
    }

    const dbStart1 = Date.now();
    const user = await User.findByPk(req.user.id);
    trackDBQuery('user_findByPk', Date.now() - dbStart1);
    
    if (!user) {
      logger.warn('User not found for patch', { userId: req.user.id });
      return res.status(404).end();
    }

    if (parse.data.first_name !== undefined) user.first_name = parse.data.first_name;
    if (parse.data.last_name !== undefined) user.last_name = parse.data.last_name;
    if (parse.data.password !== undefined) {
      const salt = await bcrypt.genSalt(COST);
      user.password_hash = await bcrypt.hash(parse.data.password, salt);
    }

    const dbStart2 = Date.now();
    await user.save();
    trackDBQuery('user_update', Date.now() - dbStart2);
    
    logger.info('User patched successfully', { userId: user.id });
    return res.status(204).end();
  } catch (err) {
    logger.error('User patch failed', {
      error: err.message,
      stack: err.stack,
      userId: req.user.id
    });
    return next(err);
  }
}

module.exports = { 
  createUser, 
  getUser, 
  updateUserPUT, 
  updateUserPATCH 
};