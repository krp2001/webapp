const User = require('../../models/user');

async function verifyUserEmail(userId) {
  const user = await User.findByPk(userId);
  if (user) {
    user.email_verified = true;
    user.verification_token = null;
    user.token_created_at = null;
    await user.save();
  }
  return user;
}

module.exports = { verifyUserEmail };