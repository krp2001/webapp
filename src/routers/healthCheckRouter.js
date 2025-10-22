const express = require('express');
const { healthz, methodNotAllowed } = require('../controllers/healthCheckController');

const router = express.Router();

// only get is permitted 
router.get('/', healthzz);
router.head('/', methodNotAllowed);
router.all('/', methodNotAllowed);


module.exports = router;
