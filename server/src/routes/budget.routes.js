import { Router } from 'express';
import { createBudgetController } from '../controllers/budget.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { createBudgetSchema, updateBudgetSchema, budgetQuerySchema } from '../validators/budget.js';

export function createBudgetRouter({ budgetService, requireAuth }) {
  const router = Router();
  const controller = createBudgetController({ budgetService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  router.get('/current', handle('getCurrentBudget'));
  router.get('/', validate({ query: budgetQuerySchema }), handle('listBudgets'));
  router.get('/:id', handle('getBudgetById'));
  router.post('/', validate({ body: createBudgetSchema }), handle('createBudget'));
  router.put('/:id', validate({ body: updateBudgetSchema }), handle('updateBudget'));
  router.patch('/:id', validate({ body: updateBudgetSchema }), handle('updateBudget'));
  router.delete('/:id', handle('deleteBudget'));

  return router;
}
