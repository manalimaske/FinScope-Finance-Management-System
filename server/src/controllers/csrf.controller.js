import { CSRF_COOKIE, generateCsrfToken, isWellFormedCsrfToken } from '../middleware/csrf.js';
import { sendSuccess } from '../utils/response.js';

/** Sets the CSRF cookie and returns the token so the client can send it as a header. */
export function setCsrfCookie(res, cookies, token = generateCsrfToken()) {
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: true,
    secure: cookies.secure,
    sameSite: cookies.sameSite,
    path: '/',
  });
  return token;
}

/**
 * Returns the caller's CSRF token, creating one if needed. An existing token is reused
 * so that several open tabs keep working with the same cookie.
 */
export function createCsrfTokenHandler({ cookies }) {
  return (req, res) => {
    const existing = req.cookies?.[CSRF_COOKIE];
    const token = setCsrfCookie(
      res,
      cookies,
      isWellFormedCsrfToken(existing) ? existing : undefined,
    );
    res.set('Cache-Control', 'no-store');
    return sendSuccess(res, { csrfToken: token });
  };
}
