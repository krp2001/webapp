const { z } = require('zod');

const createProductSchema = z.object({
  // Product names can include numbers, spaces, basic punctuation
  name: z.string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9\s\-_.,()&+/]+$/, 'Product name contains invalid characters'),
  
  // Descriptions should allow most characters except harmful ones
  description: z.string()
    .min(1)
    .max(1000)
    .regex(/^[^<>{}]+$/, 'Description cannot contain HTML/script tags'),
  
  // SKUs typically alphanumeric with hyphens/underscores
  sku: z.string()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z0-9\-_]+$/, 'SKU can only contain letters, numbers, hyphens, underscores'),
  
  // Manufacturers can include common business punctuation
  manufacturer: z.string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9\s\-_.,()&+/]+$/, 'Manufacturer name contains invalid characters'),
  
  quantity: z.number().int().min(0)
});

const updateProductSchemaPUT = z.object({
  name: z.string().min(1).max(255).regex(/^[A-Za-z0-9\s\-_.,()&+/]+$/),
  description: z.string().min(1).max(1000).regex(/^[^<>{}]+$/),
  sku: z.string().min(1).max(100).regex(/^[A-Za-z0-9\-_]+$/),
  manufacturer: z.string().min(1).max(255).regex(/^[A-Za-z0-9\s\-_.,()&+/]+$/),
  quantity: z.number().int().min(0)
});

const updateProductSchemaPATCH = z.object({
  name: z.string().min(1).max(255).regex(/^[A-Za-z0-9\s\-_.,()&+/]+$/).optional(),
  description: z.string().min(1).max(1000).regex(/^[^<>{}]+$/).optional(),
  sku: z.string().min(1).max(100).regex(/^[A-Za-z0-9\-_]+$/).optional(),
  manufacturer: z.string().min(1).max(255).regex(/^[A-Za-z0-9\s\-_.,()&+/]+$/).optional(),
  quantity: z.number().int().min(0).optional()
}).refine(obj => Object.keys(obj).length > 0);

module.exports = { createProductSchema, updateProductSchemaPUT, updateProductSchemaPATCH };