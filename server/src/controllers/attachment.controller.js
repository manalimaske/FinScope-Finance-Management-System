import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createAttachmentController({ attachmentService }) {
  return {
    async uploadAttachment(req, res) {
      const result = await attachmentService.uploadAttachment(
        req.auth.userId,
        req.file,
        requestContext(req),
      );
      sendSuccess(res, { attachment: result }, 201);
    },

    async getAttachment(req, res) {
      const attachment = await attachmentService.getAttachmentById(req.auth.userId, req.params.id);
      res.setHeader('Content-Type', attachment.mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(attachment.originalName)}"`,
      );
      res.sendFile(attachment.path);
    },

    async deleteAttachment(req, res) {
      const result = await attachmentService.deleteAttachment(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },
  };
}
