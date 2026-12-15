import request from 'supertest';
import { buildTestApp, connectTestDb, disconnectTestDb, getCsrf } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { Budget } from '../../src/models/Budget.js';
import { RecurringRule } from '../../src/models/RecurringRule.js';
import { Notification } from '../../src/models/Notification.js';
import { Session } from '../../src/models/Session.js';
import { RefreshToken } from '../../src/models/RefreshToken.js';
import { hashToken } from '../../src/services/token.service.js';
import { daysAgo, periodAroundNow } from '../helpers/dates.js';

describe('Module 15: Concurrency & Race Conditions', () => {
  let app;
  let user;
  let client;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();
    user = await createUser({
      name: 'Race Condition Tester',
      email: 'race.tester@finscope.test',
      role: 'user',
    });
    client = new TestClient(app);
    await client.login(user.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Account.deleteMany({});
    await Category.deleteMany({});
    await Transaction.deleteMany({});
    await Budget.deleteMany({});
    await RecurringRule.deleteMany({});
    await Notification.deleteMany({});
  });

  test('1. Idempotency Key: Simultaneous duplicate transaction requests result in single creation', async () => {
    const account = await Account.create({
      userId: user._id,
      name: 'Idempotency Checking',
      type: 'Bank',
      openingBalance: 100000,
      currency: 'INR',
    });

    const category = await Category.create({
      userId: user._id,
      name: 'Idempotent Category',
      type: 'expense',
      icon: 'tag',
      color: '#3B82F6',
    });

    const idempotencyKey = `race-key-${Date.now()}`;
    const payload = {
      accountId: account._id,
      categoryId: category._id,
      type: 'expense',
      amount: 4500,
      date: daysAgo(2),
      description: 'Single purchase with double click',
    };

    // Simulate double-click or network retry race
    const [res1, res2] = await Promise.all([
      client.sendWithHeaders('post', '/api/transactions', payload, {
        'Idempotency-Key': idempotencyKey,
      }),
      client.sendWithHeaders('post', '/api/transactions', payload, {
        'Idempotency-Key': idempotencyKey,
      }),
    ]);

    // Both requests must succeed (one created, one returned from idempotency cache or DB)
    expect([200, 201]).toContain(res1.status);
    expect([200, 201]).toContain(res2.status);

    const tx1 = res1.body.data.transaction;
    const tx2 = res2.body.data.transaction;
    expect(tx1._id).toBe(tx2._id);

    // Verify exactly one transaction document exists in MongoDB
    const count = await Transaction.countDocuments({
      userId: user._id,
      description: 'Single purchase with double click',
    });
    expect(count).toBe(1);
  });

  test('2. Atomic Transfers: Concurrent bidirectional transfers preserve aggregate ledger balance', async () => {
    const acc1 = await Account.create({
      userId: user._id,
      name: 'Account Alpha',
      type: 'Bank',
      openingBalance: 500000, // 5,000 INR
      currency: 'INR',
    });

    const acc2 = await Account.create({
      userId: user._id,
      name: 'Account Beta',
      type: 'Bank',
      openingBalance: 200000, // 2,000 INR
      currency: 'INR',
    });

    const initialTotal = 500000 + 200000;

    // Concurrently fire 4 transfers from Alpha to Beta (each 50,000 paise)
    // and 4 transfers from Beta to Alpha (each 20,000 paise)
    const transfers = [
      client.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: acc1._id,
          toAccountId: acc2._id,
          type: 'transfer',
          amount: 50000,
          date: daysAgo(1),
          description: 'Alpha to Beta 1',
        },
        { 'Idempotency-Key': `transfer-a-b-1-${Date.now()}` },
      ),
      client.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: acc1._id,
          toAccountId: acc2._id,
          type: 'transfer',
          amount: 50000,
          date: daysAgo(1),
          description: 'Alpha to Beta 2',
        },
        { 'Idempotency-Key': `transfer-a-b-2-${Date.now()}` },
      ),
      client.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: acc2._id,
          toAccountId: acc1._id,
          type: 'transfer',
          amount: 20000,
          date: daysAgo(1),
          description: 'Beta to Alpha 1',
        },
        { 'Idempotency-Key': `transfer-b-a-1-${Date.now()}` },
      ),
      client.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          accountId: acc2._id,
          toAccountId: acc1._id,
          type: 'transfer',
          amount: 20000,
          date: daysAgo(1),
          description: 'Beta to Alpha 2',
        },
        { 'Idempotency-Key': `transfer-b-a-2-${Date.now()}` },
      ),
    ];

    const results = await Promise.all(transfers);
    for (const res of results) {
      expect(res.status).toBe(201);
    }

    // Query accounts endpoint for derived balances
    const accListRes = await client.get('/api/accounts');
    expect(accListRes.status).toBe(200);
    const accounts = accListRes.body.data.accounts;

    const freshAlpha = accounts.find((a) => a._id === String(acc1._id));
    const freshBeta = accounts.find((a) => a._id === String(acc2._id));

    // Every transfer must be applied exactly once: Alpha -100,000 +40,000, Beta the reverse.
    expect(freshAlpha.currentBalance).toBe(500000 - 2 * 50000 + 2 * 20000);
    expect(freshBeta.currentBalance).toBe(200000 + 2 * 50000 - 2 * 20000);
    expect(freshAlpha.currentBalance + freshBeta.currentBalance).toBe(initialTotal);
    expect(await Transaction.countDocuments({ userId: user._id, type: 'transfer' })).toBe(4);
  });

  test('3. Budget Alerts: Rapid concurrent transactions do not produce duplicate threshold notifications', async () => {
    const acc = await Account.create({
      userId: user._id,
      name: 'Budget Wallet',
      type: 'Bank',
      openingBalance: 1000000,
      currency: 'INR',
    });

    const cat = await Category.create({
      userId: user._id,
      name: 'Dining',
      type: 'expense',
      icon: 'coffee',
      color: '#F59E0B',
    });

    // Monthly budget: limit 100,000 paise (Rs 1,000). 50% threshold is 50,000 paise.
    await Budget.create({
      userId: user._id,
      ...periodAroundNow(),
      overallLimit: 100000,
      categoryLimits: [{ categoryId: cat._id, limit: 100000 }],
    });

    // 2 transactions of 30,000 each: the first brings total to 30,000, the second brings to 60,000 (crossing 50%)
    const post1 = client.sendWithHeaders(
      'post',
      '/api/transactions',
      {
        accountId: acc._id,
        categoryId: cat._id,
        type: 'expense',
        amount: 30000,
        date: daysAgo(1),
        description: 'Dinner Part 1',
      },
      { 'Idempotency-Key': `budget-race-1-${Date.now()}` },
    );

    const post2 = client.sendWithHeaders(
      'post',
      '/api/transactions',
      {
        accountId: acc._id,
        categoryId: cat._id,
        type: 'expense',
        amount: 30000,
        date: daysAgo(1),
        description: 'Dinner Part 2',
      },
      { 'Idempotency-Key': `budget-race-2-${Date.now()}` },
    );

    await Promise.all([post1, post2]);

    // Check notifications generated for user
    const notifs = await Notification.find({
      userId: user._id,
      type: 'budget_threshold',
    });

    // 60,000 of 100,000 crosses 50% for both the overall and the category limit: exactly one
    // notification and one recorded alert each, even though the requests raced.
    expect(notifs).toHaveLength(2);
    expect(notifs.map((n) => n.data.threshold).sort()).toEqual([50, 50]);
    expect(notifs.filter((n) => n.data.categoryId)).toHaveLength(1);
    const budget = await Budget.findOne({ userId: user._id });
    expect(budget.triggeredAlerts).toHaveLength(2);
    expect(budget.triggeredAlerts.map((a) => a.threshold)).toEqual([50, 50]);
  });

  test('4. Refresh Token Reuse: Concurrent reuse of rotated refresh token revokes all user sessions', async () => {
    // Check initial active sessions for user
    const initialSessionCount = await Session.countDocuments({
      userId: user._id,
      revokedAt: null,
    });
    expect(initialSessionCount).toBeGreaterThanOrEqual(1);

    // Create a new client and login
    const victimClient = new TestClient(app);
    const loginRes = await victimClient.login(user.email);
    expect(loginRes.status).toBe(200);

    const setCookies = loginRes.headers['set-cookie'] || [];
    const refreshHeader = setCookies.find((c) => c.startsWith('fs_rt='));
    expect(refreshHeader).toBeDefined();
    const stolenToken = refreshHeader.split(';')[0].split('=')[1];

    // Rotate refresh token once
    const rotateRes = await victimClient.post('/api/auth/refresh');
    expect(rotateRes.status).toBe(200);

    // Fast-forward beyond the 10-second grace window
    await RefreshToken.updateOne(
      { tokenHash: hashToken(stolenToken) },
      { rotatedAt: new Date(Date.now() - 60_000) },
    );

    // Attacker tries to use the old revoked refresh token
    const csrf = await getCsrf(request(app));
    const attackRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `fs_rt=${stolenToken}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);

    // Must be rejected
    expect(attackRes.status).toBe(401);
    expect(attackRes.body.error.code).toBe('SESSION_REVOKED');

    // And reuse of an old token triggers revocation of all active sessions for this user
    const remainingSessions = await Session.countDocuments({
      userId: user._id,
      revokedAt: null,
    });
    expect(remainingSessions).toBe(0);
  });
});
