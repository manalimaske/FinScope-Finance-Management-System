import crypto from 'node:crypto';
import { AppError } from '../utils/AppError.js';

export const CSRF_COOKIE = 'fs_csrf';
export const CSRF_HEADER = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function isWellFormedCsrfToken(token) {
  return typeof token === 'string' && TOKEN_PATTERN.test(token);
}

function tokensMatch(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

/**
 * Double-submit CSRF check: state-changing requests must send the token from the
 * httpOnly CSRF cookie in the X-CSRF-Token header. The client gets the token from
 * GET /api/csrf-token, so it never needs to read the cookie itself.
 */
export function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get(CSRF_HEADER);
  if (
    !isWellFormedCsrfToken(cookieToken) ||
    !isWellFormedCsrfToken(headerToken) ||
    !tokensMatch(cookieToken, headerToken)
  ) {
    return next(new AppError(403, 'CSRF_INVALID', 'Missing or invalid CSRF token'));
  }
  return next();
}
