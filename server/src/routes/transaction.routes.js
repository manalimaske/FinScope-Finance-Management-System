import { Router } from 'express';
import multer from 'multer';
import { MAX_ATTACHMENT_SIZE_BYTES } from '@finscope/shared/transactions';
import { createAttachmentController } from '../controllers/attachment.controller.js';
import { createTransactionController } from '../controllers/transaction.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '../validators/transaction.js';

export function createTransactionRouter({ transactionService, attachmentService, requireAuth }) {
  const router = Router();
  const txController = createTransactionController({ transactionService });
  const attController = createAttachmentController({ attachmentService });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_ATTACHMENT_SIZE_BYTES },
  });

  router.use(requireAuth);

  // Attachment endpoints (must come before /:id)
  router.post('/attachments', upload.single('file'), asyncHandler(attController.uploadAttachment));
  router.get('/attachments/:id', asyncHandler(attController.getAttachment));
  router.delete('/attachments/:id', asyncHandler(attController.deleteAttachment));

  // Transaction CRUD endpoints
  router.post(
    '/',
    validate({ body: createTransactionSchema }),
    asyncHandler(txController.createTransaction),
  );
  router.get(
    '/',
    validate({ query: listTransactionsQuerySchema }),
    asyncHandler(txController.getTransactions),
  );
  router.get('/:id', asyncHandler(txController.getTransactionById));
  router.patch(
    '/:id',
    validate({ body: updateTransactionSchema }),
    asyncHandler(txController.updateTransaction),
  );
  router.delete('/:id', asyncHandler(txController.deleteTransaction));

  return router;
}
