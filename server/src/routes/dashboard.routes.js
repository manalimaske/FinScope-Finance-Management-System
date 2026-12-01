import { Router } from 'express';
import { createDashboardController } from '../controllers/dashboard.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { dashboardQuerySchema } from '../validators/dashboard.js';

export function createDashboardRouter({ dashboardService, requireAuth }) {
  const router = Router();
  const controller = createDashboardController({ dashboardService });

  router.use(requireAuth);

  router.get('/', validate({ query: dashboardQuerySchema }), asyncHandler(controller.getDashboard));

  return router;
}
