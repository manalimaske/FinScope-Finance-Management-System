import path from 'node:path';
import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createProfileController({
  profileService,
  uploadsDir = path.resolve(process.cwd(), 'uploads/avatars'),
}) {
  return {
    async getProfile(req, res) {
      const user = await profileService.getProfile(req.auth.userId);
      sendSuccess(res, { user });
    },

    async updateProfile(req, res) {
      const user = await profileService.updateProfile(req.auth.userId, req.body);
      sendSuccess(res, { user });
    },

    async uploadAvatar(req, res) {
      const user = await profileService.saveAvatar(req.auth.userId, req.file, uploadsDir);
      sendSuccess(res, { user });
    },

    async deleteAvatar(req, res) {
      const user = await profileService.deleteAvatar(req.auth.userId, uploadsDir);
      sendSuccess(res, { user });
    },

    async getAvatar(req, res) {
      const filePath = await profileService.getAvatarPath(req.params.filename, uploadsDir);
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.sendFile(filePath);
    },

    async changeEmail(req, res) {
      const result = await profileService.initiateEmailChange(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, {
        message: 'A confirmation link has been sent to your new email address.',
        ...result,
      });
    },

    async confirmEmail(req, res) {
      const user = await profileService.confirmEmailChange(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { user });
    },

    async exportData(req, res) {
      const exportJson = await profileService.exportUserData(req.auth.userId);
      const filename = `finscope-export-${Date.now()}.json`;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).json(exportJson);
    },
  };
}
