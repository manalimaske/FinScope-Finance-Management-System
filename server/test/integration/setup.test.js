import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';

describe('Setup wizard endpoints', () => {
  let app;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test('requires authentication', async () => {
    const client = new TestClient(app);
    const res = await client.post('/api/setup', {});
    expect(res.status).toBe(401);
  });

  test('completes setup with preferences, initial account, and seeds categories', async () => {
    const user = await createUser({ preferences: { currency: 'INR' } });
    const client = new TestClient(app);
    await client.login(user.email);

    const res = await client.post('/api/setup', {
      preferences: {
        currency: 'USD',
        timezone: 'America/Chicago',
        monthlyIncome: 650000,
        budgetStartDay: 1,
        reportingPeriod: 'calendar_month',
        theme: 'system',
      },
      account: {
        name: 'Chase Checking',
        type: 'Bank',
        openingBalance: 125000,
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.setupCompleted).toBe(true);
    expect(res.body.data.user.preferences.currency).toBe('USD');
    expect(res.body.data.account.name).toBe('Chase Checking');

    // Verify account in database
    const savedAccount = await Account.findOne({ userId: user._id });
    expect(savedAccount).toBeDefined();
    expect(savedAccount.name).toBe('Chase Checking');
    expect(savedAccount.openingBalance).toBe(125000);

    // Verify seeded categories
    const categories = await Category.find({ userId: user._id });
    expect(categories.length).toBeGreaterThanOrEqual(10);
    expect(categories.some((c) => c.name === 'Food')).toBe(true);
    expect(categories.some((c) => c.name === 'Salary')).toBe(true);
  });

  test('allows negative opening balance for credit card accounts only', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);

    // 1. Bank account with negative opening balance -> fails validation
    const badRes = await client.post('/api/setup', {
      preferences: {
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      },
      account: {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: -50000,
      },
    });
    expect(badRes.status).toBe(400);

    // 2. Credit Card with negative opening balance -> allowed
    const goodRes = await client.post('/api/setup', {
      preferences: {
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      },
      account: {
        name: 'ICICI Coral Card',
        type: 'Credit Card',
        openingBalance: -50000,
      },
    });
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data.account.openingBalance).toBe(-50000);
  });

  test('skips setup while seeding default categories and setting setupCompleted', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);

    const res = await client.post('/api/setup/skip');
    expect(res.status).toBe(200);
    expect(res.body.data.user.setupCompleted).toBe(true);

    const categories = await Category.find({ userId: user._id });
    expect(categories.length).toBeGreaterThanOrEqual(10);
  });
});
