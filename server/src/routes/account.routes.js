import { Router } from 'express';
import { createAccountController } from '../controllers/account.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  accountHistoryQuerySchema,
  createAccountSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from '../validators/account.js';

export function createAccountRouter({ financialAccountService, requireAuth }) {
  const router = Router();
  const controller = createAccountController({ financialAccountService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  router.post('/', validate({ body: createAccountSchema }), handle('createAccount'));
  router.get('/', validate({ query: listAccountsQuerySchema }), handle('getAccounts'));
  router.get('/:id', validate({ query: accountHistoryQuerySchema }), handle('getAccountById'));
  router.patch('/:id', validate({ body: updateAccountSchema }), handle('updateAccount'));
  router.patch('/:id/archive', handle('archiveAccount'));
  router.patch('/:id/unarchive', handle('unarchiveAccount'));
  router.delete('/:id', handle('deleteAccount'));

  return router;
}
