import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createAccountController({ financialAccountService }) {
  return {
    async createAccount(req, res) {
      const account = await financialAccountService.createAccount(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { account }, 201);
    },

    async getAccounts(req, res) {
      const result = await financialAccountService.getAccounts(req.auth.userId, req.query);
      sendSuccess(res, result);
    },

    async getAccountById(req, res) {
      const result = await financialAccountService.getAccountById(
        req.auth.userId,
        req.params.id,
        req.query,
      );
      sendSuccess(res, result);
    },

    async updateAccount(req, res) {
      const account = await financialAccountService.updateAccount(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { account });
    },

    async archiveAccount(req, res) {
      const account = await financialAccountService.archiveAccount(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, { account });
    },

    async unarchiveAccount(req, res) {
      const account = await financialAccountService.unarchiveAccount(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, { account });
    },

    async deleteAccount(req, res) {
      const result = await financialAccountService.deleteAccount(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },
  };
}
