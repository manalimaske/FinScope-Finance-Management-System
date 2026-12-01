import { Router } from 'express';
import { createSetupController } from '../controllers/setup.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { completeSetupSchema } from '../validators/setup.js';

export function createSetupRouter({ setupService, requireAuth }) {
  const router = Router();
  const controller = createSetupController({ setupService });
  const handle = (name) => asyncHandler(controller[name]);
  const body = (schema) => validate({ body: schema });

  router.use(requireAuth);

  router.post('/', body(completeSetupSchema), handle('completeSetup'));
  router.post('/skip', handle('skipSetup'));

  return router;
}
