const express = require('express');
const basicAuth = require('../middleware/basicAuth');
const { 
  createUser, 
  getUser,
  updateUserPUT, 
  updateUserPATCH,
  verifyEmail 
} = require('../controllers/userController');

const router = express.Router();

router.post('/v1/user', createUser);
router.get('/v1/user/verify', verifyEmail);
router.get('/v1/user/:userId', basicAuth, getUser);
router.put('/v1/user/:userId', basicAuth, updateUserPUT);    // All fields required
router.patch('/v1/user/:userId', basicAuth, updateUserPATCH); // Partial updates

module.exports = router;