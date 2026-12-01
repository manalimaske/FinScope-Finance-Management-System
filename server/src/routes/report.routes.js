import { Router } from 'express';
import { createReportController } from '../controllers/report.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { reportQuerySchema, exportTransactionsQuerySchema } from '../validators/report.js';

export function createReportRouter({ reportService, accountService, requireAuth }) {
  const router = Router();
  const controller = createReportController({ reportService, accountService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  router.get('/', validate({ query: reportQuerySchema }), handle('getReport'));
  router.get(
    '/export/csv',
    validate({ query: exportTransactionsQuerySchema }),
    handle('exportCsv'),
  );
  router.get(
    '/export/pdf',
    validate({ query: exportTransactionsQuerySchema }),
    handle('exportPdf'),
  );
  router.get(
    '/export/summary-pdf',
    validate({ query: reportQuerySchema }),
    handle('exportSummaryPdf'),
  );

  return router;
}
