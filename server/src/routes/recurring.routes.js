import { Router } from 'express';
import { createRecurringController } from '../controllers/recurring.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  createRecurringRuleSchema,
  recurringQuerySchema,
  updateRecurringRuleSchema,
  updateRecurringStatusSchema,
} from '../validators/recurring.js';

export function createRecurringRouter({ recurringService, requireAuth }) {
  const router = Router();
  const controller = createRecurringController({ recurringService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  router.get('/upcoming', handle('getUpcomingOccurrences'));
  router.get('/', validate({ query: recurringQuerySchema }), handle('listRules'));
  router.get('/:id', handle('getRuleById'));
  router.post('/', validate({ body: createRecurringRuleSchema }), handle('createRule'));
  router.put('/:id', validate({ body: updateRecurringRuleSchema }), handle('updateRule'));
  router.patch(
    '/:id/status',
    validate({ body: updateRecurringStatusSchema }),
    handle('updateStatus'),
  );
  router.delete('/:id', handle('deleteRule'));
  router.post('/process', handle('processDueRules'));

  return router;
}
