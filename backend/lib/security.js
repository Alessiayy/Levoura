import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCallback);

export const sha256 = value => createHash('sha256').update(value).digest('hex');
export const opaqueToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${Buffer.from(derived).toString('hex')}`;
}
export async function verifyPassword(password, encoded) {
  const [algorithm, salt, digest] = String(encoded).split('$');
  if (algorithm !== 'scrypt' || !salt || !digest) return false;
  const derived = Buffer.from(await scrypt(password, salt, 64));
  const expected = Buffer.from(digest, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}
export function safeEqual(left, right) {
  const a = Buffer.from(String(left)); const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}
export function hmac(secret, value) { return createHmac('sha256', secret).update(value).digest('hex'); }
export function parseCookies(header = '') { return Object.fromEntries(header.split(';').map(v => v.trim().split('=').map(decodeURIComponent)).filter(v => v.length === 2)); }
export function slugify(value) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80); }
