const express = require('express');
const { basicAuth } = require('../middleware/basicAuth');
const User = require('../models/user');
const { createUser, updateSelf } = require('../controllers/userController');

const router = express.Router();

// Public create
router.post('/v1/user', createUser);

// GET /v1/user/:userId (auth)
router.get('/v1/user/:userId', basicAuth, async (req, res) => {
  // robust integer parse
  const id = Number.parseInt(String(req.params.userId).trim(), 10);
  if (!Number.isFinite(id)) return res.status(400).end();

  const target = await User.findByPk(id, {
    attributes: ['id','username','first_name','last_name','account_created','account_updated']
  });
  if (!target) return res.status(404).end();

  // caller must be the same user
  if (id !== req.user.id) return res.status(403).end();

  res.type('application/json');
  return res.status(200).json(target);
});

// PUT /v1/user/:userId 
router.put('/v1/user/:userId', basicAuth, async (req, res, next) => {
  const id = Number.parseInt(String(req.params.userId).trim(), 10);
  if (!Number.isFinite(id)) return res.status(400).end();

  const target = await User.findByPk(id);
  if (!target) return res.status(404).end();
  if (id !== req.user.id) return res.status(403).end();

  return updateSelf(req, res, next);
});

module.exports = router;
