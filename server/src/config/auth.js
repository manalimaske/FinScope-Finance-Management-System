// Fixed security timings (not environment-dependent, so they cannot be misconfigured).
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_IDLE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_ABSOLUTE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// Two tabs can refresh with the same token at once; within this window the second one
// gets an access token instead of being treated as token theft.
export const REFRESH_REUSE_GRACE_MS = 10 * 1000;

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export const JWT_ISSUER = 'finscope';
export const JWT_AUDIENCE = 'finscope-api';

export const ACCESS_COOKIE = 'fs_at';
export const REFRESH_COOKIE = 'fs_rt';
export const ACCESS_COOKIE_PATH = '/api';
export const REFRESH_COOKIE_PATH = '/api/auth';

export const ACTIVITY_LOG_RETENTION_SECONDS = 365 * 24 * 60 * 60;
