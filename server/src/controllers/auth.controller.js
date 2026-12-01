import { REFRESH_COOKIE } from '../config/auth.js';
import { AppError } from '../utils/AppError.js';
import { clearAuthCookies, setAccessCookie, setAuthCookies } from '../utils/authCookies.js';
import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';
import { setCsrfCookie } from './csrf.controller.js';

const CHECK_EMAIL_MESSAGE =
  'If the details are valid, we have sent an email with the next step. Please check your inbox.';

export function createAuthController({ authService, accountService, cookies }) {
  /** Clears the auth cookies and issues a new CSRF token (on every sign-in/out). */
  const endSession = (res) => {
    clearAuthCookies(res, cookies);
    return setCsrfCookie(res, cookies);
  };

  return {
    async register(req, res) {
      const result = await authService.register(req.body, requestContext(req));
      sendSuccess(
        res,
        {
          message: result?.verified ? 'Account created successfully.' : CHECK_EMAIL_MESSAGE,
          ...(result?.verified ? { verified: true } : {}),
        },
        201,
      );
    },

    async verifyEmail(req, res) {
      await authService.verifyEmail(req.body, requestContext(req));
      sendSuccess(res, { verified: true });
    },

    async resendVerification(req, res) {
      await authService.resendVerification(req.body);
      sendSuccess(res, { message: CHECK_EMAIL_MESSAGE });
    },

    async login(req, res) {
      const { user, tokens } = await authService.login(req.body, requestContext(req));
      setAuthCookies(res, cookies, tokens);
      const csrfToken = setCsrfCookie(res, cookies);
      sendSuccess(res, { user, csrfToken });
    },

    async refresh(req, res) {
      const result = await authService.refresh(req.cookies?.[REFRESH_COOKIE], requestContext(req));
      if (result.outcome === 'rotated') {
        setAuthCookies(res, cookies, result);
        return sendSuccess(res, { refreshed: true });
      }
      if (result.outcome === 'grace') {
        setAccessCookie(res, cookies, result.accessToken);
        return sendSuccess(res, { refreshed: true });
      }
      clearAuthCookies(res, cookies);
      if (result.outcome === 'reused') {
        throw new AppError(
          401,
          'SESSION_REVOKED',
          'For your security, you have been signed out on all devices. Please sign in again.',
        );
      }
      throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
    },

    async logout(req, res) {
      await authService.logout(req.cookies?.[REFRESH_COOKIE], requestContext(req));
      const csrfToken = endSession(res);
      sendSuccess(res, { csrfToken });
    },

    async logoutAll(req, res) {
      await authService.logoutAll(req.auth.userId, requestContext(req));
      const csrfToken = endSession(res);
      sendSuccess(res, { csrfToken });
    },

    async forgotPassword(req, res) {
      await authService.forgotPassword(req.body);
      sendSuccess(res, { message: CHECK_EMAIL_MESSAGE });
    },

    async resetPassword(req, res) {
      await authService.resetPassword(req.body, requestContext(req));
      sendSuccess(res, { reset: true });
    },

    async changePassword(req, res) {
      await authService.changePassword(
        { userId: req.auth.userId, sessionId: req.auth.sessionId, ...req.body },
        requestContext(req),
      );
      sendSuccess(res, { changed: true });
    },

    async me(req, res) {
      sendSuccess(res, { user: await accountService.getProfile(req.auth.userId) });
    },

    async deactivate(req, res) {
      await accountService.deactivate(
        { userId: req.auth.userId, password: req.body.password },
        requestContext(req),
      );
      const csrfToken = endSession(res);
      sendSuccess(res, { deactivated: true, csrfToken });
    },

    async deleteAccount(req, res) {
      await accountService.deleteAccount({ userId: req.auth.userId, password: req.body.password });
      const csrfToken = endSession(res);
      sendSuccess(res, { deleted: true, csrfToken });
    },
  };
}
