import fs from 'node:fs';
import path from 'node:path';
import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Attachment } from '../../src/models/Attachment.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { createAttachmentService } from '../../src/services/attachment.service.js';
import { createTransactionService } from '../../src/services/transaction.service.js';

describe('Transaction Service & Attachment Service', () => {
  let txService;
  let attService;
  let user1;
  let user2;
  let bankAccount;
  let cashAccount;
  let archivedAccount;
  let foodCategory;
  let salaryCategory;
  let tempUploadsDir;

  beforeAll(async () => {
    await connectTestDb();
    tempUploadsDir = path.resolve(process.cwd(), 'temp_test_uploads');
    txService = createTransactionService();
    attService = createAttachmentService({ uploadsDir: tempUploadsDir });

    user1 = await createUser({ email: 'tx_user1@example.com' });
    user2 = await createUser({ email: 'tx_user2@example.com' });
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

    bankAccount = await Account.create({
      userId: user1._id,
      name: 'Bank Account',
      type: 'Bank',
      openingBalance: 100000,
    });

    cashAccount = await Account.create({
      userId: user1._id,
      name: 'Cash In Hand',
      type: 'Cash',
      openingBalance: 20000,
    });

    archivedAccount = await Account.create({
      userId: user1._id,
      name: 'Closed Card',
      type: 'Credit Card',
      openingBalance: 0,
      isArchived: true,
    });

    foodCategory = await Category.create({
      userId: user1._id,
      name: 'Food',
      type: 'expense',
      icon: 'utensils',
      color: '#F97316',
    });

    salaryCategory = await Category.create({
      userId: user1._id,
      name: 'Salary',
      type: 'income',
      icon: 'briefcase',
      color: '#10B981',
    });
  });

  describe('createTransaction', () => {
    test('creates an expense transaction successfully', async () => {
      const result = await txService.createTransaction(user1._id, {
        type: 'expense',
        amount: 25000, // 250.00
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-15T12:00:00.000Z'),
        description: 'Grocery run',
        notes: 'Milk, bread, apples',
      });

      expect(result.isDuplicate).toBe(false);
      expect(result.transaction.amount).toBe(25000);
      expect(result.transaction.type).toBe('expense');
      expect(result.transaction.account.name).toBe('Bank Account');
      expect(result.transaction.category.name).toBe('Food');
      expect(result.transaction.description).toBe('Grocery run');
    });

    test('creates an income transaction successfully', async () => {
      const result = await txService.createTransaction(user1._id, {
        type: 'income',
        amount: 5000000, // 50,000.00
        accountId: bankAccount._id.toString(),
        categoryId: salaryCategory._id.toString(),
        date: new Date('2026-03-01T10:00:00.000Z'),
        description: 'Monthly Paycheck',
      });

      expect(result.isDuplicate).toBe(false);
      expect(result.transaction.amount).toBe(5000000);
      expect(result.transaction.type).toBe('income');
      expect(result.transaction.category.name).toBe('Salary');
    });

    test('creates a transfer transaction between accounts', async () => {
      const result = await txService.createTransaction(user1._id, {
        type: 'transfer',
        amount: 15000,
        accountId: bankAccount._id.toString(),
        toAccountId: cashAccount._id.toString(),
        date: new Date('2026-03-10T14:00:00.000Z'),
        description: 'ATM Withdrawal',
      });

      expect(result.isDuplicate).toBe(false);
      expect(result.transaction.type).toBe('transfer');
      expect(result.transaction.account.name).toBe('Bank Account');
      expect(result.transaction.toAccount.name).toBe('Cash In Hand');
      expect(result.transaction.category).toBeNull();
    });

    test('creates a refund transaction linked to expense category', async () => {
      const exp = await txService.createTransaction(user1._id, {
        type: 'expense',
        amount: 10000,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-10T12:00:00.000Z'),
        description: 'Returned item',
      });

      const result = await txService.createTransaction(user1._id, {
        type: 'refund',
        amount: 5000,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-11T12:00:00.000Z'),
        description: 'Partial store refund',
        refundOf: exp.transaction.id,
      });

      expect(result.transaction.type).toBe('refund');
      expect(result.transaction.category.name).toBe('Food');
      expect(result.transaction.refundOf).toBe(exp.transaction.id);
    });

    test('rejects future-dated transactions', async () => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await expect(
        txService.createTransaction(user1._id, {
          type: 'expense',
          amount: 1000,
          accountId: bankAccount._id.toString(),
          categoryId: foodCategory._id.toString(),
          date: tomorrow,
          description: 'Future spend',
        }),
      ).rejects.toThrow('Future-dated transactions are not allowed.');
    });

    test('rejects archived source or destination account', async () => {
      await expect(
        txService.createTransaction(user1._id, {
          type: 'expense',
          amount: 1000,
          accountId: archivedAccount._id.toString(),
          categoryId: foodCategory._id.toString(),
          date: new Date(),
          description: 'Spend on closed card',
        }),
      ).rejects.toThrow('Cannot create transaction for an archived account.');
    });

    test('rejects transfer with identical source and destination accounts', async () => {
      await expect(
        txService.createTransaction(user1._id, {
          type: 'transfer',
          amount: 5000,
          accountId: bankAccount._id.toString(),
          toAccountId: bankAccount._id.toString(),
          date: new Date(),
          description: 'Self loop',
        }),
      ).rejects.toThrow('Source and destination accounts must be different.');
    });

    test('rejects expense with income category', async () => {
      await expect(
        txService.createTransaction(user1._id, {
          type: 'expense',
          amount: 2000,
          accountId: bankAccount._id.toString(),
          categoryId: salaryCategory._id.toString(),
          date: new Date(),
          description: 'Mismatch',
        }),
      ).rejects.toThrow('Expense transactions must use an expense category.');
    });

    test('rejects transfer with category', async () => {
      await expect(
        txService.createTransaction(user1._id, {
          type: 'transfer',
          amount: 2000,
          accountId: bankAccount._id.toString(),
          toAccountId: cashAccount._id.toString(),
          categoryId: foodCategory._id.toString(),
          date: new Date(),
          description: 'Invalid transfer category',
        }),
      ).rejects.toThrow('Transfers cannot have a category.');
    });

    test('handles repeated idempotency key gracefully without creating duplicate', async () => {
      const payload = {
        type: 'expense',
        amount: 8800,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-05T10:00:00.000Z'),
        description: 'Idempotent lunch',
      };

      const firstCall = await txService.createTransaction(user1._id, payload, {
        idempotencyKey: 'idemp-key-12345',
      });
      expect(firstCall.isDuplicate).toBe(false);

      const secondCall = await txService.createTransaction(user1._id, payload, {
        idempotencyKey: 'idemp-key-12345',
      });
      expect(secondCall.isDuplicate).toBe(true);
      expect(secondCall.transaction.id).toBe(firstCall.transaction.id);

      const count = await Transaction.countDocuments({ userId: user1._id });
      expect(count).toBe(1);
    });
  });

  describe('getTransactions and getTransactionById', () => {
    test('filters transactions by type, account, and date range', async () => {
      await txService.createTransaction(user1._id, {
        type: 'expense',
        amount: 1000,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-01T12:00:00.000Z'),
        description: 'T1',
      });

      await txService.createTransaction(user1._id, {
        type: 'income',
        amount: 2000,
        accountId: bankAccount._id.toString(),
        categoryId: salaryCategory._id.toString(),
        date: new Date('2026-03-15T12:00:00.000Z'),
        description: 'T2',
      });

      const expenseList = await txService.getTransactions(user1._id, { type: 'expense' });
      expect(expenseList.transactions.length).toBe(1);
      expect(expenseList.transactions[0].description).toBe('T1');

      const dateRangeList = await txService.getTransactions(user1._id, {
        startDate: '2026-03-10',
        endDate: '2026-03-20',
      });
      expect(dateRangeList.transactions.length).toBe(1);
      expect(dateRangeList.transactions[0].description).toBe('T2');
    });

    test('throws 404 for transaction belonging to another user', async () => {
      const created = await txService.createTransaction(user1._id, {
        type: 'expense',
        amount: 1000,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-01T12:00:00.000Z'),
        description: 'Secret T1',
      });

      await expect(txService.getTransactionById(user2._id, created.transaction.id)).rejects.toThrow(
        'Transaction not found.',
      );
    });
  });

  describe('updateTransaction and deleteTransaction', () => {
    test('updates transaction fields successfully', async () => {
      const created = await txService.createTransaction(user1._id, {
        type: 'expense',
        amount: 1000,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-01T12:00:00.000Z'),
        description: 'Old Description',
      });

      const updated = await txService.updateTransaction(user1._id, created.transaction.id, {
        amount: 2500,
        description: 'Updated Description',
      });

      expect(updated.amount).toBe(2500);
      expect(updated.description).toBe('Updated Description');
    });

    test('deletes transaction and removes attached files', async () => {
      // 1. Upload valid PNG receipt
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
        0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f,
        0x15, 0xc4, 0x89,
      ]);

      const att = await attService.uploadAttachment(user1._id, {
        buffer: pngBuffer,
        size: pngBuffer.length,
        originalname: 'receipt.png',
      });

      const created = await txService.createTransaction(user1._id, {
        type: 'expense',
        amount: 1000,
        accountId: bankAccount._id.toString(),
        categoryId: foodCategory._id.toString(),
        date: new Date('2026-03-01T12:00:00.000Z'),
        description: 'With receipt',
        attachments: [att.id],
      });

      expect(created.transaction.attachments.length).toBe(1);

      // Verify attachment file exists
      const attRecord = await Attachment.findById(att.id);
      expect(fs.existsSync(attRecord.path)).toBe(true);

      // Delete transaction
      const delResult = await txService.deleteTransaction(user1._id, created.transaction.id);
      expect(delResult.success).toBe(true);

      // Verify attachment document and file were cleaned up
      const attAfter = await Attachment.findById(att.id);
      expect(attAfter).toBeNull();
      expect(fs.existsSync(attRecord.path)).toBe(false);
    });
  });

  describe('Attachment Service upload & validation', () => {
    test('rejects spoofed file where magic bytes do not match allowed types', async () => {
      const spoofedBuffer = Buffer.from('MZ\x90\x00\x03\x00\x00\x00WindowsExecutableContent');
      await expect(
        attService.uploadAttachment(user1._id, {
          buffer: spoofedBuffer,
          size: spoofedBuffer.length,
          originalname: 'malware.png',
        }),
      ).rejects.toThrow('Only JPG, PNG, and PDF files are allowed.');
    });

    test('rejects file larger than 5 MB', async () => {
      await expect(
        attService.uploadAttachment(user1._id, {
          buffer: Buffer.alloc(100),
          size: 6 * 1024 * 1024,
          originalname: 'huge.pdf',
        }),
      ).rejects.toThrow('Receipt attachment must be 5 MB or less.');
    });
  });

  describe('Module 6: Search, Filters, and Sorting', () => {
    beforeEach(async () => {
      // Seed 4 transactions for user 1
      await Transaction.create([
        {
          userId: user1._id,
          type: 'expense',
          amount: 50000, // 500.00
          accountId: bankAccount._id,
          categoryId: foodCategory._id,
          date: new Date('2026-03-01T10:00:00.000Z'),
          description: 'Weekly Organic Grocery [Bulk]',
        },
        {
          userId: user1._id,
          type: 'expense',
          amount: 15000, // 150.00
          accountId: cashAccount._id,
          categoryId: foodCategory._id,
          date: new Date('2026-03-05T14:30:00.000Z'),
          description: 'Coffee & Snacks (50% off)',
        },
        {
          userId: user1._id,
          type: 'income',
          amount: 500000, // 5,000.00
          accountId: bankAccount._id,
          categoryId: salaryCategory._id,
          date: new Date('2026-03-10T09:00:00.000Z'),
          description: 'Bonus Payout + Incentive',
        },
        {
          userId: user1._id,
          type: 'transfer',
          amount: 25000, // 250.00
          accountId: bankAccount._id,
          toAccountId: cashAccount._id,
          date: new Date('2026-03-15T12:00:00.000Z'),
          description: 'ATM Cash Withdrawal',
        },
      ]);

      // Seed 1 transaction for user 2 with matching keyword to test isolation
      await Transaction.create([
        {
          userId: user2._id,
          type: 'expense',
          amount: 80000,
          accountId: bankAccount._id,
          categoryId: foodCategory._id,
          date: new Date('2026-03-02T11:00:00.000Z'),
          description: 'User 2 Grocery Secret',
        },
      ]);
    });

    test('searches case-insensitively with regex special characters without crashing', async () => {
      // Search with brackets and special characters
      const result1 = await txService.getTransactions(user1._id, { q: '[Bulk]' });
      expect(result1.transactions).toHaveLength(1);
      expect(result1.transactions[0].description).toBe('Weekly Organic Grocery [Bulk]');

      // Search with parentheses and %
      const result2 = await txService.getTransactions(user1._id, { q: '(50% off)' });
      expect(result2.transactions).toHaveLength(1);
      expect(result2.transactions[0].description).toBe('Coffee & Snacks (50% off)');

      // Search with +
      const result3 = await txService.getTransactions(user1._id, { q: 'Payout +' });
      expect(result3.transactions).toHaveLength(1);
      expect(result3.transactions[0].description).toBe('Bonus Payout + Incentive');
    });

    test('enforces user isolation during search', async () => {
      const user1Results = await txService.getTransactions(user1._id, { q: 'Grocery' });
      expect(user1Results.transactions).toHaveLength(1);
      expect(user1Results.transactions[0].description).toBe('Weekly Organic Grocery [Bulk]');

      const user2Results = await txService.getTransactions(user2._id, { q: 'Grocery' });
      expect(user2Results.transactions).toHaveLength(1);
      expect(user2Results.transactions[0].description).toBe('User 2 Grocery Secret');
    });

    test('filters by amount min and max in paise', async () => {
      // Between 200.00 (20000) and 1,000.00 (100000) -> should match 25000 and 50000
      const rangeResult = await txService.getTransactions(user1._id, {
        minAmount: 20000,
        maxAmount: 100000,
      });
      expect(rangeResult.transactions).toHaveLength(2);

      // Min amount only: >= 500.00 (50000) -> should match 50000 and 500000
      const minResult = await txService.getTransactions(user1._id, { minAmount: 50000 });
      expect(minResult.transactions).toHaveLength(2);

      // Max amount only: <= 200.00 (20000) -> should match 15000
      const maxResult = await txService.getTransactions(user1._id, { maxAmount: 20000 });
      expect(maxResult.transactions).toHaveLength(1);
      expect(maxResult.transactions[0].description).toBe('Coffee & Snacks (50% off)');
    });

    test('sorts by amount ascending and descending', async () => {
      // Ascending: 15000, 25000, 50000, 500000
      const ascResult = await txService.getTransactions(user1._id, {
        sortBy: 'amount',
        sortOrder: 'asc',
      });
      expect(ascResult.transactions).toHaveLength(4);
      expect(ascResult.transactions.map((t) => t.amount)).toEqual([15000, 25000, 50000, 500000]);

      // Descending: 500000, 50000, 25000, 15000
      const descResult = await txService.getTransactions(user1._id, {
        sortBy: 'amount',
        sortOrder: 'desc',
      });
      expect(descResult.transactions.map((t) => t.amount)).toEqual([500000, 50000, 25000, 15000]);
    });

    test('sorts by date ascending and descending', async () => {
      const ascResult = await txService.getTransactions(user1._id, {
        sortBy: 'date',
        sortOrder: 'asc',
      });
      expect(ascResult.transactions[0].description).toBe('Weekly Organic Grocery [Bulk]');
      expect(ascResult.transactions[3].description).toBe('ATM Cash Withdrawal');

      const descResult = await txService.getTransactions(user1._id, {
        sortBy: 'date',
        sortOrder: 'desc',
      });
      expect(descResult.transactions[0].description).toBe('ATM Cash Withdrawal');
      expect(descResult.transactions[3].description).toBe('Weekly Organic Grocery [Bulk]');
    });

    test('combines search, type, and pagination', async () => {
      const combined = await txService.getTransactions(user1._id, {
        q: 'Grocery',
        type: 'expense',
        page: 1,
        limit: 10,
      });
      expect(combined.transactions).toHaveLength(1);
      expect(combined.pagination.total).toBe(1);
      expect(combined.pagination.totalPages).toBe(1);
    });
  });
});
