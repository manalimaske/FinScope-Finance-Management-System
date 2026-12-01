import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { createCategoryService } from '../../src/services/category.service.js';
import {
  calculateDeltaPercentage,
  computePeriodDates,
  createDashboardService,
} from '../../src/services/dashboard.service.js';
import { createFinancialAccountService } from '../../src/services/financialAccount.service.js';

describe('Dashboard Service', () => {
  let dashboardService;
  let user1;
  let user2;
  let bankAccount;
  let creditCard;
  let foodCategory;
  let salaryCategory;

  const fixedNow = new Date('2026-03-20T12:00:00.000Z');

  beforeAll(async () => {
    await connectTestDb();

    const financialAccountService = createFinancialAccountService();
    const categoryService = createCategoryService();
    dashboardService = createDashboardService({
      financialAccountService,
      categoryService,
    });

    user1 = await createUser({ email: 'dash_user1@example.com' });
    user2 = await createUser({ email: 'dash_user2@example.com' });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Transaction.deleteMany({});
    await Account.deleteMany({});
    await Category.deleteMany({});

    bankAccount = await Account.create({
      userId: user1._id,
      name: 'Main Checking',
      type: 'Bank',
      openingBalance: 100000, // 1,000.00
    });

    creditCard = await Account.create({
      userId: user1._id,
      name: 'Credit Card',
      type: 'Credit Card',
      openingBalance: 0,
    });

    foodCategory = await Category.create({
      userId: user1._id,
      name: 'Groceries',
      type: 'expense',
      icon: 'shopping-bag',
      color: '#10B981',
    });

    salaryCategory = await Category.create({
      userId: user1._id,
      name: 'Salary',
      type: 'income',
      icon: 'briefcase',
      color: '#3B82F6',
    });
  });

  describe('helper calculations', () => {
    test('calculateDeltaPercentage handles normal, zero, and edge cases', () => {
      expect(calculateDeltaPercentage(150, 100)).toBe(50);
      expect(calculateDeltaPercentage(80, 100)).toBe(-20);
      expect(calculateDeltaPercentage(100, 0)).toBe(100);
      expect(calculateDeltaPercentage(0, 0)).toBe(0);
      expect(calculateDeltaPercentage(-50, 0)).toBe(-100);
    });

    test('computePeriodDates computes correct start, end, and prior period boundaries', () => {
      const datesThisMonth = computePeriodDates('this-month', null, null, fixedNow);
      expect(datesThisMonth.start.toISOString()).toBe('2026-03-01T00:00:00.000Z');
      expect(datesThisMonth.end.toISOString()).toBe('2026-03-31T23:59:59.999Z');
      expect(datesThisMonth.prevStart.toISOString()).toBe('2026-02-01T00:00:00.000Z');
      expect(datesThisMonth.prevEnd.toISOString()).toBe('2026-02-28T23:59:59.999Z');

      const datesLastMonth = computePeriodDates('last-month', null, null, fixedNow);
      expect(datesLastMonth.start.toISOString()).toBe('2026-02-01T00:00:00.000Z');
      expect(datesLastMonth.end.toISOString()).toBe('2026-02-28T23:59:59.999Z');

      const datesCustom = computePeriodDates('custom', '2026-03-10', '2026-03-15', fixedNow);
      expect(datesCustom.start.toISOString()).toBe('2026-03-10T00:00:00.000Z');
      expect(datesCustom.end.toISOString()).toBe('2026-03-15T23:59:59.999Z');
    });
  });

  describe('getDashboardSummary', () => {
    test('aggregates cash flow, deltas, category breakdown, and net worth', async () => {
      // Previous month transaction: Feb 15
      await Transaction.create({
        userId: user1._id,
        type: 'income',
        amount: 300000, // 3,000.00
        accountId: bankAccount._id,
        categoryId: salaryCategory._id,
        date: new Date('2026-02-15T10:00:00.000Z'),
        description: 'Feb Salary',
      });

      // Current month transactions: March
      await Transaction.create([
        {
          userId: user1._id,
          type: 'income',
          amount: 500000, // 5,000.00
          accountId: bankAccount._id,
          categoryId: salaryCategory._id,
          date: new Date('2026-03-01T10:00:00.000Z'),
          description: 'March Salary',
        },
        {
          userId: user1._id,
          type: 'expense',
          amount: 100000, // 1,000.00
          accountId: bankAccount._id,
          categoryId: foodCategory._id,
          date: new Date('2026-03-05T12:00:00.000Z'),
          description: 'Supermarket Groceries',
        },
        {
          userId: user1._id,
          type: 'refund',
          amount: 20000, // 200.00 refund on groceries
          accountId: bankAccount._id,
          categoryId: foodCategory._id,
          date: new Date('2026-03-07T12:00:00.000Z'),
          description: 'Grocery Item Refund',
        },
        {
          userId: user1._id,
          type: 'expense',
          amount: 50000, // 500.00 on credit card
          accountId: creditCard._id,
          categoryId: foodCategory._id,
          date: new Date('2026-03-10T15:00:00.000Z'),
          description: 'Restaurant Dinner',
        },
      ]);

      // Seed another user's transaction to test isolation
      await Transaction.create({
        userId: user2._id,
        type: 'income',
        amount: 9999999,
        accountId: bankAccount._id,
        date: new Date('2026-03-01T10:00:00.000Z'),
        description: 'User 2 Secret Income',
      });

      const summary = await dashboardService.getDashboardSummary(
        user1._id,
        { period: 'this-month' },
        { now: fixedNow },
      );

      // Verify Metrics
      expect(summary.period).toBe('this-month');
      expect(summary.metrics.income.current).toBe(500000);
      expect(summary.metrics.income.previous).toBe(300000);
      expect(summary.metrics.income.deltaPercentage).toBe(66.7); // (500000 - 300000) / 300000 * 100 = 66.7%

      // Net expense = (100000 - 20000) + 50000 = 130000
      expect(summary.metrics.expenses.current).toBe(130000);
      expect(summary.metrics.netCashFlow.current).toBe(500000 - 130000); // 370000

      // Total balance / net worth across accounts:
      // Bank opening (100,000) + Feb salary (300,000) + March salary (500,000) + refund (20,000) - grocery (100,000) = 820,000
      // Credit card opening (0) - dinner (50,000) = -50,000
      // Net worth = 820,000 + (-50,000) = 770,000
      expect(summary.metrics.totalBalance).toBe(770000);
      expect(summary.metrics.totalAssets).toBe(820000);
      expect(summary.metrics.totalLiabilities).toBe(50000);

      // Category breakdown
      expect(summary.categoryBreakdown.length).toBeGreaterThanOrEqual(1);
      const foodItem = summary.categoryBreakdown.find((c) => c.name === 'Groceries');
      expect(foodItem).toBeDefined();
      expect(foodItem.total).toBe(130000);
      expect(foodItem.percentage).toBe(100);

      // Monthly history has 6 months
      expect(summary.monthlyHistory).toHaveLength(6);
      const marchHistory = summary.monthlyHistory.find((m) => m.month === '2026-03');
      expect(marchHistory.income).toBe(500000);
      expect(marchHistory.expenses).toBe(130000);

      // Spending trend
      expect(summary.spendingTrend.length).toBeGreaterThanOrEqual(2);

      // Recent transactions
      expect(summary.recentTransactions.length).toBeLessThanOrEqual(5);
      expect(summary.recentTransactions[0].description).toBe('Restaurant Dinner');

      // User 2's data is never included
      expect(summary.recentTransactions.some((t) => t.description.includes('User 2'))).toBe(false);
    });
  });
});
