import PDFDocument from 'pdfkit';
import mongoose from 'mongoose';
import {
  computeReportDateRange,
  computePreviousComparisonRange,
  calculateReportSummary,
  formatCsvRow,
} from '@finscope/shared/reports';
import { fromPaise } from '@finscope/shared/money';
import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';

function pdfDocToBuffer(doc) {
  return new Promise((resolve, reject) => {
    const buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);
  });
}

function formatAmountDisplay(paise, currency = 'INR') {
  const decimal = fromPaise(paise);
  const num = parseFloat(decimal);
  return `${currency} ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function createReportService({ financialAccountService }) {
  async function getFinancialReport(userId, { startDate, endDate, preset = 'this_month' } = {}) {
    const range = computeReportDateRange(preset, {
      customStart: startDate,
      customEnd: endDate,
    });
    const previousRange = computePreviousComparisonRange(range.startDate, range.endDate, preset);

    const startUtc = new Date(range.startDate);
    const endUtc = new Date(range.endDate + 'T23:59:59.999Z');

    const prevStartUtc = new Date(previousRange.startDate);
    const prevEndUtc = new Date(previousRange.endDate + 'T23:59:59.999Z');

    const [currentDocs, prevDocs, accountsData, budgets] = await Promise.all([
      Transaction.find({
        userId,
        date: mongoose.trusted({ $gte: startUtc, $lte: endUtc }),
      })
        .populate('accountId', 'name type')
        .populate('toAccountId', 'name type')
        .populate('categoryId', 'name type icon color')
        .sort({ date: -1, _id: -1 }),

      Transaction.find({
        userId,
        date: mongoose.trusted({ $gte: prevStartUtc, $lte: prevEndUtc }),
      }).select('type amount date'),

      financialAccountService
        ? financialAccountService.getAccounts
          ? financialAccountService.getAccounts(userId)
          : financialAccountService.listAccounts(userId)
        : { accounts: [] },

      Budget.find({
        userId,
        periodStart: mongoose.trusted({ $lte: endUtc }),
        periodEnd: mongoose.trusted({ $gte: startUtc }),
      }).populate('categoryLimits.categoryId', 'name type icon color'),
    ]);

    const formattedTransactions = currentDocs.map((t) => ({
      id: String(t._id),
      date: t.date.toISOString().slice(0, 10),
      amount: t.amount,
      type: t.type,
      description: t.description,
      categoryId: t.categoryId?._id ? String(t.categoryId._id) : null,
      categoryName: t.categoryId?.name || 'Uncategorized',
      categoryIcon: t.categoryId?.icon || 'other',
      categoryColor: t.categoryId?.color || '#64748B',
      accountId: t.accountId?._id ? String(t.accountId._id) : null,
      accountName: t.accountId?.name || 'Account',
      toAccountId: t.toAccountId?._id ? String(t.toAccountId._id) : null,
      toAccountName: t.toAccountId?.name || null,
      tags: t.tags || [],
      notes: t.notes || '',
    }));

    const formattedPrevious = prevDocs.map((t) => ({
      type: t.type,
      amount: t.amount,
      date: t.date.toISOString().slice(0, 10),
    }));

    const accounts = accountsData.accounts || accountsData || [];

    // Flatten budgets into category/overall items
    const budgetItems = [];
    for (const b of budgets) {
      if (b.overallLimit) {
        budgetItems.push({
          id: String(b._id),
          name: 'Overall Budget',
          limit: b.overallLimit,
          categoryId: null,
        });
      }
      for (const cl of b.categoryLimits || []) {
        if (cl.limit) {
          budgetItems.push({
            id: `${b._id}_${cl.categoryId?._id || 'cat'}`,
            name: cl.categoryId?.name ? `${cl.categoryId.name} Budget` : 'Category Budget',
            limit: cl.limit,
            categoryId: cl.categoryId?._id ? String(cl.categoryId._id) : null,
          });
        }
      }
    }

    const summary = calculateReportSummary({
      transactions: formattedTransactions,
      accounts,
      budgets: budgetItems,
      previousTransactions: formattedPrevious,
    });

    return {
      preset,
      dateRange: range,
      previousDateRange: previousRange,
      ...summary,
      rawTransactions: formattedTransactions,
    };
  }

  async function exportTransactionsCsv(userId, query = {}) {
    const filter = { userId };

    if (query.startDate && query.endDate) {
      const start = new Date(query.startDate);
      const end =
        query.endDate.length === 10
          ? new Date(query.endDate + 'T23:59:59.999Z')
          : new Date(query.endDate);
      filter.date = mongoose.trusted({ $gte: start, $lte: end });
    } else if (query.startDate) {
      filter.date = mongoose.trusted({ $gte: new Date(query.startDate) });
    } else if (query.endDate) {
      const end =
        query.endDate.length === 10
          ? new Date(query.endDate + 'T23:59:59.999Z')
          : new Date(query.endDate);
      filter.date = mongoose.trusted({ $lte: end });
    }

    if (query.type) {
      filter.type = query.type;
    }

    if (query.categoryId) {
      filter.categoryId = query.categoryId;
    }

    if (query.accountId) {
      filter.$or = [{ accountId: query.accountId }, { toAccountId: query.accountId }];
    }

    const docs = await Transaction.find(filter)
      .populate('accountId', 'name')
      .populate('toAccountId', 'name')
      .populate('categoryId', 'name')
      .sort({ date: -1, _id: -1 })
      .limit(10_000);

    const headers = [
      'Date',
      'Description',
      'Amount',
      'Type',
      'Category',
      'Account',
      'To Account',
      'Tags',
      'Notes',
    ];

    const rows = [formatCsvRow(headers)];

    for (const t of docs) {
      const dateStr = t.date.toISOString().slice(0, 10);
      const amountDecimal = fromPaise(t.amount);
      const categoryName = t.categoryId?.name || '';
      const accountName = t.accountId?.name || '';
      const toAccountName = t.toAccountId?.name || '';
      const tagsStr = (t.tags || []).join('; ');
      const notes = t.notes || '';

      rows.push(
        formatCsvRow([
          dateStr,
          t.description,
          amountDecimal,
          t.type,
          categoryName,
          accountName,
          toAccountName,
          tagsStr,
          notes,
        ]),
      );
    }

    return rows.join('\r\n');
  }

  async function exportTransactionsPdf(userId, query = {}, userProfile = {}) {
    const report = await getFinancialReport(userId, {
      startDate: query.startDate,
      endDate: query.endDate,
      preset: query.preset || (query.startDate && query.endDate ? 'custom' : 'this_month'),
    });

    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const currency = userProfile?.preferences?.currency || 'INR';

    // Header
    doc
      .fontSize(22)
      .fillColor('#0D9488')
      .text('FINSCOPE', { continued: true })
      .fontSize(10)
      .fillColor('#64748B')
      .text('  |  Personal Finance Statement', { align: 'right' });

    doc.moveDown(0.5);
    doc.strokeColor('#CBD5E1').lineWidth(1).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.8);

    // Meta details
    doc.fontSize(10).fillColor('#334155');
    doc.text(`Account Holder: ${userProfile.name || 'User'} (${userProfile.email || ''})`);
    doc.text(`Statement Period: ${report.dateRange.startDate} to ${report.dateRange.endDate}`);
    doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`);
    doc.moveDown(1);

    // Summary Card Box
    const boxY = doc.y;
    doc.rect(40, boxY, 515, 60).fillAndStroke('#F8FAFC', '#E2E8F0');

    doc.fillColor('#475569').fontSize(9);
    doc.text('TOTAL INFLOW', 55, boxY + 12);
    doc.text('TOTAL OUTFLOW', 185, boxY + 12);
    doc.text('NET CASH FLOW', 315, boxY + 12);
    doc.text('TRANSACTIONS', 445, boxY + 12);

    doc.fontSize(11).font('Helvetica-Bold');
    doc
      .fillColor('#15803D')
      .text(formatAmountDisplay(report.totals.income, currency), 55, boxY + 30);
    doc
      .fillColor('#B91C1C')
      .text(formatAmountDisplay(report.totals.expense, currency), 185, boxY + 30);
    doc
      .fillColor(report.totals.netSavings >= 0 ? '#15803D' : '#B91C1C')
      .text(formatAmountDisplay(report.totals.netSavings, currency), 315, boxY + 30);
    doc.fillColor('#0F172A').text(String(report.totals.transactionCount), 445, boxY + 30);

    doc.font('Helvetica').moveDown(3);

    // Table Header
    let tableY = boxY + 80;
    doc.rect(40, tableY, 515, 20).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text('DATE', 45, tableY + 6);
    doc.text('DESCRIPTION', 115, tableY + 6);
    doc.text('CATEGORY', 255, tableY + 6);
    doc.text('ACCOUNT', 365, tableY + 6);
    doc.text('AMOUNT', 475, tableY + 6, { width: 75, align: 'right' });

    let currentY = tableY + 22;
    doc.font('Helvetica').fontSize(8);

    const transactions = report.rawTransactions.slice(0, 500); // capped for single statement

    for (let i = 0; i < transactions.length; i += 1) {
      const t = transactions[i];

      // Page break check
      if (currentY > 750) {
        doc.addPage();
        currentY = 40;
        doc.rect(40, currentY, 515, 20).fill('#0F172A');
        doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
        doc.text('DATE', 45, currentY + 6);
        doc.text('DESCRIPTION', 115, currentY + 6);
        doc.text('CATEGORY', 255, currentY + 6);
        doc.text('ACCOUNT', 365, currentY + 6);
        doc.text('AMOUNT', 475, currentY + 6, { width: 75, align: 'right' });
        currentY += 22;
        doc.font('Helvetica').fontSize(8);
      }

      // Alternating row background
      if (i % 2 === 1) {
        doc.rect(40, currentY - 2, 515, 18).fill('#F8FAFC');
      }

      doc.fillColor('#334155');
      doc.text(t.date, 45, currentY);
      doc.text(
        t.description.length > 25 ? `${t.description.slice(0, 23)}...` : t.description,
        115,
        currentY,
      );
      doc.text(
        t.categoryName.length > 18 ? `${t.categoryName.slice(0, 16)}...` : t.categoryName,
        255,
        currentY,
      );
      doc.text(
        t.accountName.length > 18 ? `${t.accountName.slice(0, 16)}...` : t.accountName,
        365,
        currentY,
      );

      const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '-' : '';
      const color = t.type === 'income' ? '#15803D' : t.type === 'expense' ? '#B91C1C' : '#334155';
      doc
        .fillColor(color)
        .text(`${sign}${formatAmountDisplay(t.amount, currency)}`, 475, currentY, {
          width: 75,
          align: 'right',
        });

      currentY += 18;
    }

    // Footers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc.strokeColor('#CBD5E1').lineWidth(0.5).moveTo(40, 800).lineTo(555, 800).stroke();
      doc
        .fontSize(8)
        .fillColor('#94A3B8')
        .text('FinScope Statement  •  Strictly Confidential', 40, 808, { align: 'left' });
      doc
        .fontSize(8)
        .fillColor('#94A3B8')
        .text(`Page ${i + 1} of ${range.count}`, 40, 808, { align: 'right' });
    }

    doc.end();
    return pdfDocToBuffer(doc);
  }

  async function exportFinancialReportPdf(
    userId,
    { startDate, endDate, preset = 'this_month' } = {},
    userProfile = {},
  ) {
    const report = await getFinancialReport(userId, { startDate, endDate, preset });
    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const currency = userProfile?.preferences?.currency || 'INR';

    // Header
    doc
      .fontSize(20)
      .fillColor('#0D9488')
      .text('FINSCOPE', { continued: true })
      .fontSize(10)
      .fillColor('#64748B')
      .text('  |  Executive Financial Report', { align: 'right' });

    doc.moveDown(0.5);
    doc.strokeColor('#CBD5E1').lineWidth(1).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.8);

    doc.fontSize(10).fillColor('#334155');
    doc.text(`Account Holder: ${userProfile.name || 'User'} (${userProfile.email || ''})`);
    doc.text(
      `Period: ${report.dateRange.startDate} to ${report.dateRange.endDate} (${report.preset.replace('_', ' ')})`,
    );
    doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`);
    doc.moveDown(1);

    // KPI Summary Section
    let currentY = doc.y;
    doc.rect(40, currentY, 515, 65).fillAndStroke('#F8FAFC', '#E2E8F0');

    doc.fillColor('#475569').fontSize(9);
    doc.text('TOTAL INCOME', 55, currentY + 12);
    doc.text('TOTAL EXPENSE', 185, currentY + 12);
    doc.text('NET SAVINGS', 315, currentY + 12);
    doc.text('SAVINGS RATE', 445, currentY + 12);

    doc.fontSize(12).font('Helvetica-Bold');
    doc
      .fillColor('#15803D')
      .text(formatAmountDisplay(report.totals.income, currency), 55, currentY + 32);
    doc
      .fillColor('#B91C1C')
      .text(formatAmountDisplay(report.totals.expense, currency), 185, currentY + 32);
    doc
      .fillColor(report.totals.netSavings >= 0 ? '#15803D' : '#B91C1C')
      .text(formatAmountDisplay(report.totals.netSavings, currency), 315, currentY + 32);
    doc.fillColor('#0D9488').text(`${report.totals.savingsRate}%`, 445, currentY + 32);

    doc.font('Helvetica').moveDown(3);
    currentY += 85;

    // Period Comparison Section
    doc
      .fontSize(12)
      .font('Helvetica-Bold')
      .fillColor('#0F172A')
      .text('Period Comparison vs Previous Window', 40, currentY);
    currentY += 18;
    doc.rect(40, currentY, 515, 20).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text('METRIC', 45, currentY + 6);
    doc.text('CURRENT PERIOD', 180, currentY + 6);
    doc.text('PREVIOUS PERIOD', 310, currentY + 6);
    doc.text('CHANGE (%)', 440, currentY + 6, { width: 100, align: 'right' });

    currentY += 22;
    doc.font('Helvetica').fontSize(8);

    const compRows = [
      {
        label: 'Income',
        curr: formatAmountDisplay(report.totals.income, currency),
        prev: formatAmountDisplay(report.comparison.previous.income, currency),
        pct:
          report.comparison.percentageChange.income !== null
            ? `${report.comparison.percentageChange.income > 0 ? '+' : ''}${report.comparison.percentageChange.income}%`
            : 'N/A',
      },
      {
        label: 'Expense',
        curr: formatAmountDisplay(report.totals.expense, currency),
        prev: formatAmountDisplay(report.comparison.previous.expense, currency),
        pct:
          report.comparison.percentageChange.expense !== null
            ? `${report.comparison.percentageChange.expense > 0 ? '+' : ''}${report.comparison.percentageChange.expense}%`
            : 'N/A',
      },
      {
        label: 'Net Savings',
        curr: formatAmountDisplay(report.totals.netSavings, currency),
        prev: formatAmountDisplay(report.comparison.previous.netSavings, currency),
        pct:
          report.comparison.percentageChange.netSavings !== null
            ? `${report.comparison.percentageChange.netSavings > 0 ? '+' : ''}${report.comparison.percentageChange.netSavings}%`
            : 'N/A',
      },
    ];

    compRows.forEach((r, idx) => {
      if (idx % 2 === 1) doc.rect(40, currentY - 2, 515, 18).fill('#F8FAFC');
      doc.fillColor('#334155').text(r.label, 45, currentY);
      doc.text(r.curr, 180, currentY);
      doc.text(r.prev, 310, currentY);
      doc.text(r.pct, 440, currentY, { width: 100, align: 'right' });
      currentY += 18;
    });

    currentY += 15;

    // Top Expense Categories Table
    doc
      .fontSize(12)
      .font('Helvetica-Bold')
      .fillColor('#0F172A')
      .text('Expense Breakdown by Category', 40, currentY);
    currentY += 18;
    doc.rect(40, currentY, 515, 20).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text('CATEGORY', 45, currentY + 6);
    doc.text('COUNT', 220, currentY + 6);
    doc.text('SHARE', 310, currentY + 6);
    doc.text('TOTAL AMOUNT', 420, currentY + 6, { width: 120, align: 'right' });

    currentY += 22;
    doc.font('Helvetica').fontSize(8);

    const categories = report.categoryBreakdown.slice(0, 10);
    if (categories.length === 0) {
      doc.fillColor('#64748B').text('No expenses recorded in this period.', 45, currentY);
      currentY += 18;
    } else {
      categories.forEach((cat, idx) => {
        if (idx % 2 === 1) doc.rect(40, currentY - 2, 515, 18).fill('#F8FAFC');
        doc.fillColor('#334155').text(cat.categoryName, 45, currentY);
        doc.text(String(cat.count), 220, currentY);
        doc.text(`${cat.percentage}%`, 310, currentY);
        doc.fillColor('#B91C1C').text(formatAmountDisplay(cat.amount, currency), 420, currentY, {
          width: 120,
          align: 'right',
        });
        currentY += 18;
      });
    }

    // Footers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc.strokeColor('#CBD5E1').lineWidth(0.5).moveTo(40, 800).lineTo(555, 800).stroke();
      doc
        .fontSize(8)
        .fillColor('#94A3B8')
        .text('FinScope Executive Report  •  Strictly Confidential', 40, 808, { align: 'left' });
      doc
        .fontSize(8)
        .fillColor('#94A3B8')
        .text(`Page ${i + 1} of ${range.count}`, 40, 808, { align: 'right' });
    }

    doc.end();
    return pdfDocToBuffer(doc);
  }

  return {
    getFinancialReport,
    exportTransactionsCsv,
    exportTransactionsPdf,
    exportFinancialReportPdf,
  };
}
