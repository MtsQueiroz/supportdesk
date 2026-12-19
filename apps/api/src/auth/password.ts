import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const dummySalt = '30f6349aad079c6a9f53d6ebf4913eb3';
const dummyKey = Buffer.alloc(64);

function deriveKey(password: string, salt: string): Promise<Buffer> {
  const parameters = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, parameters, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(password, salt);
  return salt + ':' + key.toString('hex');
}

export async function verifyPassword(password: string, storedHash?: string): Promise<boolean> {
  const parts = storedHash?.match(/^([0-9a-f]{32}):([0-9a-f]{128})$/i);
  const expected = parts ? Buffer.from(parts[2], 'hex') : dummyKey;
  const actual = await deriveKey(password, parts?.[1] ?? dummySalt);
  return timingSafeEqual(expected, actual) && !!parts;
}
