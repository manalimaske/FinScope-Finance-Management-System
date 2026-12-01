import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_PATH,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
} from '../config/auth.js';

const baseOptions = (cookies) => ({
  httpOnly: true,
  secure: cookies.secure,
  sameSite: cookies.sameSite,
});

export function setAccessCookie(res, cookies, accessToken) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseOptions(cookies),
    path: ACCESS_COOKIE_PATH,
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
}

export function setAuthCookies(res, cookies, { accessToken, refreshToken, refreshExpiresAt }) {
  setAccessCookie(res, cookies, accessToken);
  // The refresh token is only ever sent to /api/auth, never to the rest of the API.
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseOptions(cookies),
    path: REFRESH_COOKIE_PATH,
    expires: refreshExpiresAt,
  });
}

export function clearAuthCookies(res, cookies) {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions(cookies), path: ACCESS_COOKIE_PATH });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions(cookies), path: REFRESH_COOKIE_PATH });
}
