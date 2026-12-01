import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Budget } from '../../src/models/Budget.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { createBudgetService } from '../../src/services/budget.service.js';

describe('Budget Service Unit Tests', () => {
  let budgetService;
  let user1;
  let user2;
  let account;
  let foodCat;
  let transportCat;
  let salaryCat;

  beforeAll(async () => {
    await connectTestDb();
    budgetService = createBudgetService();

    user1 = await createUser({
      email: 'budget_user1@example.com',
      preferences: {
        budgetStartDay: 1,
        timezone: 'UTC',
      },
    });

    user2 = await createUser({
      email: 'budget_user2@example.com',
      preferences: {
        budgetStartDay: 15,
        timezone: 'UTC',
      },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Budget.deleteMany({});
    await Transaction.deleteMany({});
    await Category.deleteMany({});
    await Account.deleteMany({});

    account = await Account.create({
      userId: user1._id,
      name: 'Main Checking',
      type: 'Bank',
      openingBalance: 1000000,
    });

    foodCat = await Category.create({
      userId: user1._id,
      name: 'Food',
      type: 'expense',
      icon: 'utensils',
      color: '#EF4444',
    });

    transportCat = await Category.create({
      userId: user1._id,
      name: 'Transport',
      type: 'expense',
      icon: 'car',
      color: '#3B82F6',
    });

    salaryCat = await Category.create({
      userId: user1._id,
      name: 'Salary',
      type: 'income',
      icon: 'wallet',
      color: '#10B981',
    });
  });

  describe('createBudget', () => {
    test('creates a budget for the current period based on user budgetStartDay', async () => {
      const budget = await budgetService.createBudget(user1._id, {
        overallLimit: 5000000, // 50,000 INR in paise
        categoryLimits: [
          { categoryId: foodCat._id.toString(), limit: 2000000 },
          { categoryId: transportCat._id.toString(), limit: 1000000 },
        ],
      });

      expect(budget).toBeDefined();
      expect(budget.overallLimit).toBe(5000000);
      expect(budget.categoryLimits).toHaveLength(2);
      expect(budget.categoryLimits[0].limit).toBe(2000000);
      expect(budget.overallSpent).toBe(0);
      expect(budget.overallRemaining).toBe(5000000);
      expect(budget.overallUtilization).toBe(0);
    });

    test('rejects overlapping budget periods with 409 conflict', async () => {
      await budgetService.createBudget(user1._id, {
        periodStart: '2026-03-01T00:00:00.000Z',
        periodEnd: '2026-04-01T00:00:00.000Z',
        overallLimit: 3000000,
      });

      await expect(
        budgetService.createBudget(user1._id, {
          periodStart: '2026-03-15T00:00:00.000Z',
          periodEnd: '2026-04-15T00:00:00.000Z',
          overallLimit: 4000000,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'BUDGET_PERIOD_CONFLICT',
      });
    });

    test('rejects budget when sum of category limits exceeds overall limit', async () => {
      await expect(
        budgetService.createBudget(user1._id, {
          overallLimit: 2000000,
          categoryLimits: [
            { categoryId: foodCat._id.toString(), limit: 1500000 },
            { categoryId: transportCat._id.toString(), limit: 1000000 },
          ],
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'CATEGORY_LIMITS_EXCEED_OVERALL',
      });
    });

    test('rejects budget if category is an income category', async () => {
      await expect(
        budgetService.createBudget(user1._id, {
          overallLimit: 2000000,
          categoryLimits: [{ categoryId: salaryCat._id.toString(), limit: 1000000 }],
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'CATEGORY_TYPE_MISMATCH',
      });
    });

    test('rejects budget if category belongs to another user', async () => {
      const otherCat = await Category.create({
        userId: user2._id,
        name: 'Other User Cat',
        type: 'expense',
        icon: 'tag',
        color: '#000000',
      });

      await expect(
        budgetService.createBudget(user1._id, {
          overallLimit: 2000000,
          categoryLimits: [{ categoryId: otherCat._id.toString(), limit: 1000000 }],
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_BUDGET_CATEGORY',
      });
    });
  });

  describe('spending calculations and alert thresholds', () => {
    test('computes spent as expenses minus refunds and triggers alert thresholds', async () => {
      const periodStart = new Date('2026-05-01T00:00:00.000Z');
      const periodEnd = new Date('2026-06-01T00:00:00.000Z');

      const budget = await budgetService.createBudget(user1._id, {
        periodStart: periodStart.toISOString(),
        periodEnd: periodEnd.toISOString(),
        overallLimit: 100000, // 1,000 INR
        categoryLimits: [{ categoryId: foodCat._id.toString(), limit: 60000 }],
      });

      // Initially 0 spent, no alerts
      expect(budget.overallSpent).toBe(0);
      expect(budget.triggeredAlerts).toHaveLength(0);

      // Add expense of 350 INR (35,000 paise) for food -> 58.3% of food limit, 35% of overall
      await Transaction.create({
        userId: user1._id,
        accountId: account._id,
        categoryId: foodCat._id,
        type: 'expense',
        amount: 35000,
        date: new Date('2026-05-10T12:00:00.000Z'),
        description: 'Groceries',
      });

      await budgetService.recalculateAlertsForDate(user1._id, new Date('2026-05-10T12:00:00.000Z'));

      let updated = await budgetService.getBudgetById(user1._id, budget.id);
      expect(updated.overallSpent).toBe(35000);
      expect(updated.categoryLimits[0].spent).toBe(35000);
      expect(updated.categoryLimits[0].utilization).toBe(58.3);
      // Food crossed 50% threshold
      expect(updated.triggeredAlerts).toHaveLength(1);
      expect(updated.triggeredAlerts[0].threshold).toBe(50);
      expect(updated.triggeredAlerts[0].categoryId).toBe(foodCat._id.toString());

      // Add refund of 100 INR (10,000 paise) -> net spent 25,000 paise (41.6% utilization)
      await Transaction.create({
        userId: user1._id,
        accountId: account._id,
        categoryId: foodCat._id,
        type: 'refund',
        amount: 10000,
        date: new Date('2026-05-12T12:00:00.000Z'),
        description: 'Returned item',
      });

      await budgetService.recalculateAlertsForDate(user1._id, new Date('2026-05-12T12:00:00.000Z'));
      updated = await budgetService.getBudgetById(user1._id, budget.id);
      expect(updated.overallSpent).toBe(25000);
      expect(updated.categoryLimits[0].spent).toBe(25000);
      expect(updated.categoryLimits[0].utilization).toBe(41.7);
      // Alert 50 already fired once; it remains recorded
      expect(updated.triggeredAlerts).toHaveLength(1);

      // Push spending over 100% (exceeded)
      await Transaction.create({
        userId: user1._id,
        accountId: account._id,
        categoryId: foodCat._id,
        type: 'expense',
        amount: 80000, // now food spent is 25,000 + 80,000 = 105,000 (> 60,000 limit, overall 105,000 > 100,000)
        date: new Date('2026-05-15T12:00:00.000Z'),
        description: 'Expensive Dinner',
      });

      await budgetService.recalculateAlertsForDate(user1._id, new Date('2026-05-15T12:00:00.000Z'));
      updated = await budgetService.getBudgetById(user1._id, budget.id);

      expect(updated.overallSpent).toBe(105000);
      expect(updated.overallRemaining).toBe(-5000);
      expect(updated.overallUtilization).toBe(105);

      // Check all thresholds fired: 50, 75, 90, 100, 101 for food and overall
      const foodAlerts = updated.triggeredAlerts.filter(
        (a) => a.categoryId === foodCat._id.toString(),
      );
      expect(foodAlerts.map((a) => a.threshold)).toEqual(
        expect.arrayContaining([50, 75, 90, 100, 101]),
      );

      const overallAlerts = updated.triggeredAlerts.filter((a) => a.categoryId === null);
      expect(overallAlerts.map((a) => a.threshold)).toEqual(
        expect.arrayContaining([50, 75, 90, 100, 101]),
      );

      // Subsequent recalculation does not duplicate alerts
      await budgetService.recalculateAlertsForDate(user1._id, new Date('2026-05-15T12:00:00.000Z'));
      const doubleChecked = await budgetService.getBudgetById(user1._id, budget.id);
      expect(doubleChecked.triggeredAlerts.length).toBe(updated.triggeredAlerts.length);
    });
  });

  describe('carry-forward calculation', () => {
    test('adds unspent amount from previous period to next period category limit when carryForward is true', async () => {
      // Period 1: Jan 2026
      await budgetService.createBudget(user1._id, {
        periodStart: '2026-01-01T00:00:00.000Z',
        periodEnd: '2026-02-01T00:00:00.000Z',
        overallLimit: 200000,
        categoryLimits: [
          {
            categoryId: foodCat._id.toString(),
            limit: 100000, // 1,000 INR
            carryForward: true,
          },
        ],
      });

      // Spend 600 INR in Period 1 (400 INR unspent)
      await Transaction.create({
        userId: user1._id,
        accountId: account._id,
        categoryId: foodCat._id,
        type: 'expense',
        amount: 60000,
        date: new Date('2026-01-15T10:00:00.000Z'),
        description: 'Jan Groceries',
      });

      // Period 2: Feb 2026
      const period2Budget = await budgetService.createBudget(user1._id, {
        periodStart: '2026-02-01T00:00:00.000Z',
        periodEnd: '2026-03-01T00:00:00.000Z',
        overallLimit: 200000,
        categoryLimits: [
          {
            categoryId: foodCat._id.toString(),
            limit: 100000,
            carryForward: true,
          },
        ],
      });

      expect(period2Budget.categoryLimits[0].limit).toBe(100000);
      expect(period2Budget.categoryLimits[0].carryForwardAmount).toBe(40000);
      expect(period2Budget.categoryLimits[0].effectiveLimit).toBe(140000);
    });

    test('carries forward 0 when previous period category was overspent', async () => {
      // Period 1
      await budgetService.createBudget(user1._id, {
        periodStart: '2026-06-01T00:00:00.000Z',
        periodEnd: '2026-07-01T00:00:00.000Z',
        overallLimit: 200000,
        categoryLimits: [
          {
            categoryId: foodCat._id.toString(),
            limit: 50000,
            carryForward: true,
          },
        ],
      });

      // Overspend in period 1: 70,000 paise spent
      await Transaction.create({
        userId: user1._id,
        accountId: account._id,
        categoryId: foodCat._id,
        type: 'expense',
        amount: 70000,
        date: new Date('2026-06-15T10:00:00.000Z'),
        description: 'Excessive food',
      });

      // Period 2
      const period2Budget = await budgetService.createBudget(user1._id, {
        periodStart: '2026-07-01T00:00:00.000Z',
        periodEnd: '2026-08-01T00:00:00.000Z',
        overallLimit: 200000,
        categoryLimits: [
          {
            categoryId: foodCat._id.toString(),
            limit: 50000,
            carryForward: true,
          },
        ],
      });

      expect(period2Budget.categoryLimits[0].carryForwardAmount).toBe(0);
      expect(period2Budget.categoryLimits[0].effectiveLimit).toBe(50000);
    });
  });

  describe('CRUD and updates', () => {
    test('updates budget overall limit and category limits, revalidating sums', async () => {
      const budget = await budgetService.createBudget(user1._id, {
        periodStart: '2026-08-01T00:00:00.000Z',
        periodEnd: '2026-09-01T00:00:00.000Z',
        overallLimit: 500000,
        categoryLimits: [{ categoryId: foodCat._id.toString(), limit: 200000 }],
      });

      const updated = await budgetService.updateBudget(user1._id, budget.id, {
        overallLimit: 600000,
        categoryLimits: [
          { categoryId: foodCat._id.toString(), limit: 300000 },
          { categoryId: transportCat._id.toString(), limit: 200000 },
        ],
      });

      expect(updated.overallLimit).toBe(600000);
      expect(updated.categoryLimits).toHaveLength(2);

      // Invalid update where category sum exceeds overall limit
      await expect(
        budgetService.updateBudget(user1._id, budget.id, {
          overallLimit: 400000, // existing category limits sum = 500,000 > 400,000
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'CATEGORY_LIMITS_EXCEED_OVERALL',
      });
    });

    test('deletes a budget successfully', async () => {
      const budget = await budgetService.createBudget(user1._id, {
        periodStart: '2026-09-01T00:00:00.000Z',
        periodEnd: '2026-10-01T00:00:00.000Z',
        overallLimit: 500000,
      });

      const res = await budgetService.deleteBudget(user1._id, budget.id);
      expect(res.id).toBe(budget.id);

      await expect(budgetService.getBudgetById(user1._id, budget.id)).rejects.toMatchObject({
        statusCode: 404,
        code: 'BUDGET_NOT_FOUND',
      });
    });
  });
});
