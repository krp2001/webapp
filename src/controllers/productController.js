const Product = require('../models/product');
const { createProductSchema, updateProductSchemaPUT, updateProductSchemaPATCH  } = require('../services/productValidation');
const logger = require('../config/logger');
const { trackDBQuery } = require('../config/metrics');

async function createProduct(req, res, next) {
  try {
    logger.info('Create product request', {
      userId: req.user.id,
      sku: req.body?.sku
    });

    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      const error = new Error('Bad Request: Product validation failed');
      error.status = 400;
      error.details = parsed.error.errors;
      throw error;
    }

    // Check for duplicate SKU
    const dbStart1 = Date.now();
    const existingProduct = await Product.findOne({ 
      where: { sku: parsed.data.sku } 
    });
    trackDBQuery('product_findOne_by_sku', Date.now() - dbStart1);
    
    if (existingProduct) {
      const error = new Error('Bad Request: Product with this SKU already exists');
      error.status = 400;
      throw error;
    }

    const dbStart2 = Date.now();
    const p = await Product.create({ 
      owner_user_id: req.user.id, 
      ...parsed.data 
    });
    trackDBQuery('product_create', Date.now() - dbStart2);

    logger.info('Product created successfully', {
      productId: p.id,
      sku: p.sku,
      userId: req.user.id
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
    if (err.name === 'SequelizeUniqueConstraintError' || 
        err.name === 'SequelizeValidationError') {
      return res.status(400).end(); 
    }
    return next(err);
  }
}

async function getProduct(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    
    if (!Number.isFinite(id)) {
      const error = new Error('Bad Request: Product ID must be a valid integer');
      error.status = 400;
      throw error;
    }

    logger.info('Get product request', { productId: id });

    const dbStart = Date.now();
    const p = await Product.findByPk(id);
    trackDBQuery('product_findByPk', Date.now() - dbStart);
    
    if (!p) {
      const error = new Error('Not Found: Product does not exist');
      error.status = 404;
      throw error;
    }

    logger.info('Product retrieved successfully', { productId: id });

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
    
    if (!Number.isFinite(id)) {
      logger.warn('Invalid product ID format', { productId: req.params.id });
      return res.status(400).end();
    }

    logger.info('Update product (PUT) request', {
      productId: id,
      userId: req.user.id
    });

    const parsed = updateProductSchemaPUT.safeParse(req.body);
    if (!parsed.success) {
      logger.warn('Product update validation failed', {
        errors: parsed.error.errors
      });
      return res.status(400).end();
    }

    const dbStart1 = Date.now();
    const p = await Product.findByPk(id);
    trackDBQuery('product_findByPk', Date.now() - dbStart1);
    
    if (!p) {
      logger.warn('Product not found for update', { productId: id });
      return res.status(404).end();
    }
    
    if (p.owner_user_id !== req.user.id) {
      const error = new Error('Forbidden: Cannot upload image to product owned by another user');
      error.status = 403;
      throw error;
    }

    Object.assign(p, parsed.data);
    
    const dbStart2 = Date.now();
    await p.save();
    trackDBQuery('product_update', Date.now() - dbStart2);
    
    logger.info('Product updated successfully (PUT)', {
      productId: id
    });
    
    return res.status(204).end();
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError' || 
        err.name === 'SequelizeValidationError') {
      return res.status(400).end();
    }
    return next(err);
  }
}

async function updateProductPATCH(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    
    if (!Number.isFinite(id)) {
      logger.warn('Invalid product ID format', { productId: req.params.id });
      return res.status(400).end();
    }

    logger.info('Update product (PATCH) request', {
      productId: id,
      userId: req.user.id,
      fields: Object.keys(req.body)
    });

    const parsed = updateProductSchemaPATCH.safeParse(req.body);
    if (!parsed.success) {
      logger.warn('Product patch validation failed', {
        errors: parsed.error.errors
      });
      return res.status(400).end();
    }

    const dbStart1 = Date.now();
    const p = await Product.findByPk(id);
    trackDBQuery('product_findByPk', Date.now() - dbStart1);
    
    if (!p) {
      logger.warn('Product not found for patch', { productId: id });
      return res.status(404).end();
    }
    
    if (p.owner_user_id !== req.user.id) {
      const error = new Error('Forbidden: Cannot upload image to product owned by another user');
      error.status = 403;
      throw error;

    }

    Object.assign(p, parsed.data);
    
    const dbStart2 = Date.now();
    await p.save();
    trackDBQuery('product_update', Date.now() - dbStart2);
    
    logger.info('Product patched successfully', { productId: id });
    
    return res.status(204).end();
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError' || 
        err.name === 'SequelizeValidationError') {
      return res.status(400).end();
    }
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = Number.parseInt(String(req.params.id).trim(), 10);
    
    if (!Number.isFinite(id)) {
      logger.warn('Invalid product ID format', { productId: req.params.id });
      return res.status(400).end();
    }

    logger.info('Delete product request', {
      productId: id,
      userId: req.user.id
    });

    const dbStart1 = Date.now();
    const p = await Product.findByPk(id);
    trackDBQuery('product_findByPk', Date.now() - dbStart1);
    
    if (!p) {
      logger.warn('Product not found for deletion', { productId: id });
      return res.status(404).end();
    }
    
    if (p.owner_user_id !== req.user.id) {
      const error = new Error('Forbidden: Cannot upload image to product owned by another user');
      error.status = 403;
      throw error;
    }

    const dbStart2 = Date.now();
    await p.destroy();
    trackDBQuery('product_delete', Date.now() - dbStart2);
    
    logger.info('Product deleted successfully', { productId: id });
    
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { createProduct, getProduct, updateProductPUT, updateProductPATCH, deleteProduct };