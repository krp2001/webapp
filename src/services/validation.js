const { z } = require('zod');

const createUserSchema = z.object({
  username: z.string().email().max(320).transform(v => v.trim().toLowerCase()),
  
  // password validation (uppercase, lowercase, number, special char)
  password: z.string()
    .min(8)
    .max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
           'Password must contain uppercase, lowercase, number, and special character'),
  
  // Names validation (letters, spaces, hyphens, apostrophes only)
  first_name: z.string()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z\s\-']+$/, 'First name can only contain letters, spaces, hyphens, and apostrophes'),
    
  last_name: z.string()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z\s\-']+$/, 'Last name can only contain letters, spaces, hyphens, and apostrophes')
});

const updateUserSchemaPUT = z.object({
  first_name: z.string().min(1).max(100).regex(/^[A-Za-z\s\-']+$/),
  last_name: z.string().min(1).max(100).regex(/^[A-Za-z\s\-']+$/),
  password: z.string().min(8).max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
});

const updateUserSchemaPATCH = z.object({
  first_name: z.string().min(1).max(100).regex(/^[A-Za-z\s\-']+$/).optional(),
  last_name: z.string().min(1).max(100).regex(/^[A-Za-z\s\-']+$/).optional(),
  password: z.string().min(8).max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .optional()
}).refine(obj => Object.keys(obj).length > 0, { 
  message: 'At least one field required for update' 
});

module.exports = { createUserSchema, updateUserSchemaPUT, updateUserSchemaPATCH };