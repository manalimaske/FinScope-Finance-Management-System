import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { sendError } from '../utils/response.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const normalisedEmail = (req) =>
  typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';

const ipAndEmail = (req) => `${ipKeyGenerator(req.ip)}|${normalisedEmail(req)}`;
const ipOnly = (req) => ipKeyGenerator(req.ip);
const signedInUser = (req) => String(req.auth.userId);

function limiter({ windowMs, limit, keyGenerator, skipSuccessfulRequests = false, message }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, 'RATE_LIMITED', message),
  });
}

/** A fresh set per app instance (in-memory counters). */
export function createAuthRateLimits() {
  return {
    // Counts failed attempts only, so a user signing in and out normally is never blocked.
    login: limiter({
      windowMs: 15 * MINUTE,
      limit: 5,
      keyGenerator: ipAndEmail,
      skipSuccessfulRequests: true,
      message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
    }),
    forgotPassword: limiter({
      windowMs: HOUR,
      limit: 3,
      keyGenerator: ipAndEmail,
      message: 'Too many reset requests. Please try again in an hour.',
    }),
    resendVerification: limiter({
      windowMs: HOUR,
      limit: 3,
      keyGenerator: ipAndEmail,
      message: 'Too many requests. Please try again in an hour.',
    }),
    register: limiter({
      windowMs: HOUR,
      limit: 10,
      keyGenerator: ipOnly,
      message: 'Too many sign-ups from this network. Please try again later.',
    }),
    // Password checks on signed-in actions (change password, deactivate, delete).
    passwordConfirm: limiter({
      windowMs: 15 * MINUTE,
      limit: 10,
      keyGenerator: signedInUser,
      skipSuccessfulRequests: true,
      message: 'Too many incorrect password attempts. Please wait 15 minutes.',
    }),
  };
}
