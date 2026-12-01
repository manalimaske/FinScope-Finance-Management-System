import fs from 'node:fs';
import path from 'node:path';
import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Attachment } from '../../src/models/Attachment.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';

describe('Transaction Routes & Attachment Routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;
  let account1;
  let account2;
  let catExpense;
  let catIncome;
  let tempUploadsDir;

  beforeAll(async () => {
    await connectTestDb();
    tempUploadsDir = path.resolve(process.cwd(), 'temp_test_routes_uploads');
    app = buildTestApp({ uploadsDir: tempUploadsDir });

    user1 = await createUser({ email: 'tx_integ1@example.com' });
    user2 = await createUser({ email: 'tx_integ2@example.com' });

    client1 = new TestClient(app);
    client2 = new TestClient(app);
    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    if (fs.existsSync(tempUploadsDir)) {
      fs.rmSync(tempUploadsDir, { recursive: true, force: true });
    }
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Transaction.deleteMany({});
    await Attachment.deleteMany({});
    await Account.deleteMany({});
    await Category.deleteMany({});

    account1 = await Account.create({
      userId: user1._id,
      name: 'Main Checking',
      type: 'Bank',
      openingBalance: 500000,
    });

    account2 = await Account.create({
      userId: user1._id,
      name: 'Emergency Savings',
      type: 'Bank',
      openingBalance: 1000000,
    });

    catExpense = await Category.create({
      userId: user1._id,
      name: 'Dining',
      type: 'expense',
      icon: 'utensils',
      color: '#F97316',
    });

    catIncome = await Category.create({
      userId: user1._id,
      name: 'Salary',
      type: 'income',
      icon: 'briefcase',
      color: '#10B981',
    });
  });

  describe('POST /api/transactions', () => {
    test('requires authentication', async () => {
      const anon = new TestClient(app);
      const res = await anon.post('/api/transactions', {
        type: 'expense',
        amount: 5000,
        accountId: account1._id.toString(),
        categoryId: catExpense._id.toString(),
        date: '2026-03-01T12:00:00.000Z',
        description: 'Lunch',
      });
      expect(res.status).toBe(401);
    });

    test('requires Idempotency-Key header', async () => {
      const res = await client1.post('/api/transactions', {
        type: 'expense',
        amount: 5000,
        accountId: account1._id.toString(),
        categoryId: catExpense._id.toString(),
        date: '2026-03-01T12:00:00.000Z',
        description: 'Lunch',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    });

    test('creates transaction successfully with Idempotency-Key', async () => {
      const res = await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'expense',
          amount: 12500,
          accountId: account1._id.toString(),
          categoryId: catExpense._id.toString(),
          date: '2026-03-01T12:00:00.000Z',
          description: 'Team Dinner',
        },
        { 'Idempotency-Key': 'unique-idemp-001' },
      );

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.transaction.amount).toBe(12500);
      expect(res.body.data.transaction.description).toBe('Team Dinner');
    });

    test('replays duplicate transaction when idempotency key is reused', async () => {
      const payload = {
        type: 'expense',
        amount: 7500,
        accountId: account1._id.toString(),
        categoryId: catExpense._id.toString(),
        date: '2026-03-02T12:00:00.000Z',
        description: 'Coffee run',
      };

      const res1 = await client1.sendWithHeaders('post', '/api/transactions', payload, {
        'Idempotency-Key': 'replay-key-999',
      });
      expect(res1.status).toBe(201);

      const res2 = await client1.sendWithHeaders('post', '/api/transactions', payload, {
        'Idempotency-Key': 'replay-key-999',
      });
      expect(res2.status).toBe(200);
      expect(res2.body.data.transaction.id).toBe(res1.body.data.transaction.id);
    });

    test('creates transfer between accounts', async () => {
      const res = await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'transfer',
          amount: 50000,
          accountId: account1._id.toString(),
          toAccountId: account2._id.toString(),
          date: '2026-03-05T12:00:00.000Z',
          description: 'Transfer to savings',
        },
        { 'Idempotency-Key': 'transfer-key-101' },
      );

      expect(res.status).toBe(201);
      expect(res.body.data.transaction.type).toBe('transfer');
      expect(res.body.data.transaction.account.name).toBe('Main Checking');
      expect(res.body.data.transaction.toAccount.name).toBe('Emergency Savings');
    });
  });

  describe('GET /api/transactions', () => {
    test('lists transactions with pagination', async () => {
      await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'expense',
          amount: 1000,
          accountId: account1._id.toString(),
          categoryId: catExpense._id.toString(),
          date: '2026-03-01T10:00:00.000Z',
          description: 'Tx1',
        },
        { 'Idempotency-Key': 'list-key-1' },
      );

      await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'income',
          amount: 5000,
          accountId: account1._id.toString(),
          categoryId: catIncome._id.toString(),
          date: '2026-03-02T10:00:00.000Z',
          description: 'Tx2',
        },
        { 'Idempotency-Key': 'list-key-2' },
      );

      const res = await client1.get('/api/transactions?page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body.data.transactions.length).toBe(2);
      expect(res.body.data.pagination.total).toBe(2);
    });
  });

  describe('GET /api/transactions/:id', () => {
    test('returns single transaction details', async () => {
      const createRes = await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'expense',
          amount: 3000,
          accountId: account1._id.toString(),
          categoryId: catExpense._id.toString(),
          date: '2026-03-01T10:00:00.000Z',
          description: 'Books',
        },
        { 'Idempotency-Key': 'get-single-key' },
      );

      const txId = createRes.body.data.transaction.id;
      const res = await client1.get(`/api/transactions/${txId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.transaction.description).toBe('Books');
    });

    test('returns 404 for transaction of another user', async () => {
      const createRes = await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'expense',
          amount: 3000,
          accountId: account1._id.toString(),
          categoryId: catExpense._id.toString(),
          date: '2026-03-01T10:00:00.000Z',
          description: 'Secret Expense',
        },
        { 'Idempotency-Key': 'user1-private-tx' },
      );

      const txId = createRes.body.data.transaction.id;
      const res = await client2.get(`/api/transactions/${txId}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TRANSACTION_NOT_FOUND');
    });
  });

  describe('PATCH /api/transactions/:id', () => {
    test('updates transaction details', async () => {
      const createRes = await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'expense',
          amount: 1000,
          accountId: account1._id.toString(),
          categoryId: catExpense._id.toString(),
          date: '2026-03-01T10:00:00.000Z',
          description: 'Coffee',
        },
        { 'Idempotency-Key': 'patch-key-1' },
      );

      const txId = createRes.body.data.transaction.id;
      const res = await client1.patch(`/api/transactions/${txId}`, {
        amount: 1500,
        description: 'Latte and Croissant',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.transaction.amount).toBe(1500);
      expect(res.body.data.transaction.description).toBe('Latte and Croissant');
    });
  });

  describe('DELETE /api/transactions/:id', () => {
    test('deletes transaction successfully', async () => {
      const createRes = await client1.sendWithHeaders(
        'post',
        '/api/transactions',
        {
          type: 'expense',
          amount: 1000,
          accountId: account1._id.toString(),
          categoryId: catExpense._id.toString(),
          date: '2026-03-01T10:00:00.000Z',
          description: 'Delete Me',
        },
        { 'Idempotency-Key': 'del-key-1' },
      );

      const txId = createRes.body.data.transaction.id;
      const res = await client1.delete(`/api/transactions/${txId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);

      const check = await client1.get(`/api/transactions/${txId}`);
      expect(check.status).toBe(404);
    });
  });

  describe('Receipt Attachment Endpoints', () => {
    test('uploads and streams PNG receipt file', async () => {
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
        0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f,
        0x15, 0xc4, 0x89,
      ]);

      const uploadRes = await client1.upload(
        '/api/transactions/attachments',
        'file',
        pngBuffer,
        'sample.png',
      );

      expect(uploadRes.status).toBe(201);
      expect(uploadRes.body.data.attachment.mimeType).toBe('image/png');

      const attId = uploadRes.body.data.attachment.id;

      // Stream attachment
      const streamRes = await client1.get(`/api/transactions/attachments/${attId}`);
      expect(streamRes.status).toBe(200);
      expect(streamRes.headers['content-type']).toBe('image/png');

      // Delete attachment
      const delRes = await client1.delete(`/api/transactions/attachments/${attId}`);
      expect(delRes.status).toBe(200);
    });

    test('rejects spoofed attachment file', async () => {
      const badBuffer = Buffer.from('NonValidImageContentThatFailsMagicBytesCheck');
      const uploadRes = await client1.upload(
        '/api/transactions/attachments',
        'file',
        badBuffer,
        'fake.png',
      );

      expect(uploadRes.status).toBe(400);
      expect(uploadRes.body.error.code).toBe('INVALID_FILE_TYPE');
    });
  });

  describe('Module 6: Search & Filter Route Query Validation & Execution', () => {
    beforeEach(async () => {
      await Transaction.create([
        {
          userId: user1._id,
          type: 'expense',
          amount: 25000,
          accountId: account1._id,
          categoryId: catExpense._id,
          date: new Date('2026-03-01T10:00:00.000Z'),
          description: 'Organic Apples & Bananas',
        },
        {
          userId: user1._id,
          type: 'expense',
          amount: 75000,
          accountId: account1._id,
          categoryId: catExpense._id,
          date: new Date('2026-03-10T12:00:00.000Z'),
          description: 'Gourmet Dinner with Friends',
        },
      ]);
    });

    test('validates minAmount and maxAmount relationship', async () => {
      // minAmount > maxAmount must return 400 validation error
      const res = await client1.get('/api/transactions?minAmount=50000&maxAmount=20000');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('validates startDate and endDate relationship', async () => {
      // startDate > endDate must return 400 validation error
      const res = await client1.get('/api/transactions?startDate=2026-03-20&endDate=2026-03-10');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('executes search query with sort and amount filters', async () => {
      const res = await client1.get(
        '/api/transactions?q=Apples&sortBy=amount&sortOrder=asc&minAmount=10000',
      );
      expect(res.status).toBe(200);
      expect(res.body.data.transactions).toHaveLength(1);
      expect(res.body.data.transactions[0].description).toBe('Organic Apples & Bananas');
      expect(res.body.data.pagination.total).toBe(1);
    });

    test('returns empty results when search term does not match', async () => {
      const res = await client1.get('/api/transactions?q=NonExistentKeywordXYZ');
      expect(res.status).toBe(200);
      expect(res.body.data.transactions).toHaveLength(0);
      expect(res.body.data.pagination.total).toBe(0);
    });
  });
});
