import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createAuthRateLimits } from '../middleware/authRateLimits.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  confirmPasswordSchema,
  deleteAccountSchema,
  emailOnlySchema,
  emptyBodySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenOnlySchema,
} from '../validators/auth.js';

export function createAuthRouter({ authService, accountService, requireAuth, cookies }) {
  const router = Router();
  const limits = createAuthRateLimits();
  const controller = createAuthController({ authService, accountService, cookies });
  const handle = (name) => asyncHandler(controller[name]);
  const body = (schema) => validate({ body: schema });

  router.post('/register', limits.register, body(registerSchema), handle('register'));
  router.post('/verify-email', body(tokenOnlySchema), handle('verifyEmail'));
  router.post(
    '/resend-verification',
    limits.resendVerification,
    body(emailOnlySchema),
    handle('resendVerification'),
  );
  router.post('/login', limits.login, body(loginSchema), handle('login'));
  router.post('/refresh', body(emptyBodySchema), handle('refresh'));
  router.post('/logout', body(emptyBodySchema), handle('logout'));
  router.post(
    '/forgot-password',
    limits.forgotPassword,
    body(emailOnlySchema),
    handle('forgotPassword'),
  );
  router.post('/reset-password', body(resetPasswordSchema), handle('resetPassword'));

  router.get('/me', requireAuth, handle('me'));
  router.post('/logout-all', requireAuth, body(emptyBodySchema), handle('logoutAll'));
  router.post(
    '/change-password',
    requireAuth,
    limits.passwordConfirm,
    body(changePasswordSchema),
    handle('changePassword'),
  );
  router.post(
    '/deactivate',
    requireAuth,
    limits.passwordConfirm,
    body(confirmPasswordSchema),
    handle('deactivate'),
  );
  router.delete(
    '/account',
    requireAuth,
    limits.passwordConfirm,
    body(deleteAccountSchema),
    handle('deleteAccount'),
  );

  return router;
}
