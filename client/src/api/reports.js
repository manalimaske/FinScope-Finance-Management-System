import { api } from './client.js';

export async function getFinancialReport(params = {}) {
  const response = await api.get('/reports', { params });
  return response.data.data;
}

export async function triggerFileDownload(url, params = {}, defaultFilename = 'download') {
  const response = await api.get(url, {
    params,
    responseType: 'blob',
  });

  const blob = new Blob([response.data], {
    type: response.headers['content-type'] || 'application/octet-stream',
  });

  const disposition = response.headers['content-disposition'];
  let filename = defaultFilename;
  if (disposition) {
    const match = disposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  if (typeof window !== 'undefined' && window.URL && document) {
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  }

  return filename;
}

export async function downloadTransactionsCsv(params = {}) {
  return triggerFileDownload(
    '/reports/export/csv',
    params,
    `finscope-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

export async function downloadTransactionsPdf(params = {}) {
  return triggerFileDownload(
    '/reports/export/pdf',
    params,
    `finscope-statement-${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}

export async function downloadFinancialReportPdf(params = {}) {
  return triggerFileDownload(
    '/reports/export/summary-pdf',
    params,
    `finscope-report-${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}
