const { createUserSchema } = require('../../services/validation');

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

  test('createUser rejects missing first_name', () => {
    const r = createUserSchema.safeParse({
      username: 'test@example.com',
      password: 'Somepassw0rd!',
      last_name: 'Doe'
    });
    expect(r.success).toBe(false);
  });

  test('createUser rejects short password', () => {
    const r = createUserSchema.safeParse({
      username: 'test@example.com',
      password: 'short',
      first_name: 'Jane',
      last_name: 'Doe'
    });
    expect(r.success).toBe(false);
  });
});