import { Router } from 'express';
import { createProfileController } from '../controllers/profile.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { avatarUploadMiddleware } from '../middleware/avatarUpload.js';
import { validate } from '../middleware/validate.js';
import {
  changeEmailSchema,
  confirmEmailSchema,
  updateProfileSchema,
} from '../validators/profile.js';

export function createProfileRouter({ profileService, requireAuth, uploadsDir }) {
  const router = Router();
  const controller = createProfileController({ profileService, uploadsDir });
  const handle = (name) => asyncHandler(controller[name]);
  const body = (schema) => validate({ body: schema });

  router.use(requireAuth);

  router.get('/', handle('getProfile'));
  router.patch('/', body(updateProfileSchema), handle('updateProfile'));
  router.post('/avatar', avatarUploadMiddleware, handle('uploadAvatar'));
  router.delete('/avatar', handle('deleteAvatar'));
  router.get('/avatar/:filename', handle('getAvatar'));
  router.post('/change-email', body(changeEmailSchema), handle('changeEmail'));
  router.post('/confirm-email', body(confirmEmailSchema), handle('confirmEmail'));
  router.get('/export', handle('exportData'));

  return router;
}
