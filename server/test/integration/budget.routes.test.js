import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Budget } from '../../src/models/Budget.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Budget Integration Routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;
  let expenseCat1;
  let expenseCat2;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    user1 = await createUser({
      email: 'budget_integ_u1@example.com',
      preferences: { budgetStartDay: 1, timezone: 'UTC' },
    });
    user2 = await createUser({
      email: 'budget_integ_u2@example.com',
      preferences: { budgetStartDay: 1, timezone: 'UTC' },
    });

    client1 = new TestClient(app);
    client2 = new TestClient(app);
    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Budget.deleteMany({});
    await Transaction.deleteMany({});
    await Category.deleteMany({});

    expenseCat1 = await Category.create({
      userId: user1._id,
      name: 'Dining',
      type: 'expense',
      icon: 'utensils',
      color: '#EF4444',
    });

    expenseCat2 = await Category.create({
      userId: user1._id,
      name: 'Entertainment',
      type: 'expense',
      icon: 'film',
      color: '#8B5CF6',
    });
  });

  describe('GET /api/budgets/current', () => {
    test('requires authentication', async () => {
      const anon = new TestClient(app);
      const res = await anon.get('/api/budgets/current');
      expect(res.status).toBe(401);
    });

    test('returns null budget and current period boundaries when no budget exists', async () => {
      const res = await client1.get('/api/budgets/current');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.budget).toBeNull();
      expect(res.body.data.currentPeriod).toBeDefined();
      expect(res.body.data.currentPeriod.periodStart).toBeDefined();
    });

    test('returns active budget with live stats when budget is configured', async () => {
      await client1.post('/api/budgets', {
        overallLimit: 2500000,
        categoryLimits: [{ categoryId: expenseCat1._id.toString(), limit: 1000000 }],
      });

      const res = await client1.get('/api/budgets/current');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.budget).toBeDefined();
      expect(res.body.data.budget.overallLimit).toBe(2500000);
      expect(res.body.data.budget.categoryLimits).toHaveLength(1);
    });
  });

  describe('POST /api/budgets', () => {
    test('validates required fields and limit positive integer', async () => {
      const res = await client1.post('/api/budgets', {
        overallLimit: -500,
      });
      expect(res.status).toBe(400);
    });

    test('rejects category limit sum exceeding overall limit', async () => {
      const res = await client1.post('/api/budgets', {
        overallLimit: 1000000,
        categoryLimits: [
          { categoryId: expenseCat1._id.toString(), limit: 800000 },
          { categoryId: expenseCat2._id.toString(), limit: 400000 },
        ],
      });
      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/cannot exceed/i);
    });

    test('creates budget successfully', async () => {
      const res = await client1.post('/api/budgets', {
        periodStart: '2026-11-01T00:00:00.000Z',
        periodEnd: '2026-12-01T00:00:00.000Z',
        overallLimit: 3000000,
        categoryLimits: [
          { categoryId: expenseCat1._id.toString(), limit: 1500000, carryForward: true },
        ],
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.budget.overallLimit).toBe(3000000);
    });

    test('returns 409 conflict when budget period overlaps existing budget', async () => {
      await client1.post('/api/budgets', {
        periodStart: '2026-08-01T00:00:00.000Z',
        periodEnd: '2026-09-01T00:00:00.000Z',
        overallLimit: 2000000,
      });

      const res = await client1.post('/api/budgets', {
        periodStart: '2026-08-15T00:00:00.000Z',
        periodEnd: '2026-09-15T00:00:00.000Z',
        overallLimit: 2000000,
      });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('BUDGET_PERIOD_CONFLICT');
    });
  });

  describe('GET /api/budgets and GET /api/budgets/:id', () => {
    test('lists user budgets with pagination and isolated from other users', async () => {
      // Create budget for user 1
      await client1.post('/api/budgets', {
        periodStart: '2026-01-01T00:00:00.000Z',
        periodEnd: '2026-02-01T00:00:00.000Z',
        overallLimit: 1000000,
      });

      // Create budget for user 2
      await client2.post('/api/budgets', {
        periodStart: '2026-01-01T00:00:00.000Z',
        periodEnd: '2026-02-01T00:00:00.000Z',
        overallLimit: 2000000,
      });

      const res1 = await client1.get('/api/budgets');
      expect(res1.status).toBe(200);
      expect(res1.body.data.budgets).toHaveLength(1);
      expect(res1.body.data.budgets[0].overallLimit).toBe(1000000);

      const res2 = await client2.get('/api/budgets');
      expect(res2.status).toBe(200);
      expect(res2.body.data.budgets).toHaveLength(1);
      expect(res2.body.data.budgets[0].overallLimit).toBe(2000000);
    });

    test('prevents reading another user budget via :id (returns 404)', async () => {
      const created = await client2.post('/api/budgets', {
        periodStart: '2026-04-01T00:00:00.000Z',
        periodEnd: '2026-05-01T00:00:00.000Z',
        overallLimit: 5000000,
      });

      const budgetId = created.body.data.budget.id;

      // User 1 tries to access User 2's budget
      const crossRes = await client1.get(`/api/budgets/${budgetId}`);
      expect(crossRes.status).toBe(404);
      expect(crossRes.body.error.code).toBe('BUDGET_NOT_FOUND');
    });
  });

  describe('PUT /api/budgets/:id and DELETE /api/budgets/:id', () => {
    test('updates budget limit and enforces invariant', async () => {
      const created = await client1.post('/api/budgets', {
        periodStart: '2026-06-01T00:00:00.000Z',
        periodEnd: '2026-07-01T00:00:00.000Z',
        overallLimit: 2000000,
        categoryLimits: [{ categoryId: expenseCat1._id.toString(), limit: 1000000 }],
      });
      const budgetId = created.body.data.budget.id;

      const updateRes = await client1.put(`/api/budgets/${budgetId}`, {
        overallLimit: 3000000,
      });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.budget.overallLimit).toBe(3000000);

      // Cannot update limit below category sum
      const badUpdate = await client1.put(`/api/budgets/${budgetId}`, {
        overallLimit: 500000, // less than category limit 1,000,000
      });
      expect(badUpdate.status).toBe(400);
    });

    test('prevents updating or deleting another user budget (returns 404)', async () => {
      const created = await client2.post('/api/budgets', {
        periodStart: '2026-07-01T00:00:00.000Z',
        periodEnd: '2026-08-01T00:00:00.000Z',
        overallLimit: 2000000,
      });
      const budgetId = created.body.data.budget.id;

      const crossPut = await client1.put(`/api/budgets/${budgetId}`, {
        overallLimit: 4000000,
      });
      expect(crossPut.status).toBe(404);

      const crossDelete = await client1.delete(`/api/budgets/${budgetId}`);
      expect(crossDelete.status).toBe(404);
    });

    test('deletes budget successfully', async () => {
      const created = await client1.post('/api/budgets', {
        periodStart: '2026-08-01T00:00:00.000Z',
        periodEnd: '2026-09-01T00:00:00.000Z',
        overallLimit: 2000000,
      });
      const budgetId = created.body.data.budget.id;

      const delRes = await client1.delete(`/api/budgets/${budgetId}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.data.id).toBe(budgetId);

      const check = await Budget.findById(budgetId);
      expect(check).toBeNull();
    });
  });
});
