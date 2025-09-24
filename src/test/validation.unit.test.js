const { createUserSchema, updateUserSchema } = require('../services/validation'); // was ../src/services/...

describe('validation schemas', () => {
  test('createUser accepts valid', () => {
    const r = createUserSchema.safeParse({
      username: 'USER@Example.com',
      password: 'Somepassw0rd!',
      first_name: 'Jane',
      last_name: 'Doe'
    });
    expect(r.success).toBe(true);
    expect(r.data.username).toBe('user@example.com');
  });

  test('createUser rejects invalid email', () => {
    const r = createUserSchema.safeParse({
      username: 'bad',
      password: 'Somepassw0rd!',
      first_name: 'Jane',
      last_name: 'Doe'
    });
    expect(r.success).toBe(false);
  });

  test('updateUser requires at least one field', () => {
    const r = updateUserSchema.safeParse({});
    expect(r.success).toBe(false);
  });

  test('updateUser enforces password length', () => {
    const r = updateUserSchema.safeParse({ password: 'short' });
    expect(r.success).toBe(false);
  });
});
