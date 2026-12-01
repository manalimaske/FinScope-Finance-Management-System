import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';
import { RecurringRule } from '../../src/models/RecurringRule.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Recurring Integration Routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;
  let unauthClient;
  let account1;
  let category1;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    user1 = await createUser({
      email: 'rec_integ_u1@example.com',
      preferences: { timezone: 'UTC' },
    });
    user2 = await createUser({
      email: 'rec_integ_u2@example.com',
      preferences: { timezone: 'UTC' },
    });

    client1 = new TestClient(app);
    client2 = new TestClient(app);
    unauthClient = new TestClient(app);

    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await RecurringRule.deleteMany({});
    await Transaction.deleteMany({});
    await Category.deleteMany({});
    await Account.deleteMany({});

    account1 = await Account.create({
      userId: user1._id,
      name: 'Salary Account',
      type: 'Bank',
      openingBalance: 10000000,
    });

    category1 = await Category.create({
      userId: user1._id,
      name: 'Internet',
      type: 'expense',
      icon: 'wifi',
      color: '#3B82F6',
    });
  });

  describe('Authentication protection', () => {
    it('returns 401 for unauthenticated requests', async () => {
      const res = await unauthClient.get('/api/recurring');
      expect(res.status).toBe(401);
    });
  });

  describe('Recurring Rules CRUD & Upcoming Preview', () => {
    it('creates, reads, lists, pauses, and deletes recurring rule', async () => {
      // 1. Create Rule
      const createRes = await client1.post('/api/recurring', {
        accountId: account1._id.toString(),
        categoryId: category1._id.toString(),
        type: 'expense',
        amount: 150000, // 1500 INR
        description: 'Broadband Bill',
        frequency: 'monthly',
        startDate: '2026-04-05T00:00:00.000Z',
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      const rule = createRes.body.data.rule;
      expect(rule.description).toBe('Broadband Bill');
      expect(rule.amount).toBe(150000);
      expect(rule.frequency).toBe('monthly');
      expect(rule.status).toBe('active');

      // 2. List Rules
      const listRes = await client1.get('/api/recurring');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.rules).toHaveLength(1);

      // 3. Upcoming Preview
      const upcomingRes = await client1.get('/api/recurring/upcoming?days=60');
      expect(upcomingRes.status).toBe(200);
      expect(upcomingRes.body.data.upcoming.length).toBeGreaterThan(0);

      // 4. Update Status (pause)
      const pauseRes = await client1.patch(`/api/recurring/${rule.id}/status`, {
        status: 'paused',
      });
      expect(pauseRes.status).toBe(200);
      expect(pauseRes.body.data.rule.status).toBe('paused');

      // 5. Delete Rule
      const deleteRes = await client1.delete(`/api/recurring/${rule.id}`);
      expect(deleteRes.status).toBe(200);

      const verifyRes = await client1.get(`/api/recurring/${rule.id}`);
      expect(verifyRes.status).toBe(404);
    });

    it('processes due rules via /api/recurring/process', async () => {
      // Create past rule
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      await client1.post('/api/recurring', {
        accountId: account1._id.toString(),
        categoryId: category1._id.toString(),
        type: 'expense',
        amount: 80000,
        description: 'Server Hosting',
        frequency: 'daily',
        startDate: pastDate.toISOString(),
      });

      const processRes = await client1.post('/api/recurring/process', {});
      expect(processRes.status).toBe(200);
      expect(processRes.body.data.generatedTransactionsCount).toBeGreaterThan(0);
    });
  });

  describe('Cross-user isolation', () => {
    it('prevents user2 from viewing or updating user1 rule', async () => {
      const createRes = await client1.post('/api/recurring', {
        accountId: account1._id.toString(),
        categoryId: category1._id.toString(),
        type: 'expense',
        amount: 200000,
        description: 'User 1 Netflix',
        frequency: 'monthly',
        startDate: '2026-05-01T00:00:00.000Z',
      });
      const ruleId = createRes.body.data.rule.id;

      // User 2 GET -> 404
      const getRes = await client2.get(`/api/recurring/${ruleId}`);
      expect(getRes.status).toBe(404);

      // User 2 DELETE -> 404
      const delRes = await client2.delete(`/api/recurring/${ruleId}`);
      expect(delRes.status).toBe(404);
    });
  });
});
