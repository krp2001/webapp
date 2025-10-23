const { S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const path = require('path');
const cfg = require('../config/env');

class S3Service {
  constructor() {
    // AWS SDK automatically uses IAM role credentials from EC2 instance
    this.s3Client = new S3Client({
      region: cfg.aws.region
    });
    this.bucketName = cfg.aws.s3BucketName;
  }

  generateUniqueFilename(fileName) {
    const fileExtension = path.extname(fileName);
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 15);
    return `${timestamp}_${randomStr}${fileExtension}`;
  }

  async uploadFile(fileBuffer, fileName, contentType, userId, productId) {
    try {
      const uniqueFileName = this.generateUniqueFilename(fileName);
      const s3Key = `${userId}/${productId}/${uniqueFileName}`;

      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
        Metadata: {
          'original-filename': fileName,
          'user-id': String(userId),
          'product-id': String(productId),
          'upload-timestamp': new Date().toISOString()
        }
      });

      const response = await this.s3Client.send(command);

      return {
        s3_bucket: this.bucketName,
        s3_key: s3Key,
        etag: response.ETag,
        size_bytes: fileBuffer.length,
        content_type: contentType
      };
    } catch (error) {
      console.error('S3 upload error:', error);
      throw new Error('Failed to upload file to S3');
    }
  }

  async deleteFile(s3Bucket, s3Key) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: s3Bucket,
        Key: s3Key
      });

      await this.s3Client.send(command);
      return true;
    } catch (error) {
      console.error('S3 delete error:', error);
      throw new Error('Failed to delete file from S3');
    }
  }

  async fileExists(s3Bucket, s3Key) {
    try {
      const command = new HeadObjectCommand({
        Bucket: s3Bucket,
        Key: s3Key
      });

      await this.s3Client.send(command);
      return true;
    } catch (error) {
      if (error.name === 'NotFound') {
        return false;
      }
      throw error;
    }
  }
}

module.exports = new S3Service();