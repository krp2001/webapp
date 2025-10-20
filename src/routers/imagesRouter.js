const express = require('express');
const multer = require('multer');
const { PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

const basicAuth = require('../middleware/basicAuth'); // your existing middleware
const { s3, UPLOADS_BUCKET } = require('../config/s3');
const Product = require('../models/product');         // your existing Product model
const Image = require('../models/image');

const r = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB
const allowed = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const keyFor = ({ uid, pid, name }) => `users/${uid}/products/${pid}/${Date.now()}_${name}`;

// public
r.get('/v1/product/:product_id/image', async (req, res, next) => {
  try {
    const product_id = Number(req.params.product_id);
    if (!Number.isFinite(product_id)) return res.status(400).end();

    const product = await Product.findByPk(product_id);
    if (!product) return res.status(404).end();

    const rows = await Image.findAll({ where: { product_id } });
    return res.status(200).json(rows.map(x => x.toJSON()));
  } catch (e) { next(e); }
});

r.get('/v1/product/:product_id/image/:image_id', async (req, res, next) => {
  try {
    const product_id = Number(req.params.product_id);
    const image_id = Number(req.params.image_id);
    if (!Number.isFinite(product_id) || !Number.isFinite(image_id)) return res.status(400).end();

    const img = await Image.findByPk(image_id);
    if (!img || Number(img.product_id) !== product_id) return res.status(404).end();

    return res.status(200).json(img.toJSON());
  } catch (e) { next(e); }
});

// authenticated (owner only)
r.post('/v1/product/:product_id/image', basicAuth, upload.single('file'), async (req, res, next) => {
  try {
    const uid = req.user.id;
    const product_id = Number(req.params.product_id);
    if (!Number.isFinite(product_id) || !req.file) return res.status(400).end();

    const product = await Product.findByPk(product_id);
    if (!product) return res.status(404).end();
    if (Number(product.owner_user_id) !== Number(uid)) return res.status(403).end();

    const { buffer, originalname, mimetype, size } = req.file;
    if (!allowed.has((mimetype || '').toLowerCase())) return res.status(415).end();

    const s3_key = keyFor({ uid, pid: product_id, name: originalname });

    await s3.send(new PutObjectCommand({
      Bucket: UPLOADS_BUCKET,
      Key: s3_key,
      Body: buffer,
      ContentType: mimetype,
      Metadata: { uploader: String(uid), product_id: String(product_id), original_name: originalname }
    }));

    const rec = await Image.create({
      product_id, owner_user_id: uid, file_name: originalname,
      s3_bucket: UPLOADS_BUCKET, s3_key, content_type: mimetype, size_bytes: size
    });

    return res.status(201).json(rec.toJSON());
  } catch (e) { next(e); }
});

r.delete('/v1/product/:product_id/image/:image_id', basicAuth, async (req, res, next) => {
  try {
    const uid = req.user.id;
    const product_id = Number(req.params.product_id);
    const image_id = Number(req.params.image_id);
    if (!Number.isFinite(product_id) || !Number.isFinite(image_id)) return res.status(400).end();

    const img = await Image.findByPk(image_id);
    if (!img) return res.status(404).end();
    if (Number(img.product_id) !== product_id) return res.status(404).end();
    if (Number(img.owner_user_id) !== Number(uid)) return res.status(403).end();

    await s3.send(new DeleteObjectCommand({ Bucket: img.s3_bucket, Key: img.s3_key }));
    await img.destroy();
    return res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = r;
