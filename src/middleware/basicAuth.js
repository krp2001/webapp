const bcrypt = require('bcrypt');
const User = require('../models/user');

async function basicAuth(req, res, next) {
  const hdr = req.headers['authorization'];
  if (!hdr || !hdr.startsWith('Basic ')) {
    res.set('WWW-Authenticate', 'Basic');
    return res.status(401).end();
  }

  try {
    const decoded = Buffer.from(hdr.slice(6), 'base64').toString('utf8');
    const [username, pass] = decoded.split(':');
    if (!username || !pass) return res.status(401).end();

    const user = await User.findOne({ where: { username: username.toLowerCase() } });
    if (!user) return res.status(401).end();

    const ok = await bcrypt.compare(pass, user.password_hash);
    if (!ok) return res.status(401).end();

    req.user = { id: user.id, username: user.username };
    return next();
  } catch {
    return res.status(401).end();
  }
}

module.exports = { basicAuth };
