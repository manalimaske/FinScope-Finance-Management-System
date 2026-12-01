import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createRecurringController({ recurringService }) {
  return {
    async listRules(req, res) {
      const rules = await recurringService.listRules(req.auth.userId, req.query);
      sendSuccess(res, { rules });
    },

    async getUpcomingOccurrences(req, res) {
      const days = req.query.days ? Number(req.query.days) : 30;
      const count = req.query.count ? Number(req.query.count) : 20;
      const upcoming = await recurringService.getUpcomingOccurrences(req.auth.userId, {
        days,
        count,
      });
      sendSuccess(res, { upcoming });
    },

    async getRuleById(req, res) {
      const rule = await recurringService.getRuleById(req.auth.userId, req.params.id);
      sendSuccess(res, { rule });
    },

    async createRule(req, res) {
      const rule = await recurringService.createRule(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { rule }, 201);
    },

    async updateRule(req, res) {
      const rule = await recurringService.updateRule(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { rule });
    },

    async updateStatus(req, res) {
      const rule = await recurringService.updateStatus(
        req.auth.userId,
        req.params.id,
        req.body.status,
        requestContext(req),
      );
      sendSuccess(res, { rule });
    },

    async deleteRule(req, res) {
      const result = await recurringService.deleteRule(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },

    async processDueRules(req, res) {
      const result = await recurringService.processDueRecurringRules({
        context: requestContext(req),
      });
      sendSuccess(res, result);
    },
  };
}
