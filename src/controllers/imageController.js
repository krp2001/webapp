const Image = require('../models/image');
const Product = require('../models/product');
const s3Service = require('../services/s3Service');
const logger = require('../config/logger');
const { trackDBQuery, trackS3Operation } = require('../config/metrics');

async function uploadImage(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    
    if (!Number.isFinite(productId)) {
      logger.warn('Invalid product ID format', { productId: req.params.productId });
      return res.status(400).end();
    }

    const userId = req.user.id;

    logger.info('Upload image request', {
      productId: productId,
      userId: userId,
      fileName: req.file?.originalname,
      fileSize: req.file?.size,
      mimeType: req.file?.mimetype
    });

    if (!req.file) {
      logger.warn('No file provided for upload', {
        productId: productId,
        userId: userId
      });
      return res.status(400).end();
    }

    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedMimeTypes.includes(req.file.mimetype)) {
      logger.warn('Invalid file type', {
        productId: productId,
        mimeType: req.file.mimetype
      });
      return res.status(400).end();
    }

    // Check product exists and user owns it
    const dbStart1 = Date.now();
    const product = await Product.findByPk(productId);
    trackDBQuery('product_findByPk', Date.now() - dbStart1);
    
    if (!product) {
      logger.warn('Product not found for image upload', { productId });
      return res.status(404).end();
    }
    
    if (Number(product.owner_user_id) !== Number(userId)) {
      const err = new Error('Unauthorized image upload attempt');
      logger.warn('Unauthorized image upload attempt', {
        productId: productId,
        userId: userId,
        ownerId: product.owner_user_id,
        stack: err.stack
      });
      return res.status(403).end();
    }

    // Upload to S3 or mock
    let uploadResult;
    
    if (process.env.NODE_ENV === 'production') {
      const s3Start = Date.now();
      uploadResult = await s3Service.uploadFile(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        userId,
        productId  
      );
      trackS3Operation('upload', Date.now() - s3Start);
      
      logger.info('File uploaded to S3', {
        productId: productId,
        s3Key: uploadResult.s3_key,
        bucket: uploadResult.s3_bucket
      });
    } else {
      logger.info('Development mode: Mocking S3 upload');
      uploadResult = {
        s3_bucket: 'local-test-bucket',
        s3_key: `${userId}/${Date.now()}_${req.file.originalname}`,
        content_type: req.file.mimetype,
        size_bytes: req.file.size
      };
    }

    // Save to database
    const dbStart2 = Date.now();
    const image = await Image.create({
      product_id: productId,
      owner_user_id: userId,
      file_name: req.file.originalname,
      s3_bucket: uploadResult.s3_bucket,
      s3_key: uploadResult.s3_key,
      content_type: uploadResult.content_type,
      size_bytes: uploadResult.size_bytes
    });
    trackDBQuery('image_create', Date.now() - dbStart2);

    logger.info('Image record created', {
      imageId: image.id,
      productId: productId
    });

    return res.status(201).json(image.toJSON());

  } catch (error) {
    logger.error('Image upload failed', {
      error: error.message,
      stack: error.stack,
      productId: req.params.productId,
      userId: req.user?.id
    });
    return next(error);
  }
}

async function getProductImages(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    
    if (!Number.isFinite(productId)) {
      logger.warn('Invalid product ID format', { productId: req.params.productId });
      return res.status(400).end();
    }

    logger.info('Get product images request', { productId: productId });

    // Verify product exists
    const dbStart1 = Date.now();
    const product = await Product.findByPk(productId);
    trackDBQuery('product_findByPk', Date.now() - dbStart1);
    
    if (!product) {
      logger.warn('Product not found', { productId: productId });
      return res.status(404).end();
    }

    // Get all images
    const dbStart2 = Date.now();
    const images = await Image.findAll({
      where: { product_id: productId }
    });
    trackDBQuery('image_findAll', Date.now() - dbStart2);

    logger.info('Product images retrieved', {
      productId: productId,
      count: images.length
    });

    return res.status(200).json(images.map(img => img.toJSON()));

  } catch (error) {
    logger.error('Get product images failed', {
      error: error.message,
      stack: error.stack,
      productId: req.params.productId
    });
    return next(error);
  }
}

