import { AppError } from '../utils/AppError.js';
import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createTransactionController({ transactionService }) {
  return {
    async createTransaction(req, res) {
      const idempotencyKey = req.headers['idempotency-key'];
      if (
        !idempotencyKey ||
        typeof idempotencyKey !== 'string' ||
        idempotencyKey.trim().length === 0
      ) {
        throw new AppError(
          400,
          'IDEMPOTENCY_KEY_REQUIRED',
          'Idempotency-Key header is required for creating a transaction.',
        );
      }

      const result = await transactionService.createTransaction(req.auth.userId, req.body, {
        idempotencyKey,
        meta: requestContext(req),
      });

      sendSuccess(res, { transaction: result.transaction }, result.isDuplicate ? 200 : 201);
    },

    async getTransactions(req, res) {
      const result = await transactionService.getTransactions(req.auth.userId, req.query);
      sendSuccess(res, result);
    },

    async getTransactionById(req, res) {
      const transaction = await transactionService.getTransactionById(
        req.auth.userId,
        req.params.id,
      );
      sendSuccess(res, { transaction });
    },

    async updateTransaction(req, res) {
      const transaction = await transactionService.updateTransaction(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { transaction });
    },

    async deleteTransaction(req, res) {
      const result = await transactionService.deleteTransaction(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },
  };
}
