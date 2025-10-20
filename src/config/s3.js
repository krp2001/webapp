const { S3Client } = require('@aws-sdk/client-s3');

if (!process.env.AWS_REGION || !process.env.S3_BUCKET) {
  throw new Error('AWS_REGION and S3_BUCKET must be set by EC2 user-data (.env).');
}

module.exports = {
  s3: new S3Client({ region: process.env.AWS_REGION }), // creds from EC2 IAM role
  UPLOADS_BUCKET: process.env.S3_BUCKET,
};
