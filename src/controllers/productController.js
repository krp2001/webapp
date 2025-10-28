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
      logger.warn('Product creation validation failed', {
        errors: parsed.error.errors
      });
      return res.status(400).end();
    }

    // Check for duplicate SKU
    const dbStart1 = Date.now();
    const existingProduct = await Product.findOne({ 
      where: { sku: parsed.data.sku } 
    });
    trackDBQuery('product_findOne_by_sku', Date.now() - dbStart1);
    
    if (existingProduct) {
      logger.warn('Duplicate SKU attempt', { sku: parsed.data.sku });
      return res.status(400).end();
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
    logger.error('Product creation failed', {
      error: err.message,
      stack: err.stack,
      errorName: err.name,
      userId: req.user.id
    });
    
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
      logger.warn('Invalid product ID format', { productId: req.params.id });
      return res.status(400).end();
    }

    logger.info('Get product request', { productId: id });

    const dbStart = Date.now();
    const p = await Product.findByPk(id);
    trackDBQuery('product_findByPk', Date.now() - dbStart);
    
    if (!p) {
      logger.warn('Product not found', { productId: id });
      return res.status(404).end();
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
    logger.error('Get product failed', {
      error: err.message,
      stack: err.stack,
      productId: req.params.id
    });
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
      logger.warn('Unauthorized product update attempt', {
        productId: id,
        userId: req.user.id,
        ownerId: p.owner_user_id
      });
      return res.status(403).end();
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
    logger.error('Product update failed (PUT)', {
      error: err.message,
      stack: err.stack,
      errorName: err.name,
      productId: req.params.id,
      userId: req.user.id
    });
    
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
      logger.warn('Unauthorized product patch attempt', {
        productId: id,
        userId: req.user.id,
        ownerId: p.owner_user_id
      });
      return res.status(403).end();
    }

    Object.assign(p, parsed.data);
    
    const dbStart2 = Date.now();
    await p.save();
    trackDBQuery('product_update', Date.now() - dbStart2);
    
    logger.info('Product patched successfully', { productId: id });
    
    return res.status(204).end();
  } catch (err) {
    logger.error('Product patch failed', {
      error: err.message,
      stack: err.stack,
      errorName: err.name,
      productId: req.params.id,
      userId: req.user.id
    });
    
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
      logger.warn('Unauthorized product deletion attempt', {
        productId: id,
        userId: req.user.id,
        ownerId: p.owner_user_id
      });
      return res.status(403).end();
    }

    const dbStart2 = Date.now();
    await p.destroy();
    trackDBQuery('product_delete', Date.now() - dbStart2);
    
    logger.info('Product deleted successfully', { productId: id });
    
    return res.status(204).end();
  } catch (err) {
    logger.error('Product deletion failed', {
      error: err.message,
      stack: err.stack,
      productId: req.params.id,
      userId: req.user.id
    });
    return next(err);
  }
}

module.exports = { createProduct, getProduct, updateProductPUT, updateProductPATCH, deleteProduct };