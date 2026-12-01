import mongoose from 'mongoose';
import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createReportService } from '../../src/services/report.service.js';
import { Transaction } from '../../src/models/Transaction.js';
import { Budget } from '../../src/models/Budget.js';
import { Category } from '../../src/models/Category.js';
import { Account } from '../../src/models/Account.js';

describe('ReportService Unit Tests', () => {
  let reportService;
  const userId = new mongoose.Types.ObjectId();
  let account;
  let categoryExpense;
  let categoryIncome;

  const mockFinancialAccountService = {
    listAccounts: async () => ({
      accounts: [
        {
          _id: account._id,
          name: 'Main Checking',
          type: 'Bank',
          balance: 100000,
        },
      ],
    }),
  };

  beforeAll(async () => {
    await connectTestDb();
    reportService = createReportService({
      financialAccountService: mockFinancialAccountService,
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Transaction.deleteMany({});
    await Budget.deleteMany({});
    await Category.deleteMany({});
    await Account.deleteMany({});

    account = await Account.create({
      userId,
      name: 'Main Checking',
      type: 'Bank',
      openingBalance: 100000,
    });

    categoryExpense = await Category.create({
      userId,
      name: 'Groceries',
      type: 'expense',
      color: '#EF4444',
      icon: 'food',
    });

    categoryIncome = await Category.create({
      userId,
      name: 'Salary',
      type: 'income',
      color: '#10B981',
      icon: 'salary',
    });

    // Create current period transactions (Nov 2026)
    await Transaction.create([
      {
        userId,
        accountId: account._id,
        categoryId: categoryIncome._id,
        amount: 75000,
        type: 'income',
        description: 'Monthly Paycheck',
        date: new Date('2026-11-01T10:00:00Z'),
      },
      {
        userId,
        accountId: account._id,
        categoryId: categoryExpense._id,
        amount: 15000,
        type: 'expense',
        description: 'Supermarket Trip',
        date: new Date('2026-11-05T12:00:00Z'),
      },
      {
        userId,
        accountId: account._id,
        categoryId: categoryExpense._id,
        amount: 10000,
        type: 'expense',
        description: '=Formula Test Injection',
        date: new Date('2026-11-10T14:00:00Z'),
      },
    ]);

    // Create budget
    await Budget.create({
      userId,
      periodStart: new Date('2026-11-01T00:00:00Z'),
      periodEnd: new Date('2026-11-30T23:59:59.999Z'),
      overallLimit: 50000,
      categoryLimits: [{ categoryId: categoryExpense._id, limit: 30000 }],
    });
  });

  it('generates a financial report with exact summation invariants', async () => {
    const report = await reportService.getFinancialReport(userId, {
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      preset: 'custom',
    });

    expect(report.totals.income).toBe(75000);
    expect(report.totals.expense).toBe(25000);
    expect(report.totals.netSavings).toBe(50000);
    // (50000 / 75000) * 100 = 66.67% -> 66.7%
    expect(report.totals.savingsRate).toBe(66.7);
    expect(report.totals.transactionCount).toBe(3);

    // Invariant check: category breakdown matches total expense exactly
    const categorySum = report.categoryBreakdown.reduce((s, c) => s + c.amount, 0);
    expect(categorySum).toBe(report.totals.expense);

    // Highest spending category
    expect(report.highestSpendingCategory.categoryName).toBe('Groceries');
    expect(report.highestSpendingCategory.amount).toBe(25000);
  });

  it('exports transactions to CSV with formula injection neutralization', async () => {
    const csv = await reportService.exportTransactionsCsv(userId, {
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });

    expect(typeof csv).toBe('string');
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Date,Description,Amount,Type,Category,Account,To Account,Tags,Notes');

    // Check that formula character '=' was neutralized with leading quote
    expect(csv).toContain("'=Formula Test Injection");
  });

  it('exports transaction statement to valid PDF buffer', async () => {
    const pdfBuffer = await reportService.exportTransactionsPdf(
      userId,
      { startDate: '2026-11-01', endDate: '2026-11-30' },
      { name: 'Test User', email: 'test@finscope.test', preferences: { currency: 'INR' } },
    );

    expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
    expect(pdfBuffer.length).toBeGreaterThan(500);
    // PDF Magic Bytes: %PDF-
    expect(pdfBuffer.toString('utf8', 0, 5)).toBe('%PDF-');
  });

  it('exports financial report summary to valid PDF buffer', async () => {
    const pdfBuffer = await reportService.exportFinancialReportPdf(
      userId,
      { startDate: '2026-11-01', endDate: '2026-11-30' },
      { name: 'Test User', email: 'test@finscope.test', preferences: { currency: 'INR' } },
    );

    expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
    expect(pdfBuffer.length).toBeGreaterThan(500);
    expect(pdfBuffer.toString('utf8', 0, 5)).toBe('%PDF-');
  });
});
