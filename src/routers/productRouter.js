const express = require('express');
const basicAuth = require('../middleware/basicAuth');
const { createProduct, getProduct,  updateProductPUT,updateProductPATCH, deleteProduct } = require('../controllers/productController');

const r = express.Router();

r.post('/v1/product', basicAuth, createProduct);
r.get('/v1/product/:id', getProduct);
r.put('/v1/product/:id', basicAuth, updateProductPUT);
r.patch('/v1/product/:id', basicAuth, updateProductPATCH);
r.delete('/v1/product/:id', basicAuth, deleteProduct);

module.exports = r;
