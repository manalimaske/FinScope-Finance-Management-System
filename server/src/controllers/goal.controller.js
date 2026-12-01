import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createGoalController({ goalService }) {
  return {
    async listGoals(req, res) {
      const goals = await goalService.listGoals(req.auth.userId, req.query);
      sendSuccess(res, { goals });
    },

    async getGoalsSummary(req, res) {
      const summary = await goalService.getGoalsSummary(req.auth.userId);
      sendSuccess(res, summary);
    },

    async getGoalById(req, res) {
      const goal = await goalService.getGoalById(req.auth.userId, req.params.id);
      sendSuccess(res, { goal });
    },

    async createGoal(req, res) {
      const goal = await goalService.createGoal(req.auth.userId, req.body, requestContext(req));
      sendSuccess(res, { goal }, 201);
    },

    async updateGoal(req, res) {
      const goal = await goalService.updateGoal(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { goal });
    },

    async updateGoalStatus(req, res) {
      const goal = await goalService.updateGoalStatus(
        req.auth.userId,
        req.params.id,
        req.body.status,
        requestContext(req),
      );
      sendSuccess(res, { goal });
    },

    async deleteGoal(req, res) {
      const result = await goalService.deleteGoal(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },

    async listContributions(req, res) {
      const contributions = await goalService.listContributions(req.auth.userId, req.params.id);
      sendSuccess(res, { contributions });
    },

    async addContribution(req, res) {
      const result = await goalService.addContribution(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, result, 201);
    },

    async updateContribution(req, res) {
      const result = await goalService.updateContribution(
        req.auth.userId,
        req.params.id,
        req.params.cid,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, result);
    },

    async deleteContribution(req, res) {
      const result = await goalService.deleteContribution(
        req.auth.userId,
        req.params.id,
        req.params.cid,
        requestContext(req),
      );
      sendSuccess(res, result);
    },
  };
}
