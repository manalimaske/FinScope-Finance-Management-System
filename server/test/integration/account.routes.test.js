import mongoose from 'mongoose';
import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';

describe('Financial Account routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();
    user1 = await createUser({ email: 'client1_integ@example.com' });
    user2 = await createUser({ email: 'client2_integ@example.com' });
    client1 = new TestClient(app);
    client2 = new TestClient(app);
    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Account.deleteMany({});
    await mongoose.connection.collection('transactions').deleteMany({});
  });

  describe('POST /api/accounts', () => {
    test('requires authentication', async () => {
      const anon = new TestClient(app);
      const res = await anon.post('/api/accounts', {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });
      expect(res.status).toBe(401);
    });

    test('creates account successfully', async () => {
      const res = await client1.post('/api/accounts', {
        name: 'SBI Savings',
        type: 'Bank',
        openingBalance: 50000,
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.account.name).toBe('SBI Savings');
      expect(res.body.data.account.currentBalance).toBe(50000);
      expect(res.body.data.account.isArchived).toBe(false);
    });

    test('creates credit card with negative opening balance', async () => {
      const res = await client1.post('/api/accounts', {
        name: 'HDFC Regalia',
        type: 'Credit Card',
        openingBalance: -250000,
      });
      expect(res.status).toBe(201);
      expect(res.body.data.account.currentBalance).toBe(-250000);
    });

    test('rejects negative opening balance for Bank account', async () => {
      const res = await client1.post('/api/accounts', {
        name: 'Invalid Bank',
        type: 'Bank',
        openingBalance: -500,
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('rejects duplicate name per user (case-insensitive)', async () => {
      await client1.post('/api/accounts', {
        name: 'My Wallet',
        type: 'Wallet',
        openingBalance: 1000,
      });

      const res = await client1.post('/api/accounts', {
        name: 'my wallet',
        type: 'Wallet',
        openingBalance: 2000,
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('DUPLICATE_ACCOUNT_NAME');
    });
  });

  describe('GET /api/accounts', () => {
    test('lists accounts with derived balances and summary, scoped to user', async () => {
      await client1.post('/api/accounts', {
        name: 'User 1 Bank',
        type: 'Bank',
        openingBalance: 100000,
      });
      await client2.post('/api/accounts', {
        name: 'User 2 Bank',
        type: 'Bank',
        openingBalance: 200000,
      });

      const res1 = await client1.get('/api/accounts');
      expect(res1.status).toBe(200);
      expect(res1.body.data.accounts).toHaveLength(1);
      expect(res1.body.data.accounts[0].name).toBe('User 1 Bank');
      expect(res1.body.data.summary.netWorth).toBe(100000);

      const res2 = await client2.get('/api/accounts');
      expect(res2.status).toBe(200);
      expect(res2.body.data.accounts).toHaveLength(1);
      expect(res2.body.data.accounts[0].name).toBe('User 2 Bank');
      expect(res2.body.data.summary.netWorth).toBe(200000);
    });

    test('filters by archived status', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'Old Account',
        type: 'Other',
        openingBalance: 5000,
      });
      const accountId = created.body.data.account._id;
      await client1.patch(`/api/accounts/${accountId}/archive`, {});

      const activeRes = await client1.get('/api/accounts?archived=false');
      expect(activeRes.body.data.accounts).toHaveLength(0);

      const archivedRes = await client1.get('/api/accounts?archived=true');
      expect(archivedRes.body.data.accounts).toHaveLength(1);
      expect(archivedRes.body.data.accounts[0].name).toBe('Old Account');
    });
  });

  describe('GET /api/accounts/:id', () => {
    test('returns account detail and empty transactions history', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'Primary Bank',
        type: 'Bank',
        openingBalance: 75000,
      });
      const accountId = created.body.data.account._id;

      const res = await client1.get(`/api/accounts/${accountId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.account.name).toBe('Primary Bank');
      expect(res.body.data.account.currentBalance).toBe(75000);
      expect(res.body.data.transactions).toEqual([]);
      expect(res.body.data.pagination.total).toBe(0);
    });

    test('returns 404 for another user account', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'Secret Bank',
        type: 'Bank',
        openingBalance: 5000,
      });
      const accountId = created.body.data.account._id;

      const res = await client2.get(`/api/accounts/${accountId}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ACCOUNT_NOT_FOUND');
    });
  });

  describe('PATCH /api/accounts/:id', () => {
    test('updates name and type', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'Old Name',
        type: 'Cash',
        openingBalance: 1000,
      });
      const accountId = created.body.data.account._id;

      const res = await client1.patch(`/api/accounts/${accountId}`, {
        name: 'New Name',
        type: 'Wallet',
      });
      expect(res.status).toBe(200);
      expect(res.body.data.account.name).toBe('New Name');
      expect(res.body.data.account.type).toBe('Wallet');
    });

    test('rejects duplicate name on update', async () => {
      await client1.post('/api/accounts', {
        name: 'Account One',
        type: 'Bank',
        openingBalance: 1000,
      });
      const created = await client1.post('/api/accounts', {
        name: 'Account Two',
        type: 'Bank',
        openingBalance: 2000,
      });
      const accountId = created.body.data.account._id;

      const res = await client1.patch(`/api/accounts/${accountId}`, {
        name: 'account one',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('DUPLICATE_ACCOUNT_NAME');
    });

    test('allows updating opening balance when 0 transactions exist', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });
      const accountId = created.body.data.account._id;

      const res = await client1.patch(`/api/accounts/${accountId}`, {
        openingBalance: 99900,
      });
      expect(res.status).toBe(200);
      expect(res.body.data.account.openingBalance).toBe(99900);
      expect(res.body.data.account.currentBalance).toBe(99900);
    });

    test('rejects updating opening balance when transactions exist', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });
      const accountId = created.body.data.account._id;

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        accountId: new mongoose.Types.ObjectId(accountId),
        type: 'expense',
        amount: 200,
        date: new Date(),
      });

      const res = await client1.patch(`/api/accounts/${accountId}`, {
        openingBalance: 99900,
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('OPENING_BALANCE_LOCKED');
    });
  });

  describe('PATCH /api/accounts/:id/archive and /unarchive', () => {
    test('toggles archived status', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'To Archive',
        type: 'Other',
        openingBalance: 100,
      });
      const accountId = created.body.data.account._id;

      const archiveRes = await client1.patch(`/api/accounts/${accountId}/archive`, {});
      expect(archiveRes.status).toBe(200);
      expect(archiveRes.body.data.account.isArchived).toBe(true);

      const unarchiveRes = await client1.patch(`/api/accounts/${accountId}/unarchive`, {});
      expect(unarchiveRes.status).toBe(200);
      expect(unarchiveRes.body.data.account.isArchived).toBe(false);
    });
  });

  describe('DELETE /api/accounts/:id', () => {
    test('deletes account when 0 transactions exist', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'Disposable Bank',
        type: 'Bank',
        openingBalance: 100,
      });
      const accountId = created.body.data.account._id;

      const res = await client1.delete(`/api/accounts/${accountId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const check = await client1.get(`/api/accounts/${accountId}`);
      expect(check.status).toBe(404);
    });

    test('rejects delete when transactions exist', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'Permanent Bank',
        type: 'Bank',
        openingBalance: 100,
      });
      const accountId = created.body.data.account._id;

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        accountId: new mongoose.Types.ObjectId(accountId),
        type: 'income',
        amount: 500,
        date: new Date(),
      });

      const res = await client1.delete(`/api/accounts/${accountId}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ACCOUNT_HAS_TRANSACTIONS');
    });

    test('returns 404 when attempting to delete another user account', async () => {
      const created = await client1.post('/api/accounts', {
        name: 'User 1 Bank',
        type: 'Bank',
        openingBalance: 100,
      });
      const accountId = created.body.data.account._id;

      const res = await client2.delete(`/api/accounts/${accountId}`);
      expect(res.status).toBe(404);
    });
  });
});
