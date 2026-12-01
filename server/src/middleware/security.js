import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

export const securityHeaders = () => helmet();

/**
 * CORS restricted to the configured allowlist. Requests without an Origin header
 * (same-origin navigation, health checks, server-to-server) are allowed through;
 * cookies are still SameSite-protected and state changes still need a CSRF token.
 */
export function corsPolicy(allowedOrigins) {
  const allowed = new Set(allowedOrigins);
  return cors({
    origin(origin, callback) {
      if (!origin || allowed.has(origin)) {
        callback(null, true);
      } else {
        callback(new AppError(403, 'CORS_FORBIDDEN', 'Origin not allowed'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key'],
    maxAge: 600,
  });
}

export function apiRateLimit({ windowMs, max }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Please try again later.'),
  });
}
