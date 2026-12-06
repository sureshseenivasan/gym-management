import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Use configured JWT_SECRET or generate a cryptographically strong ephemeral runtime secret
const RUNTIME_JWT_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface AdminJwtPayload {
  sub: string;
  username: string;
  email: string;
  role: 'admin';
}

export function signAdminToken(payload: AdminJwtPayload): string {
  return jwt.sign(payload, RUNTIME_JWT_SECRET, {
    expiresIn: '12h',
    issuer: 'ironpulse-gym-admin',
  });
}

export function verifyAdminToken(token: string): AdminJwtPayload {
  const decoded = jwt.verify(token, RUNTIME_JWT_SECRET, {
    issuer: 'ironpulse-gym-admin',
  });
  if (typeof decoded === 'string' || decoded.role !== 'admin') {
    throw new Error('Invalid administrator token');
  }
  return decoded as AdminJwtPayload;
}

export async function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, 12);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

/**
 * Rejects plain-object NoSQL operator injection (keys starting with $ or containing .)
 */
export function sanitizeString(value: unknown, maxLen = 250): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function isPlainSafeString(value: unknown): value is string {
  return typeof value === 'string' && !value.includes('$');
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
