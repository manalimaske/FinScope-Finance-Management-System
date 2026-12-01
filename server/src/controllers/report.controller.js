import { sendSuccess } from '../utils/response.js';

export function createReportController({ reportService, accountService }) {
  return {
    async getReport(req, res) {
      const data = await reportService.getFinancialReport(req.auth.userId, req.query);
      return sendSuccess(res, data);
    },

    async exportCsv(req, res) {
      const csv = await reportService.exportTransactionsCsv(req.auth.userId, req.query);
      const filename = `finscope-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csv);
    },

    async exportPdf(req, res) {
      const user = await accountService.getProfile(req.auth.userId);
      const pdfBuffer = await reportService.exportTransactionsPdf(req.auth.userId, req.query, user);
      const filename = `finscope-statement-${new Date().toISOString().slice(0, 10)}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(pdfBuffer);
    },

    async exportSummaryPdf(req, res) {
      const user = await accountService.getProfile(req.auth.userId);
      const pdfBuffer = await reportService.exportFinancialReportPdf(
        req.auth.userId,
        req.query,
        user,
      );
      const filename = `finscope-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(pdfBuffer);
    },
  };
}
