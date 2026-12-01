import {
  REPORT_PRESETS,
  computeReportDateRange,
  computePreviousComparisonRange,
  sanitizeCsvCell,
  formatCsvRow,
  calculateReportSummary,
} from '../src/reports.js';

describe('reports shared utilities', () => {
  const fixedNow = new Date('2026-11-15T12:00:00Z');

  describe('computeReportDateRange', () => {
    it('defines standard presets', () => {
      expect(REPORT_PRESETS).toContain('this_month');
      expect(REPORT_PRESETS).toContain('last_month');
      expect(REPORT_PRESETS).toContain('this_year');
    });

    it('computes this_month correctly', () => {
      const range = computeReportDateRange('this_month', { now: fixedNow });
      expect(range).toEqual({
        startDate: '2026-11-01',
        endDate: '2026-11-30',
      });
    });

    it('computes last_month correctly across year boundary', () => {
      const janNow = new Date('2026-01-15T12:00:00Z');
      const range = computeReportDateRange('last_month', { now: janNow });
      expect(range).toEqual({
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      });
    });

    it('computes last_month correctly within same year', () => {
      const range = computeReportDateRange('last_month', { now: fixedNow });
      expect(range).toEqual({
        startDate: '2026-10-01',
        endDate: '2026-10-31',
      });
    });

    it('computes last_3_months correctly across year boundary', () => {
      const febNow = new Date('2026-02-15T12:00:00Z');
      const range = computeReportDateRange('last_3_months', { now: febNow });
      expect(range).toEqual({
        startDate: '2025-12-01',
        endDate: '2026-02-28',
      });
    });

    it('computes last_6_months correctly', () => {
      const range = computeReportDateRange('last_6_months', { now: fixedNow });
      expect(range).toEqual({
        startDate: '2026-06-01',
        endDate: '2026-11-30',
      });
    });

    it('computes this_year and last_year correctly', () => {
      expect(computeReportDateRange('this_year', { now: fixedNow })).toEqual({
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(computeReportDateRange('last_year', { now: fixedNow })).toEqual({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });
    });

    it('validates custom preset arguments', () => {
      expect(
        computeReportDateRange('custom', {
          customStart: '2026-03-01',
          customEnd: '2026-03-15',
        }),
      ).toEqual({
        startDate: '2026-03-01',
        endDate: '2026-03-15',
      });

      expect(() => computeReportDateRange('custom', {})).toThrow(
        'customStart and customEnd are required',
      );
      expect(() =>
        computeReportDateRange('custom', {
          customStart: '2026-03-15',
          customEnd: '2026-03-01',
        }),
      ).toThrow('customStart must be less than or equal to customEnd');
    });

    it('throws for unknown preset', () => {
      expect(() => computeReportDateRange('invalid_preset')).toThrow('Unknown report preset');
    });
  });

  describe('computePreviousComparisonRange', () => {
    it('computes previous month for this_month', () => {
      const prev = computePreviousComparisonRange('2026-11-01', '2026-11-30', 'this_month');
      expect(prev).toEqual({
        startDate: '2026-10-01',
        endDate: '2026-10-31',
      });
    });

    it('computes previous year for this_year', () => {
      const prev = computePreviousComparisonRange('2026-01-01', '2026-12-31', 'this_year');
      expect(prev).toEqual({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });
    });

    it('computes previous window of equal duration for custom range', () => {
      const prev = computePreviousComparisonRange('2026-03-11', '2026-03-20', 'custom');
      // 10 days duration: previous window is 2026-03-01 to 2026-03-10
      expect(prev).toEqual({
        startDate: '2026-03-01',
        endDate: '2026-03-10',
      });
    });
  });

  describe('sanitizeCsvCell & formatCsvRow', () => {
    it('neutralizes formula injection characters (=, +, -, @, tab, return)', () => {
      expect(sanitizeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
      expect(sanitizeCsvCell('+12345')).toBe("'+12345");
      expect(sanitizeCsvCell('-500')).toBe("'-500");
      expect(sanitizeCsvCell('@special')).toBe("'@special");
      expect(sanitizeCsvCell('\tindented')).toBe("'\tindented");
      expect(sanitizeCsvCell('\rcarriage')).toBe('"\'\rcarriage"');
    });

    it('handles normal strings, numbers, null, and undefined', () => {
      expect(sanitizeCsvCell(null)).toBe('');
      expect(sanitizeCsvCell(undefined)).toBe('');
      expect(sanitizeCsvCell('Grocery Shopping')).toBe('Grocery Shopping');
      expect(sanitizeCsvCell(2500)).toBe('2500');
    });

    it('escapes quotes and wraps in quotes when containing commas or newlines', () => {
      expect(sanitizeCsvCell('Coffee, Tea & Snacks')).toBe('"Coffee, Tea & Snacks"');
      expect(sanitizeCsvCell('He said "Hello"')).toBe('"He said ""Hello"""');
      expect(sanitizeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    });

    it('formats a full CSV row properly', () => {
      const row = formatCsvRow(['2026-11-15', 'Salary', '=1000', 'Tech, Inc.']);
      expect(row).toBe('2026-11-15,Salary,\'=1000,"Tech, Inc."');
    });
  });

  describe('calculateReportSummary & Mathematical Invariants', () => {
    const mockAccounts = [
      { id: 'acc1', name: 'Checking Account', type: 'Checking', balance: 500000 },
      { id: 'acc2', name: 'Savings Account', type: 'Savings', balance: 1200000 },
    ];

    const mockBudgets = [
      { id: 'bud1', categoryId: 'cat1', name: 'Food & Dining', limit: 20000 },
      { id: 'bud2', categoryId: 'cat2', name: 'Utilities', limit: 15000 },
    ];

    const mockTransactions = [
      {
        id: 'tx1',
        type: 'income',
        amount: 80000,
        categoryId: 'cat_inc',
        categoryName: 'Salary',
        accountId: 'acc1',
        date: '2026-11-05',
      },
      {
        id: 'tx2',
        type: 'expense',
        amount: 12000,
        categoryId: 'cat1',
        categoryName: 'Food & Dining',
        accountId: 'acc1',
        date: '2026-11-08',
      },
      {
        id: 'tx3',
        type: 'expense',
        amount: 8000,
        categoryId: 'cat1',
        categoryName: 'Food & Dining',
        accountId: 'acc1',
        date: '2026-11-12',
      },
      {
        id: 'tx4',
        type: 'expense',
        amount: 5000,
        categoryId: 'cat2',
        categoryName: 'Utilities',
        accountId: 'acc1',
        date: '2026-11-14',
      },
      {
        id: 'tx5',
        type: 'transfer',
        amount: 25000,
        accountId: 'acc1',
        toAccountId: 'acc2',
        date: '2026-11-10',
      },
    ];

    const mockPreviousTransactions = [
      { type: 'income', amount: 75000 },
      { type: 'expense', amount: 30000 },
    ];

    it('enforces that report totals equal the sum of underlying transactions', () => {
      const report = calculateReportSummary({
        transactions: mockTransactions,
        accounts: mockAccounts,
        budgets: mockBudgets,
        previousTransactions: mockPreviousTransactions,
      });

      // Sum checks
      const expectedIncome = 80000;
      const expectedExpense = 12000 + 8000 + 5000; // 25000
      const expectedNetSavings = expectedIncome - expectedExpense; // 55000

      expect(report.totals.income).toBe(expectedIncome);
      expect(report.totals.expense).toBe(expectedExpense);
      expect(report.totals.netSavings).toBe(expectedNetSavings);
      // Savings rate: (55000 / 80000) * 100 = 68.75 -> 68.8%
      expect(report.totals.savingsRate).toBe(68.8);

      // Verify category breakdown sums equal totalExpense
      const categorySum = report.categoryBreakdown.reduce((sum, c) => sum + c.amount, 0);
      expect(categorySum).toBe(report.totals.expense);

      // Verify income breakdown sums equal totalIncome
      const incomeSum = report.incomeBreakdown.reduce((sum, c) => sum + c.amount, 0);
      expect(incomeSum).toBe(report.totals.income);
    });

    it('correctly aggregates category breakdown and highest spending category', () => {
      const report = calculateReportSummary({
        transactions: mockTransactions,
        accounts: mockAccounts,
        budgets: mockBudgets,
      });

      expect(report.categoryBreakdown).toHaveLength(2);
      expect(report.categoryBreakdown[0].categoryName).toBe('Food & Dining');
      expect(report.categoryBreakdown[0].amount).toBe(20000);
      expect(report.categoryBreakdown[0].percentage).toBe(80); // 20000 / 25000 = 80%
      expect(report.categoryBreakdown[0].count).toBe(2);

      expect(report.highestSpendingCategory.categoryName).toBe('Food & Dining');
      expect(report.highestSpendingMonth).toBe('2026-11');
    });

    it('correctly calculates budget performance and status', () => {
      const report = calculateReportSummary({
        transactions: mockTransactions,
        accounts: mockAccounts,
        budgets: mockBudgets,
      });

      const foodBudget = report.budgetPerformance.find((b) => b.name === 'Food & Dining');
      expect(foodBudget.limit).toBe(20000);
      expect(foodBudget.spent).toBe(20000);
      expect(foodBudget.remaining).toBe(0);
      expect(foodBudget.utilizationPercent).toBe(100);
      expect(foodBudget.status).toBe('warning'); // >= 80%

      const utilBudget = report.budgetPerformance.find((b) => b.name === 'Utilities');
      expect(utilBudget.limit).toBe(15000);
      expect(utilBudget.spent).toBe(5000);
      expect(utilBudget.remaining).toBe(10000);
      expect(utilBudget.utilizationPercent).toBe(33.3);
      expect(utilBudget.status).toBe('under');
    });

    it('correctly calculates period comparison deltas and percentages', () => {
      const report = calculateReportSummary({
        transactions: mockTransactions,
        previousTransactions: mockPreviousTransactions,
      });

      // Current: income 80000, expense 25000, net 55000
      // Previous: income 75000, expense 30000, net 45000
      expect(report.comparison.delta.income).toBe(5000);
      expect(report.comparison.delta.expense).toBe(-5000);
      expect(report.comparison.delta.netSavings).toBe(10000);

      // (5000 / 75000) * 100 = 6.67% -> 6.7%
      expect(report.comparison.percentageChange.income).toBe(6.7);
      // (-5000 / 30000) * 100 = -16.67% -> -16.7%
      expect(report.comparison.percentageChange.expense).toBe(-16.7);
    });

    it('handles zero income and negative savings gracefully', () => {
      const onlyExpense = [{ type: 'expense', amount: 15000, date: '2026-11-01' }];
      const report = calculateReportSummary({ transactions: onlyExpense });
      expect(report.totals.income).toBe(0);
      expect(report.totals.expense).toBe(15000);
      expect(report.totals.netSavings).toBe(-15000);
      expect(report.totals.savingsRate).toBe(0);
    });
  });
});
