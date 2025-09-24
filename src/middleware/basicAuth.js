const User = require('../models/user');
const bcrypt = require('bcrypt');

function pickLoginWhere(identifier) {
  // Sequelize v6: rawAttributes; v7: getAttributes()
  const attrs = User.rawAttributes || (User.getAttributes ? User.getAttributes() : null);
  if (attrs?.email) return { email: identifier };
  if (attrs?.username) return { username: identifier };
  // Fallback: assume username
  return { username: identifier };
}

async function basicAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Basic ')) {
      res.set('WWW-Authenticate', 'Basic realm="user"');
      return res.status(401).end();
    }

    const [identifier, password] = Buffer.from(h.slice(6), 'base64')
      .toString('utf8')
      .split(':');

    if (!identifier || !password) return res.status(401).end();

    const where = pickLoginWhere(identifier);
    const user = await User.findOne({ where });
    if (!user) return res.status(401).end();

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).end();

    // Attach to req for controllers
    req.user = { id: user.id, username: user.username || user.email };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = basicAuth; // default export
