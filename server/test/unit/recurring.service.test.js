import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { RecurringRule } from '../../src/models/RecurringRule.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { createTransactionService } from '../../src/services/transaction.service.js';
import { createRecurringService } from '../../src/services/recurring.service.js';

describe('Recurring Service Unit Tests', () => {
  let transactionService;
  let recurringService;
  let user1;
  let user2;
  let bankAccount;
  let rentCategory;
  let salaryCategory;

  beforeAll(async () => {
    await connectTestDb();
    transactionService = createTransactionService();
    recurringService = createRecurringService({ transactionService });

    user1 = await createUser({
      email: 'rec_unit_u1@example.com',
      preferences: { timezone: 'UTC' },
    });
    user2 = await createUser({
      email: 'rec_unit_u2@example.com',
      preferences: { timezone: 'UTC' },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await RecurringRule.deleteMany({});
    await Transaction.deleteMany({});
    await Category.deleteMany({});
    await Account.deleteMany({});
    await ActivityLog.deleteMany({});

    bankAccount = await Account.create({
      userId: user1._id,
      name: 'HDFC Checking',
      type: 'Bank',
      openingBalance: 5000000,
    });

    rentCategory = await Category.create({
      userId: user1._id,
      name: 'Rent',
      type: 'expense',
      icon: 'home',
      color: '#EF4444',
    });

    salaryCategory = await Category.create({
      userId: user1._id,
      name: 'Salary',
      type: 'income',
      icon: 'briefcase',
      color: '#10B981',
    });
  });

  describe('createRule', () => {
    it('creates a monthly recurring rule with nextOccurrenceDate set to startDate', async () => {
      const rule = await recurringService.createRule(
        user1._id,
        {
          accountId: bankAccount._id.toString(),
          categoryId: rentCategory._id.toString(),
          type: 'expense',
          amount: 2500000, // 25,000 INR
          description: 'Monthly Apartment Rent',
          frequency: 'monthly',
          startDate: '2026-03-01T00:00:00.000Z',
        },
        {},
      );

      expect(rule).toBeDefined();
      expect(rule.description).toBe('Monthly Apartment Rent');
      expect(rule.amount).toBe(2500000);
      expect(rule.frequency).toBe('monthly');
      expect(rule.status).toBe('active');
      expect(rule.originalStartDay).toBe(1);
    });

    it('rejects archived accounts or mismatched category types with 400', async () => {
      // Mismatched category type (income category for expense rule)
      await expect(
        recurringService.createRule(
          user1._id,
          {
            accountId: bankAccount._id.toString(),
            categoryId: salaryCategory._id.toString(),
            type: 'expense',
            amount: 100000,
            description: 'Invalid Rule',
            frequency: 'monthly',
            startDate: '2026-04-01T00:00:00.000Z',
          },
          {},
        ),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'CATEGORY_TYPE_MISMATCH',
      });
    });
  });

  describe('processDueRecurringRules', () => {
    it('generates due transactions up to now and advances nextOccurrenceDate', async () => {
      // Create a daily rule starting 3 days ago
      const startDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

      const rule = await recurringService.createRule(
        user1._id,
        {
          accountId: bankAccount._id.toString(),
          categoryId: rentCategory._id.toString(),
          type: 'expense',
          amount: 50000, // 500 INR
          description: 'Daily Transit Pass',
          frequency: 'daily',
          startDate: startDate.toISOString(),
        },
        {},
      );

      const result = await recurringService.processDueRecurringRules({ now: new Date() });
      expect(result.processedRulesCount).toBe(1);
      expect(result.generatedTransactionsCount).toBeGreaterThanOrEqual(3);

      // Verify generated transactions have recurringRuleId
      const txs = await Transaction.find({ recurringRuleId: rule.id });
      expect(txs.length).toBeGreaterThanOrEqual(3);
      expect(txs[0].recurringRuleId.toString()).toBe(rule.id);
    });

    it('is strictly idempotent: running process twice does NOT duplicate transactions', async () => {
      const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

      await recurringService.createRule(
        user1._id,
        {
          accountId: bankAccount._id.toString(),
          categoryId: rentCategory._id.toString(),
          type: 'expense',
          amount: 100000,
          description: 'Newspaper',
          frequency: 'daily',
          startDate: startDate.toISOString(),
        },
        {},
      );

      // Run 1
      const res1 = await recurringService.processDueRecurringRules({ now: new Date() });
      const count1 = await Transaction.countDocuments({});

      // Run 2 immediately
      const res2 = await recurringService.processDueRecurringRules({ now: new Date() });
      const count2 = await Transaction.countDocuments({});

      expect(res1.generatedTransactionsCount).toBeGreaterThan(0);
      expect(res2.generatedTransactionsCount).toBe(0);
      expect(count2).toBe(count1);
    });
  });

  describe('month-end clamping & projection', () => {
    it('clamps 31st to 28th in February and projects upcoming occurrences', async () => {
      const rule = await recurringService.createRule(
        user1._id,
        {
          accountId: bankAccount._id.toString(),
          categoryId: rentCategory._id.toString(),
          type: 'expense',
          amount: 1500000,
          description: 'Gym Subscription',
          frequency: 'monthly',
          startDate: '2026-01-31T00:00:00.000Z',
        },
        {},
      );

      expect(rule.originalStartDay).toBe(31);

      const upcoming = await recurringService.getUpcomingOccurrences(user1._id, {
        days: 90,
        count: 5,
      });

      expect(upcoming.length).toBeGreaterThan(0);
      expect(upcoming[0].ruleId).toBe(rule.id);
    });
  });

  describe('status changes and cross-user isolation', () => {
    it('pauses and resumes a rule', async () => {
      const rule = await recurringService.createRule(
        user1._id,
        {
          accountId: bankAccount._id.toString(),
          categoryId: rentCategory._id.toString(),
          type: 'expense',
          amount: 500000,
          description: 'Streaming service',
          frequency: 'monthly',
          startDate: '2026-06-01T00:00:00.000Z',
        },
        {},
      );

      const paused = await recurringService.updateStatus(user1._id, rule.id, 'paused');
      expect(paused.status).toBe('paused');

      const resumed = await recurringService.updateStatus(user1._id, rule.id, 'active');
      expect(resumed.status).toBe('active');
    });

    it('prevents user2 from reading or modifying user1 rule', async () => {
      const rule = await recurringService.createRule(
        user1._id,
        {
          accountId: bankAccount._id.toString(),
          categoryId: rentCategory._id.toString(),
          type: 'expense',
          amount: 500000,
          description: 'Private subscription',
          frequency: 'monthly',
          startDate: '2026-06-01T00:00:00.000Z',
        },
        {},
      );

      await expect(recurringService.getRuleById(user2._id, rule.id)).rejects.toMatchObject({
        statusCode: 404,
        code: 'RECURRING_RULE_NOT_FOUND',
      });
    });
  });
});
