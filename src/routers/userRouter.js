const express = require('express');
const { basicAuth } = require('../middleware/basicAuth');
const { createUser, getSelf, updateSelf } = require('../controllers/userController');

const router = express.Router();

router.post('/v1/user', createUser);
router.get('/v1/user/self', basicAuth, getSelf);
router.patch('/v1/user/self', basicAuth, updateSelf);

module.exports = router;
