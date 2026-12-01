import mongoose from 'mongoose';
import { ACCOUNT_TYPES } from '@finscope/shared/preferences';
import { isPaise } from '@finscope/shared/money';
import { Account } from '../models/Account.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';

export function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Aggregates inflows, outflows, and transaction counts from the transactions collection.
 * Inflows: direct income/refund to account, plus incoming transfers (toAccountId).
 * Outflows: expense and outgoing transfers (accountId).
 */
async function getAccountTransactionStats(userId, accountIds = null) {
  const match = { userId: new mongoose.Types.ObjectId(userId) };
  if (accountIds && accountIds.length > 0) {
    const oids = accountIds.map((id) => new mongoose.Types.ObjectId(id));
    match.$or = [{ accountId: { $in: oids } }, { toAccountId: { $in: oids } }];
  }

  const pipeline = [
    { $match: match },
    {
      $facet: {
        outflows: [
          { $match: { type: { $in: ['expense', 'transfer'] } } },
          { $group: { _id: '$accountId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        ],
        inflowsDirect: [
          { $match: { type: { $in: ['income', 'refund'] } } },
          { $group: { _id: '$accountId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        ],
        inflowsTransfer: [
          { $match: { type: 'transfer' } },
          { $group: { _id: '$toAccountId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        ],
      },
    },
  ];

  const results = await mongoose.connection
    .collection('transactions')
    .aggregate(pipeline)
    .toArray();

  const facet = results[0] || { outflows: [], inflowsDirect: [], inflowsTransfer: [] };

  const outflowsMap = new Map();
  for (const item of facet.outflows) {
    if (item._id) outflowsMap.set(String(item._id), { total: item.total, count: item.count });
  }

  const inflowsDirectMap = new Map();
  for (const item of facet.inflowsDirect) {
    if (item._id) inflowsDirectMap.set(String(item._id), { total: item.total, count: item.count });
  }

  const inflowsTransferMap = new Map();
  for (const item of facet.inflowsTransfer) {
    if (item._id)
      inflowsTransferMap.set(String(item._id), { total: item.total, count: item.count });
  }

  return { outflowsMap, inflowsDirectMap, inflowsTransferMap };
}

function calculateBalance(account, stats) {
  const idStr = String(account._id);
  const outflow = stats.outflowsMap.get(idStr) || { total: 0, count: 0 };
  const inflowDirect = stats.inflowsDirectMap.get(idStr) || { total: 0, count: 0 };
  const inflowTransfer = stats.inflowsTransferMap.get(idStr) || { total: 0, count: 0 };

  const totalInflows = inflowDirect.total + inflowTransfer.total;
  const totalOutflows = outflow.total;
  const currentBalance = account.openingBalance + totalInflows - totalOutflows;
  const transactionCount = outflow.count + inflowDirect.count + inflowTransfer.count;

  return { currentBalance, transactionCount };
}

export function createFinancialAccountService() {
  return {
    async createAccount(userId, { name, type, openingBalance }, meta = {}) {
      const trimmedName = name.trim();
      if (!ACCOUNT_TYPES.includes(type)) {
        throw new AppError(400, 'INVALID_ACCOUNT_TYPE', 'Invalid account type.');
      }
      if (!isPaise(openingBalance)) {
        throw new AppError(
          400,
          'INVALID_OPENING_BALANCE',
          'Opening balance must be integer paise.',
        );
      }
      if (type !== 'Credit Card' && openingBalance < 0) {
        throw new AppError(
          400,
          'INVALID_OPENING_BALANCE',
          'Opening balance cannot be negative for this account type.',
        );
      }

      const existing = await Account.findOne({
        userId,
        name: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i'),
      });
      if (existing) {
        throw new AppError(
          400,
          'DUPLICATE_ACCOUNT_NAME',
          'An account with this name already exists.',
        );
      }

      const account = await Account.create({
        userId,
        name: trimmedName,
        type,
        openingBalance,
        isArchived: false,
      });

      await logActivity({
        userId,
        event: 'financial_account_created',
        ip: meta.ip,
        userAgent: meta.userAgent,
        details: { accountId: account._id, name: account.name, type: account.type },
      });

      return {
        ...account.toObject(),
        currentBalance: account.openingBalance,
        transactionCount: 0,
      };
    },

    async getAccounts(userId, { archived } = {}) {
      const query = { userId };
      if (archived === 'true') {
        query.isArchived = true;
      } else if (archived === 'false') {
        query.isArchived = false;
      }

      const accounts = await Account.find(query).sort({ createdAt: 1 });
      const stats = await getAccountTransactionStats(
        userId,
        accounts.map((a) => a._id),
      );

      let netWorth = 0;
      let totalAssets = 0;
      let totalLiabilities = 0;
      let activeCount = 0;
      let archivedCount = 0;

      const accountsWithBalances = accounts.map((account) => {
        const { currentBalance, transactionCount } = calculateBalance(account, stats);
        if (account.isArchived) {
          archivedCount += 1;
        } else {
          activeCount += 1;
          netWorth += currentBalance;
          if (account.type === 'Credit Card') {
            if (currentBalance < 0) {
              totalLiabilities += Math.abs(currentBalance);
            } else {
              totalAssets += currentBalance;
            }
          } else {
            if (currentBalance >= 0) {
              totalAssets += currentBalance;
            } else {
              totalLiabilities += Math.abs(currentBalance);
            }
          }
        }
        return {
          ...account.toObject(),
          currentBalance,
          transactionCount,
        };
      });

      return {
        accounts: accountsWithBalances,
        summary: {
          netWorth,
          totalAssets,
          totalLiabilities,
          activeCount,
          archivedCount,
        },
      };
    },

    async getAccountById(userId, accountId, { page = 1, limit = 20 } = {}) {
      if (!mongoose.isValidObjectId(accountId)) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const account = await Account.findOne({ _id: accountId, userId });
      if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const stats = await getAccountTransactionStats(userId, [account._id]);
      const { currentBalance, transactionCount } = calculateBalance(account, stats);

      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

      const txFilter = {
        userId: new mongoose.Types.ObjectId(userId),
        $or: [
          { accountId: new mongoose.Types.ObjectId(accountId) },
          { toAccountId: new mongoose.Types.ObjectId(accountId) },
        ],
      };

      const totalTransactions = await mongoose.connection
        .collection('transactions')
        .countDocuments(txFilter);

      const transactions = await mongoose.connection
        .collection('transactions')
        .find(txFilter)
        .sort({ date: -1, createdAt: -1 })
        .skip((parsedPage - 1) * parsedLimit)
        .limit(parsedLimit)
        .toArray();

      return {
        account: {
          ...account.toObject(),
          currentBalance,
          transactionCount,
        },
        transactions,
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total: totalTransactions,
          totalPages: Math.ceil(totalTransactions / parsedLimit) || 1,
        },
      };
    },

    async updateAccount(userId, accountId, { name, type, openingBalance }, meta = {}) {
      if (!mongoose.isValidObjectId(accountId)) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const account = await Account.findOne({ _id: accountId, userId });
      if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const stats = await getAccountTransactionStats(userId, [account._id]);
      const { transactionCount } = calculateBalance(account, stats);

      if (name !== undefined) {
        const trimmedName = name.trim();
        if (trimmedName.toLowerCase() !== account.name.toLowerCase()) {
          const duplicate = await Account.findOne({
            userId,
            _id: mongoose.trusted({ $ne: account._id }),
            name: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i'),
          });
          if (duplicate) {
            throw new AppError(
              400,
              'DUPLICATE_ACCOUNT_NAME',
              'An account with this name already exists.',
            );
          }
        }
        account.name = trimmedName;
      }

      if (type !== undefined) {
        if (!ACCOUNT_TYPES.includes(type)) {
          throw new AppError(400, 'INVALID_ACCOUNT_TYPE', 'Invalid account type.');
        }
        account.type = type;
      }

      if (openingBalance !== undefined) {
        if (!isPaise(openingBalance)) {
          throw new AppError(
            400,
            'INVALID_OPENING_BALANCE',
            'Opening balance must be integer paise.',
          );
        }
        if (transactionCount > 0 && openingBalance !== account.openingBalance) {
          throw new AppError(
            400,
            'OPENING_BALANCE_LOCKED',
            'Opening balance cannot be changed once transactions exist for this account.',
          );
        }
        if (account.type !== 'Credit Card' && openingBalance < 0) {
          throw new AppError(
            400,
            'INVALID_OPENING_BALANCE',
            'Opening balance cannot be negative for this account type.',
          );
        }
        account.openingBalance = openingBalance;
      }

      await account.save();

      await logActivity({
        userId,
        event: 'financial_account_updated',
        ip: meta.ip,
        userAgent: meta.userAgent,
        details: { accountId: account._id, name: account.name },
      });

      const updatedStats = await getAccountTransactionStats(userId, [account._id]);
      const balanceInfo = calculateBalance(account, updatedStats);

      return {
        ...account.toObject(),
        ...balanceInfo,
      };
    },

    async archiveAccount(userId, accountId, meta = {}) {
      if (!mongoose.isValidObjectId(accountId)) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const account = await Account.findOne({ _id: accountId, userId });
      if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      account.isArchived = true;
      await account.save();

      await logActivity({
        userId,
        event: 'financial_account_archived',
        ip: meta.ip,
        userAgent: meta.userAgent,
        details: { accountId: account._id, name: account.name },
      });

      const stats = await getAccountTransactionStats(userId, [account._id]);
      const balanceInfo = calculateBalance(account, stats);

      return {
        ...account.toObject(),
        ...balanceInfo,
      };
    },

    async unarchiveAccount(userId, accountId, meta = {}) {
      if (!mongoose.isValidObjectId(accountId)) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const account = await Account.findOne({ _id: accountId, userId });
      if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      account.isArchived = false;
      await account.save();

      await logActivity({
        userId,
        event: 'financial_account_unarchived',
        ip: meta.ip,
        userAgent: meta.userAgent,
        details: { accountId: account._id, name: account.name },
      });

      const stats = await getAccountTransactionStats(userId, [account._id]);
      const balanceInfo = calculateBalance(account, stats);

      return {
        ...account.toObject(),
        ...balanceInfo,
      };
    },

    async deleteAccount(userId, accountId, meta = {}) {
      if (!mongoose.isValidObjectId(accountId)) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const account = await Account.findOne({ _id: accountId, userId });
      if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
      }

      const txCount = await mongoose.connection.collection('transactions').countDocuments({
        userId: new mongoose.Types.ObjectId(userId),
        $or: [{ accountId: account._id }, { toAccountId: account._id }],
      });

      if (txCount > 0) {
        throw new AppError(
          400,
          'ACCOUNT_HAS_TRANSACTIONS',
          'Cannot delete an account with recorded transactions. Please archive it instead.',
        );
      }

      await Account.deleteOne({ _id: accountId, userId });

      await logActivity({
        userId,
        event: 'financial_account_deleted',
        ip: meta.ip,
        userAgent: meta.userAgent,
        details: { accountId, name: account.name },
      });

      return { success: true, message: 'Account deleted successfully.' };
    },
  };
}
