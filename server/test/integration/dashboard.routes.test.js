import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Dashboard Routes: GET /api/dashboard', () => {
  let app;
  let user1;
  let client1;
  let anonymousClient;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    user1 = await createUser({ email: 'dash_route_user1@example.com' });
    client1 = new TestClient(app);
    await client1.login(user1.email);

    anonymousClient = new TestClient(app);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Transaction.deleteMany({});
    await Account.deleteMany({});
  });

  test('requires authentication', async () => {
    const res = await anonymousClient.get('/api/dashboard');
    expect(res.status).toBe(401);
  });

  test('validates query parameters for custom period', async () => {
    // Missing startDate and endDate for custom period
    const res1 = await client1.get('/api/dashboard?period=custom');
    expect(res1.status).toBe(400);
    expect(res1.body.error.code).toBe('VALIDATION_ERROR');

    // startDate > endDate
    const res2 = await client1.get(
      '/api/dashboard?period=custom&startDate=2026-03-20&endDate=2026-03-10',
    );
    expect(res2.status).toBe(400);
    expect(res2.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('returns dashboard summary for default this-month period', async () => {
    const res = await client1.get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('period', 'this-month');
    expect(res.body.data).toHaveProperty('metrics');
    expect(res.body.data.metrics).toHaveProperty('totalBalance');
    expect(res.body.data.metrics).toHaveProperty('income');
    expect(res.body.data.metrics).toHaveProperty('expenses');
    expect(res.body.data.metrics).toHaveProperty('netCashFlow');
    expect(res.body.data).toHaveProperty('categoryBreakdown');
    expect(res.body.data).toHaveProperty('monthlyHistory');
    expect(res.body.data).toHaveProperty('spendingTrend');
    expect(res.body.data).toHaveProperty('recentTransactions');
  });

  test('returns dashboard summary for custom period', async () => {
    const res = await client1.get(
      '/api/dashboard?period=custom&startDate=2026-03-01&endDate=2026-03-15',
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('period', 'custom');
    expect(res.body.data.dateRange.startDate).toContain('2026-03-01');
    expect(res.body.data.dateRange.endDate).toContain('2026-03-15');
  });
});
