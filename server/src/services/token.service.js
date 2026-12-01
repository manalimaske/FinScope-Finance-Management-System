import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ACCESS_TOKEN_TTL_SECONDS, JWT_AUDIENCE, JWT_ISSUER } from '../config/auth.js';

export const OPAQUE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** 256-bit random token, URL-safe. Used for refresh, email verification and reset tokens. */
export function generateOpaqueToken() {
  return crypto.randomBytes(32).toString('base64url');
}

/** Tokens have 256 bits of entropy, so a fast hash is enough (no bcrypt needed). */
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken({ userId, role, sessionId }, secret) {
  return jwt.sign({ role, sid: String(sessionId) }, secret, {
    subject: String(userId),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    algorithm: 'HS256',
  });
}

/** Returns { userId, role, sessionId } or null when the token is invalid or expired. */
export function verifyAccessToken(token, secret) {
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
      return null;
    }
    return { userId: payload.sub, role: payload.role, sessionId: payload.sid };
  } catch {
    return null;
  }
}
