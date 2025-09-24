const { z } = require('zod');

const createProductSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  sku: z.string().min(1),
  manufacturer: z.string().min(1),
  quantity: z.number().int().min(0)
});

const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  sku: z.string().min(1).optional(),
  manufacturer: z.string().min(1).optional(),
  quantity: z.number().int().min(0).optional()
}).refine(obj => Object.keys(obj).length > 0, { message: 'No updatable fields provided' });

module.exports = { createProductSchema, updateProductSchema };