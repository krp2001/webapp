const { z } = require('zod');

const createUserSchema = z.object({
  username: z.string().email().max(320).transform(v => v.trim().toLowerCase()),
  password: z.string().min(8).max(128),
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100)
});

const updateUserSchemaPUT = z.object({
  first_name: z.string().min(1),    
  last_name: z.string().min(1),     
  password: z.string().min(8)      
});

const updateUserSchemaPATCH = z.object({
  first_name: z.string().min(1).max(100).optional(),
  last_name: z.string().min(1).max(100).optional(),
  password: z.string().min(8).max(128).optional()
}).refine((obj) => Object.keys(obj).length > 0, { message: 'No updatable fields provided' });

module.exports = { createUserSchema, updateUserSchemaPUT, updateUserSchemaPATCH };
