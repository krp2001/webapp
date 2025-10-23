const Image = require('../models/image');
const Product = require('../models/product');
const s3Service = require('../services/s3Service');

// Upload image to product 
async function uploadImage(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    if (!Number.isFinite(productId)) return res.status(400).end();

    const userId = req.user.id;

    if (!req.file) {
      return res.status(400).end();
    }

    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedMimeTypes.includes(req.file.mimetype)) {
      return res.status(400).end();
    }

    const product = await Product.findByPk(productId);
    if (!product) return res.status(404).end();
    if (Number(product.owner_user_id) !== Number(userId)) return res.status(403).end();

    // For local testing: mock S3, for production: use real S3
    let uploadResult;
    
    if (process.env.NODE_ENV === 'production') {
      // Production: Upload to real S3
      uploadResult = await s3Service.uploadFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        userId,
        productId  
      );
    } else {
      // Development: Mock S3
      console.log('  Development mode: Mocking S3 upload');
      uploadResult = {
        s3_bucket: 'local-test-bucket',
        s3_key: `${userId}/${Date.now()}_${req.file.originalname}`,
        content_type: req.file.mimetype,
        size_bytes: req.file.size
      };
    }

    const image = await Image.create({
      product_id: productId,
      owner_user_id: userId,
      file_name: req.file.originalname,
      s3_bucket: uploadResult.s3_bucket,
      s3_key: uploadResult.s3_key,
      content_type: uploadResult.content_type,
      size_bytes: uploadResult.size_bytes
    });

    return res.status(201).json(image.toJSON());

  } catch (error) {
    console.error('Upload image error:', error);
    return next(error);
  }
}
// Get all images for a product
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

// Get specific image details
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

// Delete image
async function deleteImage(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    const imageId = Number.parseInt(String(req.params.imageId).trim(), 10);
    
    if (!Number.isFinite(productId) || !Number.isFinite(imageId)) {
      return res.status(400).end();
    }

    const userId = req.user.id;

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

    const product = await Product.findByPk(productId);
    if (!product || product.owner_user_id !== userId) {
      return res.status(403).end();
    }

    // Delete from S3 (only in production)
    if (process.env.NODE_ENV === 'production') {
      await s3Service.deleteFile(image.s3_bucket, image.s3_key);
    } else {
      console.log('Development mode: Skipping S3 delete');
    }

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