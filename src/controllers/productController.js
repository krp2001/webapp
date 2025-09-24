const Product = require('../models/product');
const { createProductSchema, updateProductSchema } = require('../services/productValidation');

// POST /v1/product (auth required)
async function createProduct(req, res, next) {
  try {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();

    const p = await Product.create({ owner_id: req.user.id, ...parsed.data });
    // 201 with JSON body
    return res.status(201).json({
      id: p.id,
      owner_id: p.owner_id,
      name: p.name,
      description: p.description ?? null,
      quantity: p.quantity,
      price: p.price ?? null,
      created_at: p.created_at,
      updated_at: p.updated_at
    });
  } catch (err) {
    return next(err);
  }
}

// GET /v1/product/:id (public)
async function getProduct(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    if (!Number.isFinite(id)) return res.status(400).end();

    const p = await Product.findByPk(id);
    if (!p) return res.status(404).end();

    return res.json({
      id: p.id,
      owner_id: p.owner_id,
      name: p.name,
      description: p.description ?? null,
      quantity: p.quantity,
      price: p.price ?? null,
      created_at: p.created_at,
      updated_at: p.updated_at
    });
  } catch (err) {
    return next(err);
  }
}

// PUT/PATCH /v1/product/:id (auth + owner-only) -> 204
async function updateProduct(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    if (!Number.isFinite(id)) return res.status(400).end();

    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();

    const p = await Product.findByPk(id);
    if (!p) return res.status(404).end();
    if (p.owner_id !== req.user.id) return res.status(403).end();

    Object.assign(p, parsed.data);
    await p.save();
    return res.status(204).end();
  } catch (err) {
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
    if (p.owner_id !== req.user.id) return res.status(403).end();

    await p.destroy();
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { createProduct, getProduct, updateProduct, deleteProduct };
