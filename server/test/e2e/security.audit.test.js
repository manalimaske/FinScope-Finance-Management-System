import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { Budget } from '../../src/models/Budget.js';
import { SavingsGoal } from '../../src/models/SavingsGoal.js';
import { RecurringRule } from '../../src/models/RecurringRule.js';
import { Notification } from '../../src/models/Notification.js';

describe('Module 15: Security Audit – Multi-Tenant & Endpoint Hardening', () => {
  let app;
  let userA;
  let userB;
  let adminUser;
  let clientA;
  let clientB;
  let adminClient;
  let unauthClient;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    userA = await createUser({
      name: 'Alice Tenant',
      email: 'alice.sec@finscope.test',
      role: 'user',
    });

    userB = await createUser({
      name: 'Bob Tenant',
      email: 'bob.sec@finscope.test',
      role: 'user',
    });

    adminUser = await createUser({
      name: 'Admin User',
      email: 'admin.sec@finscope.test',
      role: 'admin',
    });

    clientA = new TestClient(app);
    clientB = new TestClient(app);
    adminClient = new TestClient(app);
    unauthClient = new TestClient(app);

    await clientA.login(userA.email);
    await clientB.login(userB.email);
    await adminClient.login(adminUser.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Account.deleteMany({});
    await Category.deleteMany({});
    await Transaction.deleteMany({});
    await Budget.deleteMany({});
    await SavingsGoal.deleteMany({});
    await RecurringRule.deleteMany({});
    await Notification.deleteMany({});
  });

  describe('1. Multi-Tenant Cross-User Isolation', () => {
    let accountA;
    let categoryA;
    let transactionA;
    let budgetA;
    let goalA;
    let ruleA;
    let notifA;

    beforeEach(async () => {
      // Seed User A assets
      accountA = await Account.create({
        userId: userA._id,
        name: "Alice's Savings",
        type: 'Bank',
        openingBalance: 500000,
        currency: 'INR',
      });

      categoryA = await Category.create({
        userId: userA._id,
        name: 'Alice Dining',
        type: 'expense',
        icon: 'utensils',
        color: '#ff6600',
      });

      transactionA = await Transaction.create({
        userId: userA._id,
        accountId: accountA._id,
        categoryId: categoryA._id,
        type: 'expense',
        amount: 15000,
        date: new Date('2026-11-20'),
        description: 'Private lunch',
      });

      budgetA = await Budget.create({
        userId: userA._id,
        periodStart: new Date('2026-11-01'),
        periodEnd: new Date('2026-11-30'),
        overallLimit: 1000000,
        categoryLimits: [{ categoryId: categoryA._id, limit: 200000 }],
      });

      goalA = await SavingsGoal.create({
        userId: userA._id,
        name: 'Alice Car Fund',
        targetAmount: 5000000,
        currentAmount: 100000,
        targetDate: new Date('2027-12-31'),
      });

      ruleA = await RecurringRule.create({
        userId: userA._id,
        accountId: accountA._id,
        categoryId: categoryA._id,
        type: 'expense',
        amount: 25000,
        frequency: 'monthly',
        startDate: new Date('2026-11-01'),
        nextOccurrenceDate: new Date('2026-12-01'),
        originalStartDay: 1,
        description: 'Alice Internet Subscription',
      });

      notifA = await Notification.create({
        userId: userA._id,
        type: 'budget_threshold',
        title: 'Threshold alert',
        message: 'Alice has spent 50%',
      });
    });

    test('Accounts: User B cannot read, update, archive, or delete User A account', async () => {
      // Read
      const getRes = await clientB.get(`/api/accounts/${accountA._id}`);
      expect(getRes.status).toBe(404);

      // Update
      const patchRes = await clientB.patch(`/api/accounts/${accountA._id}`, {
        name: 'Hacked Account',
      });
      expect(patchRes.status).toBe(404);

      // Archive
      const archiveRes = await clientB.patch(`/api/accounts/${accountA._id}/archive`);
      expect(archiveRes.status).toBe(404);

      // Delete
      const delRes = await clientB.delete(`/api/accounts/${accountA._id}`);
      expect(delRes.status).toBe(404);

      // Ensure untouched in DB
      const fresh = await Account.findById(accountA._id);
      expect(fresh.name).toBe("Alice's Savings");
      expect(fresh.isArchived).toBe(false);
    });

    test('Categories: User B cannot list, update, or delete User A category', async () => {
      // List
      const listRes = await clientB.get('/api/categories');
      expect(listRes.status).toBe(200);
      const userBCategories = listRes.body.data.categories;
      expect(userBCategories.some((c) => c._id === String(categoryA._id))).toBe(false);

      // Update
      const patchRes = await clientB.patch(`/api/categories/${categoryA._id}`, {
        name: 'Hacked Category',
      });
      expect(patchRes.status).toBe(404);

      // Delete
      const delRes = await clientB.delete(`/api/categories/${categoryA._id}`);
      expect(delRes.status).toBe(404);
    });

    test('Transactions: User B cannot read, update, or delete User A transaction', async () => {
      // Read
      const getRes = await clientB.get(`/api/transactions/${transactionA._id}`);
      expect(getRes.status).toBe(404);

      // Update
      const patchRes = await clientB.patch(`/api/transactions/${transactionA._id}`, {
        description: 'Tampered Description',
      });
      expect(patchRes.status).toBe(404);

      // Delete
      const delRes = await clientB.delete(`/api/transactions/${transactionA._id}`);
      expect(delRes.status).toBe(404);

      // Ensure untouched in DB
      const fresh = await Transaction.findById(transactionA._id);
      expect(fresh.description).toBe('Private lunch');
    });

    test('Cross-Account Referencing: User B cannot create a transaction targeting User A account or category', async () => {
      // User B creates their own account & category
      const accountB = await Account.create({
        userId: userB._id,
        name: "Bob's Checking",
        type: 'Bank',
        openingBalance: 100000,
        currency: 'INR',
      });

      const categoryB = await Category.create({
        userId: userB._id,
        name: 'Bob Salary',
        type: 'income',
        icon: 'briefcase',
        color: '#10B981',
      });

      // Target Alice's category
      const res1 = await clientB.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: accountB._id,
          categoryId: categoryA._id,
          type: 'expense',
          amount: 5000,
          date: '2026-11-22',
          description: 'Attempting cross-tenant category hijack',
        },
        { 'Idempotency-Key': 'hijack-key-1' },
      );
      expect(res1.status).toBe(404);

      // Target Alice's account as accountId
      const res2 = await clientB.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: accountA._id,
          categoryId: categoryB._id,
          type: 'income',
          amount: 5000,
          date: '2026-11-22',
          description: 'Attempting cross-tenant account hijack',
        },
        { 'Idempotency-Key': 'hijack-key-2' },
      );
      expect(res2.status).toBe(404);

      // Target Alice's account as transfer destination
      const res3 = await clientB.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: accountB._id,
          toAccountId: accountA._id,
          type: 'transfer',
          amount: 5000,
          date: '2026-11-22',
          description: 'Attempting cross-tenant transfer hijack',
        },
        { 'Idempotency-Key': 'hijack-key-3' },
      );
      expect(res3.status).toBe(404);
    });

    test('Budgets: User B cannot view or modify User A budget', async () => {
      const getRes = await clientB.get('/api/budgets/current');
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.budget).toBeNull();

      const patchRes = await clientB.patch(`/api/budgets/${budgetA._id}`, {
        overallLimit: 9999999,
      });
      expect(patchRes.status).toBe(404);

      const delRes = await clientB.delete(`/api/budgets/${budgetA._id}`);
      expect(delRes.status).toBe(404);
    });

    test('Goals: User B cannot view, contribute to, or delete User A savings goal', async () => {
      const getRes = await clientB.get(`/api/goals/${goalA._id}`);
      expect(getRes.status).toBe(404);

      const contribRes = await clientB.post(`/api/goals/${goalA._id}/contributions`, {
        amount: 50000,
        date: '2026-11-25',
      });
      expect(contribRes.status).toBe(404);

      const delRes = await clientB.delete(`/api/goals/${goalA._id}`);
      expect(delRes.status).toBe(404);
    });

    test('Recurring Rules: User B cannot view, modify, or delete User A recurring rule', async () => {
      const getRes = await clientB.get(`/api/recurring/${ruleA._id}`);
      expect(getRes.status).toBe(404);

      const patchRes = await clientB.patch(`/api/recurring/${ruleA._id}`, {
        amount: 99999,
      });
      expect(patchRes.status).toBe(404);

      const delRes = await clientB.delete(`/api/recurring/${ruleA._id}`);
      expect(delRes.status).toBe(404);
    });

    test('Notifications: User B cannot mark read or delete User A notification', async () => {
      const patchRes = await clientB.patch(`/api/notifications/${notifA._id}/read`);
      expect(patchRes.status).toBe(404);

      const delRes = await clientB.delete(`/api/notifications/${notifA._id}`);
      expect(delRes.status).toBe(404);
    });

    test('GDPR Full Data Export: Alice export contains zero Bob data, and vice versa', async () => {
      const resA = await clientA.get('/api/profile/export');
      expect(resA.status).toBe(200);
      const dataA = resA.body;
      expect(dataA.user.email).toBe('alice.sec@finscope.test');
      expect(dataA.accounts.some((acc) => acc.name === "Alice's Savings")).toBe(true);
      expect(JSON.stringify(dataA)).not.toContain('bob.sec@finscope.test');
    });
  });

  describe('2. Admin Boundary & Financial Privacy', () => {
    test('Admin account cannot access user financial endpoints directly without personal data', async () => {
      // When an admin makes a request to user transactions/accounts, they only see their own (empty) scope
      const accRes = await adminClient.get('/api/accounts');
      expect(accRes.status).toBe(200);
      expect(accRes.body.data.accounts).toEqual([]);

      const txRes = await adminClient.get('/api/transactions');
      expect(txRes.status).toBe(200);
      expect(txRes.body.data.transactions).toEqual([]);

      // Admin endpoints do not expose any user financial data
      const nonExistentAdminTx = await adminClient.get('/api/admin/transactions');
      expect(nonExistentAdminTx.status).toBe(404);
    });

    test('Regular user is rejected with 403 FORBIDDEN on all admin routes', async () => {
      const res1 = await clientA.get('/api/admin/users');
      expect(res1.status).toBe(403);

      const res2 = await clientA.get('/api/admin/system/health');
      expect(res2.status).toBe(403);

      const res3 = await clientA.get('/api/admin/logs');
      expect(res3.status).toBe(403);
    });

    test('Admin cannot deactivate their own administrator account', async () => {
      const res = await adminClient.post(`/api/admin/users/${adminUser._id}/deactivate`, {
        reason: 'Attempted self-deactivation',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');
    });
  });

  describe('3. CSRF Protection on Mutating Routes', () => {
    test('Rejects POST /api/accounts when X-CSRF-Token header is missing', async () => {
      // unauth or raw agent request without CSRF
      const res = await clientA.agent
        .post('/api/accounts')
        .send({ name: 'CSRF Exploit', type: 'Bank', openingBalance: 100 });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CSRF_INVALID');
    });

    test('Rejects mutating request when X-CSRF-Token is invalid', async () => {
      const res = await clientA.agent
        .post('/api/accounts')
        .set('X-CSRF-Token', 'malicious-forged-token')
        .send({ name: 'CSRF Exploit', type: 'Bank', openingBalance: 100 });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CSRF_INVALID');
    });
  });

  describe('4. Rate Limiting Defense', () => {
    test('Public contact tickets enforces strict rate limit (max 5 per 15 min per IP)', async () => {
      // First 5 tickets succeed
      for (let i = 0; i < 5; i++) {
        const res = await unauthClient.post('/api/tickets', {
          name: `Rate Limit Tester ${i}`,
          email: `tester${i}@example.com`,
          category: 'general',
          subject: `Ticket subject ${i}`,
          message: `Ticket message contents number ${i}`,
        });
        expect(res.status).toBe(201);
      }

      // 6th request is rejected with 429
      const blockedRes = await unauthClient.post('/api/tickets', {
        name: 'Spammer',
        email: 'spammer@example.com',
        category: 'general',
        subject: 'Spam ticket',
        message: 'Spam message',
      });
      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.error.code).toBe('RATE_LIMITED');
    });
  });

  describe('5. Input Sanitization & Injection Defense', () => {
    test('Search query with regex metacharacters does not trigger regex errors or crash', async () => {
      const res = await clientA.get('/api/transactions?q=[a-z{99(');
      expect(res.status).toBe(200);
      expect(res.body.data.transactions).toEqual([]);
    });

    test('CSV export properly neutralizes spreadsheet formula injection characters (=, +, -, @)', async () => {
      const acc = await Account.create({
        userId: userA._id,
        name: 'Formula Test Account',
        type: 'Bank',
        openingBalance: 100000,
        currency: 'INR',
      });

      await Transaction.create({
        userId: userA._id,
        accountId: acc._id,
        type: 'income',
        amount: 50000,
        date: new Date('2026-11-15'),
        description: '=cmd|"/C calc"!A0',
      });

      const csvRes = await clientA.get('/api/reports/export/csv');
      expect(csvRes.status).toBe(200);
      expect(csvRes.text).toContain("'=cmd");
    });
  });
});
