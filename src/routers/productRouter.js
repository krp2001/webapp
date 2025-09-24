const express = require('express');
const basicAuth = require('../middleware/basicAuth');
const { createProduct, getProduct, updateProduct, deleteProduct } = require('../controllers/productController');

const r = express.Router();

r.post('/v1/product', basicAuth, createProduct);
r.get('/v1/product/:id', getProduct);
r.put('/v1/product/:id', basicAuth, updateProduct);
r.patch('/v1/product/:id', basicAuth, updateProduct);
r.delete('/v1/product/:id', basicAuth, deleteProduct);

module.exports = r;
