import mongoose from 'mongoose';
import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { createFinancialAccountService } from '../../src/services/financialAccount.service.js';
import { Account } from '../../src/models/Account.js';

describe('Financial Account Service', () => {
  let service;
  let user1;
  let user2;

  beforeAll(async () => {
    await connectTestDb();
    service = createFinancialAccountService();
    user1 = await createUser({ email: 'user1_unit@example.com' });
    user2 = await createUser({ email: 'user2_unit@example.com' });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Account.deleteMany({});
    await mongoose.connection.collection('transactions').deleteMany({});
  });

  describe('createAccount', () => {
    test('creates a Bank account with positive opening balance', async () => {
      const account = await service.createAccount(user1._id, {
        name: 'HDFC Savings',
        type: 'Bank',
        openingBalance: 500000,
      });

      expect(account.name).toBe('HDFC Savings');
      expect(account.type).toBe('Bank');
      expect(account.openingBalance).toBe(500000);
      expect(account.currentBalance).toBe(500000);
      expect(account.isArchived).toBe(false);
      expect(account.transactionCount).toBe(0);
    });

    test('creates a Credit Card with negative opening balance', async () => {
      const account = await service.createAccount(user1._id, {
        name: 'Axis Platinum',
        type: 'Credit Card',
        openingBalance: -150000,
      });

      expect(account.name).toBe('Axis Platinum');
      expect(account.type).toBe('Credit Card');
      expect(account.openingBalance).toBe(-150000);
      expect(account.currentBalance).toBe(-150000);
    });

    test('rejects negative opening balance for non-credit-card accounts', async () => {
      await expect(
        service.createAccount(user1._id, {
          name: 'Cash In Hand',
          type: 'Cash',
          openingBalance: -5000,
        }),
      ).rejects.toThrow('Opening balance cannot be negative for this account type.');
    });

    test('rejects duplicate account names per user (case-insensitive)', async () => {
      await service.createAccount(user1._id, {
        name: 'Main Checking',
        type: 'Bank',
        openingBalance: 10000,
      });

      await expect(
        service.createAccount(user1._id, {
          name: 'main checking',
          type: 'Bank',
          openingBalance: 20000,
        }),
      ).rejects.toThrow('An account with this name already exists.');
    });

    test('allows identical account name for a different user', async () => {
      await service.createAccount(user1._id, {
        name: 'Main Checking',
        type: 'Bank',
        openingBalance: 10000,
      });

      const acc2 = await service.createAccount(user2._id, {
        name: 'Main Checking',
        type: 'Bank',
        openingBalance: 30000,
      });

      expect(acc2.userId.toString()).toBe(user2._id.toString());
      expect(acc2.name).toBe('Main Checking');
    });
  });

  describe('getAccounts & derived balance calculation', () => {
    test('derives balances accurately with inflows and outflows', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'Salary Account',
        type: 'Bank',
        openingBalance: 100000, // 1000.00
      });

      const card = await service.createAccount(user1._id, {
        name: 'Visa Card',
        type: 'Credit Card',
        openingBalance: -50000, // -500.00
      });

      // Insert simulated transactions:
      // 1. Income of 20000 to Salary Account
      // 2. Expense of 5000 from Salary Account
      // 3. Transfer of 10000 from Salary Account to Visa Card
      // 4. Refund of 2000 to Visa Card
      await mongoose.connection.collection('transactions').insertMany([
        {
          userId: user1._id,
          accountId: acc._id,
          type: 'income',
          amount: 20000,
          date: new Date(),
        },
        {
          userId: user1._id,
          accountId: acc._id,
          type: 'expense',
          amount: 5000,
          date: new Date(),
        },
        {
          userId: user1._id,
          accountId: acc._id,
          toAccountId: card._id,
          type: 'transfer',
          amount: 10000,
          date: new Date(),
        },
        {
          userId: user1._id,
          accountId: card._id,
          type: 'refund',
          amount: 2000,
          date: new Date(),
        },
      ]);

      const result = await service.getAccounts(user1._id);
      expect(result.accounts).toHaveLength(2);

      const salaryResult = result.accounts.find((a) => a._id.toString() === acc._id.toString());
      // Salary: 100,000 + 20,000 (inflow) - 5,000 (outflow) - 10,000 (transfer out) = 105,000
      expect(salaryResult.currentBalance).toBe(105000);
      expect(salaryResult.transactionCount).toBe(3);

      const cardResult = result.accounts.find((a) => a._id.toString() === card._id.toString());
      // Visa: -50,000 + 10,000 (transfer in) + 2,000 (refund) = -38,000
      expect(cardResult.currentBalance).toBe(-38000);
      expect(cardResult.transactionCount).toBe(2);

      // Summary
      // Net worth: 105,000 + (-38,000) = 67,000
      expect(result.summary.netWorth).toBe(67000);
      expect(result.summary.totalAssets).toBe(105000);
      expect(result.summary.totalLiabilities).toBe(38000);
      expect(result.summary.activeCount).toBe(2);
      expect(result.summary.archivedCount).toBe(0);
    });

    test('filters archived accounts', async () => {
      await service.createAccount(user1._id, {
        name: 'Active Bank',
        type: 'Bank',
        openingBalance: 10000,
      });
      const toArchive = await service.createAccount(user1._id, {
        name: 'Old Wallet',
        type: 'Wallet',
        openingBalance: 2000,
      });

      await service.archiveAccount(user1._id, toArchive._id);

      const activeList = await service.getAccounts(user1._id, { archived: 'false' });
      expect(activeList.accounts).toHaveLength(1);
      expect(activeList.accounts[0].name).toBe('Active Bank');

      const archivedList = await service.getAccounts(user1._id, { archived: 'true' });
      expect(archivedList.accounts).toHaveLength(1);
      expect(archivedList.accounts[0].name).toBe('Old Wallet');

      const allList = await service.getAccounts(user1._id, { archived: 'all' });
      expect(allList.accounts).toHaveLength(2);
    });
  });

  describe('updateAccount', () => {
    test('updates name and type', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });

      const updated = await service.updateAccount(user1._id, acc._id, {
        name: 'Renamed Bank',
        type: 'Other',
      });

      expect(updated.name).toBe('Renamed Bank');
      expect(updated.type).toBe('Other');
    });

    test('allows updating opening balance when 0 transactions exist', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });

      const updated = await service.updateAccount(user1._id, acc._id, {
        openingBalance: 50000,
      });

      expect(updated.openingBalance).toBe(50000);
      expect(updated.currentBalance).toBe(50000);
    });

    test('rejects updating opening balance when transactions exist', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        accountId: acc._id,
        type: 'expense',
        amount: 500,
        date: new Date(),
      });

      await expect(
        service.updateAccount(user1._id, acc._id, {
          openingBalance: 50000,
        }),
      ).rejects.toThrow(
        'Opening balance cannot be changed once transactions exist for this account.',
      );
    });
  });

  describe('archive and unarchive', () => {
    test('archives and unarchives successfully', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'My Bank',
        type: 'Bank',
        openingBalance: 1000,
      });

      const archived = await service.archiveAccount(user1._id, acc._id);
      expect(archived.isArchived).toBe(true);

      const unarchived = await service.unarchiveAccount(user1._id, acc._id);
      expect(unarchived.isArchived).toBe(false);
    });
  });

  describe('deleteAccount', () => {
    test('deletes account when 0 transactions exist', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'Temporary Account',
        type: 'Other',
        openingBalance: 0,
      });

      const res = await service.deleteAccount(user1._id, acc._id);
      expect(res.success).toBe(true);

      const found = await Account.findById(acc._id);
      expect(found).toBeNull();
    });

    test('rejects deletion when transactions exist', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'Active Account',
        type: 'Bank',
        openingBalance: 1000,
      });

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        accountId: acc._id,
        type: 'income',
        amount: 1000,
        date: new Date(),
      });

      await expect(service.deleteAccount(user1._id, acc._id)).rejects.toThrow(
        'Cannot delete an account with recorded transactions. Please archive it instead.',
      );
    });

    test('prevents user from accessing or modifying another user account', async () => {
      const acc = await service.createAccount(user1._id, {
        name: 'User 1 Bank',
        type: 'Bank',
        openingBalance: 1000,
      });

      await expect(service.getAccountById(user2._id, acc._id)).rejects.toThrow(
        'Account not found.',
      );
      await expect(service.updateAccount(user2._id, acc._id, { name: 'Hacked' })).rejects.toThrow(
        'Account not found.',
      );
      await expect(service.archiveAccount(user2._id, acc._id)).rejects.toThrow(
        'Account not found.',
      );
      await expect(service.deleteAccount(user2._id, acc._id)).rejects.toThrow('Account not found.');
    });
  });
});
