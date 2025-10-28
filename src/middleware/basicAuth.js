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
      logger.warn('Missing or invalid Authorization header', {
        path: req.path,
        method: req.method
      });
      res.set('WWW-Authenticate', 'Basic realm="user"');
      return res.status(401).end();
    }

    const [identifier, password] = Buffer.from(h.slice(6), 'base64')
      .toString('utf8')
      .split(':');

    if (!identifier || !password) {
      logger.warn('Invalid credentials format', {
        path: req.path
      });
      return res.status(401).end();
    }

    const where = pickLoginWhere(identifier);
    const user = await User.findOne({ where });
    
    if (!user) {
      logger.warn('User not found during authentication', {
        identifier: identifier,
        path: req.path
      });
      return res.status(401).end();
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      logger.warn('Invalid password for user', {
        userId: user.id,
        path: req.path
      });
      return res.status(401).end();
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
      error: err.message,
      stack: err.stack,
      path: req.path
    });
    return next(err);
  }
}

module.exports = basicAuth;