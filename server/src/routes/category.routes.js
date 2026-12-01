import { Router } from 'express';
import { createCategoryController } from '../controllers/category.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  categoryTotalsQuerySchema,
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from '../validators/category.js';

export function createCategoryRouter({ categoryService, requireAuth }) {
  const router = Router();
  const controller = createCategoryController({ categoryService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  router.post('/', validate({ body: createCategorySchema }), handle('createCategory'));
  router.get('/', validate({ query: listCategoriesQuerySchema }), handle('getCategories'));
  router.get(
    '/totals',
    validate({ query: categoryTotalsQuerySchema }),
    handle('getCategoryTotals'),
  );
  router.get('/:id', handle('getCategoryById'));
  router.patch('/:id', validate({ body: updateCategorySchema }), handle('updateCategory'));
  router.patch('/:id/archive', handle('archiveCategory'));
  router.patch('/:id/unarchive', handle('unarchiveCategory'));
  router.delete('/:id', handle('deleteCategory'));

  return router;
}
