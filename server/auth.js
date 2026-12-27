import jwt from 'jsonwebtoken';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('Set JWT_SECRET in .env');
export const hash = (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;
export const check = (pw, stored) => timingSafeEqual(Buffer.from(hash(pw, stored.split(':')[0])), Buffer.from(stored));
export const sign = ({ id, name, email }) => jwt.sign({ id, name, email }, secret, { expiresIn: '7d' });
export const verify = t => jwt.verify(t, secret);
export function requireUser(req, res, next) {
  try { req.user = verify(req.headers.authorization?.split(' ')[1] || req.query.token); next(); }
  catch { res.status(401).json({ error: 'Sign in again' }); }
}
