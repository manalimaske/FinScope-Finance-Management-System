import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import mongoose from 'mongoose';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
} from '@finscope/shared/transactions';
import { Attachment } from '../models/Attachment.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';

export function createAttachmentService({ uploadsDir } = {}) {
  const dir = uploadsDir || path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return {
    getUploadsDir() {
      return dir;
    },

    async uploadAttachment(userId, file, meta = {}) {
      if (!file || !file.buffer) {
        throw new AppError(400, 'NO_FILE_UPLOADED', 'No file was uploaded.');
      }

      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        throw new AppError(400, 'FILE_TOO_LARGE', 'Receipt attachment must be 5 MB or less.');
      }

      const detected = await fileTypeFromBuffer(file.buffer);
      if (!detected || !ALLOWED_ATTACHMENT_MIME_TYPES.includes(detected.mime)) {
        throw new AppError(400, 'INVALID_FILE_TYPE', 'Only JPG, PNG, and PDF files are allowed.');
      }

      let ext = '.bin';
      if (detected.mime === 'image/jpeg') ext = '.jpg';
      else if (detected.mime === 'image/png') ext = '.png';
      else if (detected.mime === 'application/pdf') ext = '.pdf';

      const fileName = `${crypto.randomUUID()}${ext}`;
      const filePath = path.join(dir, fileName);

      await fs.promises.writeFile(filePath, file.buffer);

      const attachment = await Attachment.create({
        userId,
        originalName: (file.originalname || `receipt${ext}`).slice(0, 255),
        fileName,
        mimeType: detected.mime,
        size: file.size,
        path: filePath,
      });

      await logActivity({
        userId,
        event: 'attachment_uploaded',
        context: meta,
        details: {
          attachmentId: attachment._id,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
        },
      });

      return {
        id: String(attachment._id),
        originalName: attachment.originalName,
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
        size: attachment.size,
        createdAt: attachment.createdAt,
      };
    },

    async getAttachmentById(userId, attachmentId) {
      if (!mongoose.Types.ObjectId.isValid(attachmentId)) {
        throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found.');
      }

      const attachment = await Attachment.findOne({ _id: attachmentId, userId });
      if (!attachment) {
        throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found.');
      }

      if (!fs.existsSync(attachment.path)) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Attachment file not found on disk.');
      }

      return attachment;
    },

    async deleteAttachment(userId, attachmentId, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(attachmentId)) {
        throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found.');
      }

      const attachment = await Attachment.findOne({ _id: attachmentId, userId });
      if (!attachment) {
        throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found.');
      }

      // Remove from transaction if linked
      if (attachment.transactionId) {
        await Transaction.updateOne(
          { _id: attachment.transactionId, userId },
          { $pull: { attachments: attachment._id } },
        );
      }

      // Delete file from disk
      if (fs.existsSync(attachment.path)) {
        await fs.promises.unlink(attachment.path).catch(() => {});
      }

      await Attachment.deleteOne({ _id: attachment._id });

      await logActivity({
        userId,
        event: 'attachment_deleted',
        context: meta,
        details: { attachmentId: attachment._id, fileName: attachment.fileName },
      });

      return { success: true, id: String(attachment._id) };
    },
  };
}
