import { hashPassword, verifyPassword } from '../../src/auth/password';

describe('password hashing', () => {
  it('creates a different hash for every credential and verifies the original password', async () => {
    const password = 'a very good test password';
    const first = await hashPassword(password);
    const second = await hashPassword(password);
    expect(first).not.toEqual(second);
    await expect(verifyPassword(password, first)).resolves.toBe(true);
    await expect(verifyPassword('wrong password', second)).resolves.toBe(false);
    await expect(verifyPassword(password)).resolves.toBe(false);
    await expect(verifyPassword(password, 'invalid-hash')).resolves.toBe(false);
  });
});
