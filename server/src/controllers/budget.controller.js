import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createBudgetController({ budgetService }) {
  return {
    async getCurrentBudget(req, res) {
      const result = await budgetService.getCurrentBudget(req.auth.userId);
      sendSuccess(res, result);
    },

    async listBudgets(req, res) {
      const result = await budgetService.getBudgets(req.auth.userId, req.query);
      sendSuccess(res, result);
    },

    async getBudgetById(req, res) {
      const budget = await budgetService.getBudgetById(req.auth.userId, req.params.id);
      sendSuccess(res, { budget });
    },

    async createBudget(req, res) {
      const budget = await budgetService.createBudget(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { budget }, 201);
    },

    async updateBudget(req, res) {
      const budget = await budgetService.updateBudget(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { budget });
    },

    async deleteBudget(req, res) {
      const result = await budgetService.deleteBudget(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },
  };
}
