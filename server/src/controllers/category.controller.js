import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createCategoryController({ categoryService }) {
  return {
    async createCategory(req, res) {
      const category = await categoryService.createCategory(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { category }, 201);
    },

    async getCategories(req, res) {
      const categories = await categoryService.getCategories(req.auth.userId, req.query);
      sendSuccess(res, { categories });
    },

    async getCategoryTotals(req, res) {
      const result = await categoryService.getCategoryTotals(req.auth.userId, req.query);
      sendSuccess(res, result);
    },

    async getCategoryById(req, res) {
      const category = await categoryService.getCategoryById(req.auth.userId, req.params.id);
      sendSuccess(res, { category });
    },

    async updateCategory(req, res) {
      const category = await categoryService.updateCategory(
        req.auth.userId,
        req.params.id,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, { category });
    },

    async archiveCategory(req, res) {
      const category = await categoryService.archiveCategory(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, { category });
    },

    async unarchiveCategory(req, res) {
      const category = await categoryService.unarchiveCategory(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, { category });
    },

    async deleteCategory(req, res) {
      const result = await categoryService.deleteCategory(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },
  };
}
