const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/user');
const snsService = require('../services/snsService');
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
      const error = new Error('Bad Request: Request body is required');
      error.status = 400;
      throw error;
    }

    if ('account_created' in req.body || 'account_updated' in req.body) {
      const error = new Error('Bad Request: Cannot set read-only fields account_created or account_updated');
      error.status = 400;
      throw error;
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

    // Generate verification token
    const verificationToken = uuidv4();
    const tokenCreatedAt = new Date();

    // Create user
    const salt = await bcrypt.genSalt(COST);
    const password_hash = await bcrypt.hash(password, salt);

    const dbStart2 = Date.now();
    const user = await User.create({ 
      username, 
      password_hash, 
      first_name, 
      last_name, 
      email_verified: false,          
      verification_token: verificationToken,  
      token_created_at: tokenCreatedAt   
    });
    trackDBQuery('user_create', Date.now() - dbStart2);
    
    logger.info('Demo User created successfully', {
      userId: user.id,
      username: user.username
    });

    try {
      await snsService.publishUserVerification(username, verificationToken);
      logger.info('Verification email requested via SNS', {
        userId: user.id,
        email: username
      });
    } catch (snsError) {
      // Log error but don't fail user creation
      logger.error('SNS publish failed', {
        userId: user.id,
        error: snsError.message
      });
    }
    
    return res.status(201).json(user.toJSON());
  } catch (err) {
    return next(err);
  }
}

// Email verification endpoint
async function verifyEmail(req, res, next) {
  try {
    const { email, token } = req.query;

    logger.info('Email verification request', { 
      email: email,
      hasToken: !!token 
    });

    if (!email || !token) {
      logger.warn('Verification request missing parameters');
      return res.status(400).end();
    }

    const dbStart = Date.now();
    const user = await User.findOne({ 
      where: { username: email } 
    });
    trackDBQuery('user_findOne_for_verification', Date.now() - dbStart);

    if (!user) {
      logger.warn('Verification failed: user not found', { email });
      return res.status(400).end();
    }

    // Check if already verified
    if (user.email_verified) {
      logger.info('User already verified', { 
        userId: user.id,
        email 
      });
      return res.status(200).end();
    }

    // Check if token matches
    if (user.verification_token !== token) {
      logger.warn('Verification failed: token mismatch', {
        userId: user.id,
        email
      });
      return res.status(400).end();
    }

    // Check if token expired (1 minute = 60000 ms)
    const tokenAge = Date.now() - new Date(user.token_created_at).getTime();
    const ONE_MINUTE = 60 * 1000;

    if (tokenAge > ONE_MINUTE) {
      logger.warn('Verification failed: token expired', {
        userId: user.id,
        email,
        tokenAgeSeconds: Math.floor(tokenAge / 1000)
      });
      return res.status(400).end();
    }

    // Mark as verified
    user.email_verified = true;
    user.verification_token = null;
    user.token_created_at = null;

    const dbStart2 = Date.now();
    await user.save();
    trackDBQuery('user_email_verify', Date.now() - dbStart2);

    logger.info('Email verified successfully', {
      userId: user.id,
      email
    });

    return res.status(200).end();
  } catch (err) {
    return next(err);
  }
}

async function getUser(req, res, next) {
  try{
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
    const error = new Error('Forbidden: Cannot access other user data');
    error.status = 403;
    throw error;
  }

  logger.info('User retrieved successfully', { userId: id });
  return res.status(200).json(target);
}  catch (err) {
    return next(err);
  }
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
    return next(err);
  }
}

module.exports = { 
  createUser, 
  getUser, 
  updateUserPUT, 
  updateUserPATCH,
  verifyEmail  
};
