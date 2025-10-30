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
      res.set('WWW-Authenticate', 'Basic realm="user"');
      const error = new Error('Unauthorized: Missing or invalid Authorization header');
      error.status = 401;
      throw error;  
    }

    const [identifier, password] = Buffer.from(h.slice(6), 'base64')
      .toString('utf8')
      .split(':');

    if (!identifier || !password) {
      const error = new Error('Unauthorized: Invalid credentials format in Authorization header');
      error.status = 401;
      throw error;  
    }

    const where = pickLoginWhere(identifier);
    const user = await User.findOne({ where });
    
    if (!user) {
      const error = new Error('Unauthorized: User not found with provided credentials');
      error.status = 401;
      throw error;  
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      const error = new Error('Unauthorized: Invalid password for user');
      error.status = 401;
      throw error;  
    }

    logger.info('User authenticated successfully', {
      userId: user.id,
      username: user.username || user.email
    });

    // Attach to req for controllers
    req.user = { id: user.id, username: user.username || user.email };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = basicAuth;