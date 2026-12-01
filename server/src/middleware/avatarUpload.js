import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { AppError } from '../utils/AppError.js';

export const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE },
});

export const avatarUploadMiddleware = (req, res, next) => {
  upload.single('avatar')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(400, 'FILE_TOO_LARGE', 'Avatar image must be 5 MB or less.'));
      }
      return next(new AppError(400, 'UPLOAD_ERROR', err.message));
    }

    if (!req.file) {
      return next(new AppError(400, 'FILE_MISSING', 'Please select an image to upload.'));
    }

    try {
      const type = await fileTypeFromBuffer(req.file.buffer);
      if (!type || !ALLOWED_MIME_TYPES.has(type.mime)) {
        return next(new AppError(400, 'INVALID_FILE_TYPE', 'Only JPG and PNG images are allowed.'));
      }
      req.file.verifiedMime = type.mime;
      req.file.verifiedExt = type.ext === 'jpg' ? 'jpeg' : type.ext;
      next();
    } catch (verifyError) {
      next(verifyError);
    }
  });
};
