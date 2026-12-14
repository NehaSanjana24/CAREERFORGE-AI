import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_FALLBACK_SECRET;
}

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  displayName?: string;
  provider: 'firebase' | 'email';
}

export interface AuthRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function signSessionToken(payload: { uid: string; email: string; displayName?: string }): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  return `cf.${body}.${signature}`;
}

export function verifySessionToken(token: string): AuthenticatedPrincipal | null {
  if (!token.startsWith('cf.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, signature] = parts;
  if (!body || !signature) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      uid: string;
      email: string;
      displayName?: string;
      exp: number;
    };
    if (!parsed.uid || !parsed.email || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName,
      provider: 'email',
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  // 1. Check local scrypt/HMAC session token (for email+password auth)
  if (token.startsWith('cf.')) {
    const principal = verifySessionToken(token);
    if (!principal) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired session token' });
      return;
    }
    req.principal = principal;
    next();
    return;
  }

  // 2. Verify Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.principal = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
      provider: 'firebase',
    };
    next();
  } catch (error) {
    console.error('Error verifying authentication token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid authentication token' });
  }
};
