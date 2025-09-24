const { z } = require('zod');

const createProductSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  quantity: z.number().int().min(0),
  price: z.number().nonnegative().optional()
});

const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  quantity: z.number().int().min(0).optional(),
  price: z.number().nonnegative().optional()
}).refine(obj => Object.keys(obj).length > 0, { message: 'No updatable fields provided' });

module.exports = { createProductSchema, updateProductSchema };
