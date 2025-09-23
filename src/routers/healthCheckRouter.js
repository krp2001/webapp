const express = require('express');
const { healthz, methodNotAllowed } = require('../controllers/healthCheckController');

const router = express.Router();

// only get is permitted 
router.head('/', methodNotAllowed);
router.get('/', healthz);
router.all('/', methodNotAllowed);


module.exports = router;