async function getImageById(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    const imageId = Number.parseInt(String(req.params.imageId).trim(), 10);
    
    if (!Number.isFinite(productId) || !Number.isFinite(imageId)) {
      logger.warn('Invalid ID format', {
        productId: req.params.productId,
        imageId: req.params.imageId
      });
      return res.status(400).end();
    }

    logger.info('Get image by ID request', {
      productId: productId,
      imageId: imageId
    });

    const dbStart = Date.now();
    const image = await Image.findOne({
      where: {
        id: imageId,
        product_id: productId
      }
    });
    trackDBQuery('image_findOne', Date.now() - dbStart);

    if (!image) {
      logger.warn('Image not found', {
        productId: productId,
        imageId: imageId
      });
      return res.status(404).end();
    }

    logger.info('Image retrieved successfully', {
      imageId: imageId,
      productId: productId
    });

    return res.status(200).json(image.toJSON());

  } catch (error) {
    logger.error('Get image by ID failed', {
      error: error.message,
      stack: error.stack,
      productId: req.params.productId,
      imageId: req.params.imageId
    });
    return next(error);
  }
}

async function deleteImage(req, res, next) {
  try {
    const productId = Number.parseInt(String(req.params.productId).trim(), 10);
    const imageId = Number.parseInt(String(req.params.imageId).trim(), 10);
    
    if (!Number.isFinite(productId) || !Number.isFinite(imageId)) {
      logger.warn('Invalid ID format', {
        productId: req.params.productId,
        imageId: req.params.imageId
      });
      return res.status(400).end();
    }

    const userId = req.user.id;

    logger.info('Delete image request', {
      productId: productId,
      imageId: imageId,
      userId: userId
    });

    // Find image
    const dbStart1 = Date.now();
    const image = await Image.findOne({
      where: {
        id: imageId,
        product_id: productId,
      }
    });
    trackDBQuery('image_findOne', Date.now() - dbStart1);

    if (!image) {
      logger.warn('Image not found for deletion', {
        productId: productId,
        imageId: imageId
      });
      return res.status(404).end();
    }

    if (Number(image.owner_user_id) !== Number(userId)) {
      const err = new Error('Unauthorized image upload attempt');
      logger.warn('Forbidden: User does not own this image', {
        productId: productId,
        imageId: imageId,
        userId: userId,
        ownerId: image.owner_user_id,
        stack: err.stack
      });
      return res.status(403).end();
    }


    // Verify ownership
    const dbStart2 = Date.now();
    const product = await Product.findByPk(productId);
    trackDBQuery('product_findByPk', Date.now() - dbStart2);
    
    if (!product || product.owner_user_id !== userId) {
      const err = new Error('Unauthorized image upload attempt');
      logger.warn('Unauthorized image deletion attempt', {
        productId: productId,
        imageId: imageId,
        userId: userId,
        ownerId: product?.owner_user_id,
        stack: err.stack
      });
      return res.status(403).end();
    }

    // Delete from S3
    if (process.env.NODE_ENV === 'production') {
      const s3Start = Date.now();
      await s3Service.deleteFile(image.s3_bucket, image.s3_key);
      trackS3Operation('delete', Date.now() - s3Start);
      
      logger.info('File deleted from S3', {
        imageId: imageId,
        s3Key: image.s3_key
      });
    } else {
      logger.info('Development mode: Skipping S3 delete');
    }

    // Delete from database
    const dbStart3 = Date.now();
    await image.destroy();
    trackDBQuery('image_delete', Date.now() - dbStart3);

    logger.info('Image deleted successfully', {
      imageId: imageId,
      productId: productId
    });

    return res.status(204).end();

  } catch (error) {
    logger.error('Image deletion failed', {
      error: error.message,
      stack: error.stack,
      productId: req.params.productId,
      imageId: req.params.imageId,
      userId: req.user?.id
    });
    return next(error);
  }
}

module.exports = {
  uploadImage,
  getProductImages,
  getImageById,
  deleteImage
};