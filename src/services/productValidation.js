const { z } = require('zod');

const createProductSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  sku: z.string().min(1),
  manufacturer: z.string().min(1),
  quantity: z.number().int().min(0)
});

const updateProductSchemaPUT = z.object({
  name: z.string().min(1),          
  description: z.string().min(1),      
  sku: z.string().min(1),           
  manufacturer: z.string().min(1),   
  quantity: z.number().int().min(0)  
});

const updateProductSchemaPATCH = z.object({
  name: z.string().min(1).optional(),           
  description: z.string().optional(),           
  sku: z.string().min(1).optional(),           
  manufacturer: z.string().min(1).optional(),  
  quantity: z.number().int().min(0).optional() 
}).refine(obj => Object.keys(obj).length > 0, { 
  message: 'At least one field required for update' 
});

module.exports = { createProductSchema, updateProductSchemaPUT, updateProductSchemaPATCH  };