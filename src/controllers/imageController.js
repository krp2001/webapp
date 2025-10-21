const Image = require('../models/image');
const Product = require('../models/product');
const s3Service = require('../services/s3Service');

/**
 * Upload image to product
 * POST /v1/product/:productId/image
 */
async function uploadImage(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    if (!Number.isFinite(productId)) return res.status(400).end();

    const userId = req.user.id;

    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).end();
    }

    // Verify product exists and belongs to user
    const product = await Product.findOne({
      where: {
        id: productId,
        owner_user_id: userId
      }
    });

    if (!product) {
      return res.status(403).end();
    }

    // Upload to S3
    const uploadResult = await s3Service.uploadFile(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      userId
    );

    // Save image metadata to database
    const image = await Image.create({
      product_id: productId,
      owner_user_id: userId,
      file_name: req.file.originalname,
      s3_bucket: uploadResult.s3_bucket,
      s3_key: uploadResult.s3_key,
      content_type: uploadResult.content_type,
      size_bytes: uploadResult.size_bytes
    });

    // Return image details using toJSON method
    return res.status(201).json(image.toJSON());

  } catch (error) {
    console.error('Upload image error:', error);
    
    if (error.message && error.message.includes('Invalid file type')) {
      return res.status(400).end();
    }
    
    return next(error);
  }
}

/**
 * Get all images for a product
 * GET /v1/product/:productId/image
 */
async function getProductImages(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    if (!Number.isFinite(productId)) return res.status(400).end();

    // Verify product exists
    const product = await Product.findByPk(productId);
    if (!product) {
      return res.status(404).end();
    }

    // Get all images for the product
    const images = await Image.findAll({
      where: { product_id: productId }
    });

    // Use toJSON to format response
    return res.status(200).json(images.map(img => img.toJSON()));

  } catch (error) {
    console.error('Get product images error:', error);
    return next(error);
  }
}

/**
 * Get specific image details
 * GET /v1/product/:productId/image/:imageId
 */
async function getImageById(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    const imageId = Number.parseInt(String(req.params.imageId).trim(), 10);
    
    if (!Number.isFinite(productId) || !Number.isFinite(imageId)) {
      return res.status(400).end();
    }

    // Find image
    const image = await Image.findOne({
      where: {
        id: imageId,
        product_id: productId
      }
    });

    if (!image) {
      return res.status(404).end();
    }

    // Use toJSON to format response
    return res.status(200).json(image.toJSON());

  } catch (error) {
    console.error('Get image by ID error:', error);
    return next(error);
  }
}

/**
 * Delete image
 * DELETE /v1/product/:productId/image/:imageId
 */
async function deleteImage(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    const imageId = Number.parseInt(String(req.params.imageId).trim(), 10);
    
    if (!Number.isFinite(productId) || !Number.isFinite(imageId)) {
      return res.status(400).end();
    }

    const userId = req.user.id;

    // Find image and verify ownership
    const image = await Image.findOne({
      where: {
        id: imageId,
        product_id: productId,
        owner_user_id: userId
      }
    });

    if (!image) {
      return res.status(404).end();
    }

    // Verify user owns the product (double check)
    const product = await Product.findByPk(productId);
    if (!product || product.owner_user_id !== userId) {
      return res.status(403).end();
    }

    // Delete from S3
    await s3Service.deleteFile(image.s3_bucket, image.s3_key);

    // Delete from database (hard delete)
    await image.destroy();

    return res.status(204).end();

  } catch (error) {
    console.error('Delete image error:', error);
    return next(error);
  }
}

module.exports = {
  uploadImage,
  getProductImages,
  getImageById,
  deleteImage
};