const User = require('../models/user');
const bcrypt = require('bcrypt');
const logger = require('../config/logger');

function pickLoginWhere(identifier) {
  const attrs = User.rawAttributes || (User.getAttributes ? User.getAttributes() : null);
  if (attrs?.email) return { email: identifier };
  if (attrs?.username) return { username: identifier };
  return { username: identifier };
}

async function basicAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Basic ')) {
      const error = new Error('Missing or invalid Authorization header');  
      logger.error('Authentication failed', {
        method: req.method,
        path: req.path,
        status: 401,
        message: error.message,
        errorName: error.name,
        stack: error.stack,
        userAgent: req.headers['user-agent'] || 'unknown'
      });
      res.set('WWW-Authenticate', 'Basic realm="user"');
      return res.status(401).end();
    }

    const [identifier, password] = Buffer.from(h.slice(6), 'base64')
      .toString('utf8')
      .split(':');

    if (!identifier || !password) {
      const error = new Error('Invalid credentials format');  
      logger.error('Authentication failed', {
        method: req.method,
        path: req.path,
        status: 401,
        message: error.message,
        errorName: error.name,
        stack: error.stack,
        userAgent: req.headers['user-agent'] || 'unknown'
      });
      return res.status(401).end();
    }

    const where = pickLoginWhere(identifier);
    const user = await User.findOne({ where });
    
    if (!user) {
      const error = new Error('User not found');  
      logger.error('Authentication failed', {
        method: req.method,
        path: req.path,
        status: 401,
        message: error.message,
        errorName: error.name,
        stack: error.stack,
        userAgent: req.headers['user-agent'] || 'unknown',
        identifier: identifier
      });
      return res.status(401).end();
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      const error = new Error('Invalid password'); 
      logger.error('Authentication failed', {
        method: req.method,
        path: req.path,
        status: 401,
        message: error.message,
        errorName: error.name,
        stack: error.stack,
        userAgent: req.headers['user-agent'] || 'unknown',
        userId: user.id
      });
      return res.status(401).end();
    }

    // Check email verification
    if (!user.email_verified) {
      logger.warn('Access denied: email not verified', {
        userId: user.id,
        username: user.username,
        method: req.method,
        path: req.path
      });
      return res.status(403).end();  // 403 Forbidden for unverified users
    }

    logger.info('User authenticated successfully', {
      userId: user.id,
      username: user.username || user.email
    });

    // Attach to req for controllers
    req.user = { id: user.id, username: user.username || user.email };
    return next();
  } catch (err) {
    logger.error('Authentication error', {
      method: req.method,
      path: req.path,
      status: 500,
      message: err.message,
      errorName: err.name,
      stack: err.stack,
      userAgent: req.headers['user-agent'] || 'unknown'
    });
    return next(err);
  }
}

module.exports = basicAuth;