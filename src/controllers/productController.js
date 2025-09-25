const Product = require('../models/product');
const { createProductSchema, updateProductSchemaPUT, updateProductSchemaPATCH  } = require('../services/productValidation');

// POST /v1/product (auth required)
async function createProduct(req, res, next) {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();

    // Check for duplicate SKU first
    const existingProduct = await Product.findOne({ 
      where: { sku: parsed.data.sku } 
    });
    if (existingProduct) {
      return res.status(400).end(); // Duplicate SKU
    }

    const p = await Product.create({ 
      owner_user_id: req.user.id, 
      ...parsed.data 
    });

    return res.status(201).json({
      id: p.id,
      name: p.name,
      description: p.description,
      sku: p.sku,
      manufacturer: p.manufacturer,
      quantity: p.quantity,
      date_added: p.date_added,
      date_last_updated: p.date_last_updated,
      owner_user_id: p.owner_user_id
    });
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).end(); 
    }
    if (err.name === 'SequelizeValidationError') {
      return res.status(400).end(); 
    }
    return next(err);
  }
}

// GET /v1/product/:id (auth required)
async function getProduct(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    if (!Number.isFinite(id)) return res.status(400).end();

    const p = await Product.findByPk(id);
    if (!p) return res.status(404).end();

    return res.json({
      id: p.id,
      name: p.name,
      description: p.description,
      sku: p.sku,
      manufacturer: p.manufacturer,
      quantity: p.quantity,
      date_added: p.date_added,
      date_last_updated: p.date_last_updated,
      owner_user_id: p.owner_user_id
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProductPUT(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    if (!Number.isFinite(id)) return res.status(400).end();

    const parsed = updateProductSchemaPUT.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();

    const p = await Product.findByPk(id);
    if (!p) return res.status(404).end();
    if (p.owner_user_id !== req.user.id) return res.status(403).end();

    Object.assign(p, parsed.data);
    if(p.changed()){
        await p.save();
    }
    return res.status(204).end();
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).end(); // Duplicate SKU
    }
    if (err.name === 'SequelizeValidationError') {
      return res.status(400).end(); // Other validation errors
    }
    return next(err);
  }
}

async function updateProductPATCH(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    if (!Number.isFinite(id)) return res.status(400).end();

    const parsed = updateProductSchemaPATCH.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();

    const p = await Product.findByPk(id);
    if (!p) return res.status(404).end();
    if (p.owner_user_id !== req.user.id) return res.status(403).end();

    Object.assign(p, parsed.data);
    if (p.changed()){
        await p.save();
    }
    return res.status(204).end();
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).end(); // Duplicate SKU
    }
    if (err.name === 'SequelizeValidationError') {
      return res.status(400).end(); // Other validation errors
    }
    return next(err);
  }
}

// DELETE /v1/product/:id (auth + owner-only) -> 204
async function deleteProduct(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    if (!Number.isFinite(id)) return res.status(400).end();

    const p = await Product.findByPk(id);
    if (!p) return res.status(404).end();
    if (p.owner_user_id !== req.user.id) return res.status(403).end();

    await p.destroy();
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { createProduct, getProduct, updateProductPUT, updateProductPATCH, deleteProduct };