import { ACCESS_COOKIE } from '../config/auth.js';
import { verifyAccessToken } from '../services/token.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from './asyncHandler.js';

const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');

/**
 * Requires a valid access token AND a live session for an active user, checked in the
 * database on every request, so sign-out-everywhere and deactivation apply immediately.
 * Sets req.auth = { userId, role, sessionId }. The role comes from the database.
 */
export function createRequireAuth({ jwtSecret, sessions }) {
  return asyncHandler(async (req, _res, next) => {
    const claims = verifyAccessToken(req.cookies?.[ACCESS_COOKIE], jwtSecret);
    if (!claims) throw unauthenticated();
    const auth = await sessions.getAuthContext(claims);
    if (!auth) throw unauthenticated();
    req.auth = {
      userId: auth.user._id,
      role: auth.user.role,
      sessionId: auth.sessionId,
    };
    next();
  });
}

/**
 * Optional authentication: if an access cookie is present and valid, attaches req.auth.
 * Never throws 401; unauthenticated requests proceed with req.auth undefined.
 */
export function createOptionalAuth({ jwtSecret, sessions }) {
  return asyncHandler(async (req, _res, next) => {
    const cookie = req.cookies?.[ACCESS_COOKIE];
    if (!cookie) return next();
    const claims = verifyAccessToken(cookie, jwtSecret);
    if (!claims) return next();
    const auth = await sessions.getAuthContext(claims);
    if (auth) {
      req.auth = {
        userId: auth.user._id,
        role: auth.user.role,
        sessionId: auth.sessionId,
      };
    }
    next();
  });
}

/** Use after requireAuth. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have access to this resource.'));
    }
    return next();
  };
}
