import { sendSuccess } from '../utils/response.js';

export function createDashboardController({ dashboardService }) {
  return {
    async getDashboard(req, res) {
      const summary = await dashboardService.getDashboardSummary(req.auth.userId, req.query);
      sendSuccess(res, summary);
    },
  };
}
