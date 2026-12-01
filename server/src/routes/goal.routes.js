import { Router } from 'express';
import { createGoalController } from '../controllers/goal.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  createGoalSchema,
  updateGoalSchema,
  updateGoalStatusSchema,
  createContributionSchema,
  updateContributionSchema,
} from '../validators/goal.js';

export function createGoalRouter({ goalService, requireAuth }) {
  const router = Router();
  const controller = createGoalController({ goalService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  router.get('/summary', handle('getGoalsSummary'));
  router.get('/', handle('listGoals'));
  router.get('/:id', handle('getGoalById'));
  router.post('/', validate({ body: createGoalSchema }), handle('createGoal'));
  router.put('/:id', validate({ body: updateGoalSchema }), handle('updateGoal'));
  router.patch(
    '/:id/status',
    validate({ body: updateGoalStatusSchema }),
    handle('updateGoalStatus'),
  );
  router.delete('/:id', handle('deleteGoal'));

  router.get('/:id/contributions', handle('listContributions'));
  router.post(
    '/:id/contributions',
    validate({ body: createContributionSchema }),
    handle('addContribution'),
  );
  router.put(
    '/:id/contributions/:cid',
    validate({ body: updateContributionSchema }),
    handle('updateContribution'),
  );
  router.delete('/:id/contributions/:cid', handle('deleteContribution'));

  return router;
}
