const express = require('express');
const multer = require('multer');
const basicAuth = require('../middleware/basicAuth');
const {
  uploadImage,
  getProductImages,
  getImageById,
  deleteImage
} = require('../controllers/imageController');

const router = express.Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only image files
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'image/webp'
    ];
    
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, JPG, PNG, GIF, and WebP are allowed.'));
    }
  }
});

// POST /v1/product/{productId}/image - Upload image (authenticated)
router.post(
  '/v1/product/:productId/image',
  basicAuth,
  upload.single('image'),
  uploadImage
);

// GET /v1/product/{productId}/image - Get all images for a product
router.get(
  '/v1/product/:productId/image',
  getProductImages
);

// GET /v1/product/{productId}/image/{imageId} - Get specific image details
router.get(
  '/v1/product/:productId/image/:imageId',
  getImageById
);

// DELETE /v1/product/{productId}/image/{imageId} - Delete image (authenticated)
router.delete(
  '/v1/product/:productId/image/:imageId',
  basicAuth,
  deleteImage
);

module.exports = router;