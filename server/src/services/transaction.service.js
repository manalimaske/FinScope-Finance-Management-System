import fs from 'node:fs';
import mongoose from 'mongoose';
import { escapeRegex } from '@finscope/shared/search';
import { MAX_TRANSACTION_ATTACHMENTS } from '@finscope/shared/transactions';
import { Account } from '../models/Account.js';
import { Attachment } from '../models/Attachment.js';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { logActivity } from './activity.service.js';

export function toPublicTransaction(tx) {
  const account =
    tx.accountId && typeof tx.accountId === 'object' && tx.accountId._id
      ? {
          id: String(tx.accountId._id),
          name: tx.accountId.name,
          type: tx.accountId.type,
        }
      : tx.accountId
        ? String(tx.accountId)
        : null;

  const toAccount =
    tx.toAccountId && typeof tx.toAccountId === 'object' && tx.toAccountId._id
      ? {
          id: String(tx.toAccountId._id),
          name: tx.toAccountId.name,
          type: tx.toAccountId.type,
        }
      : tx.toAccountId
        ? String(tx.toAccountId)
        : null;

  const category =
    tx.categoryId && typeof tx.categoryId === 'object' && tx.categoryId._id
      ? {
          id: String(tx.categoryId._id),
          name: tx.categoryId.name,
          type: tx.categoryId.type,
          icon: tx.categoryId.icon,
          color: tx.categoryId.color,
        }
      : tx.categoryId
        ? String(tx.categoryId)
        : null;

  const attachments = Array.isArray(tx.attachments)
    ? tx.attachments.map((att) =>
        att && typeof att === 'object' && att._id
          ? {
              id: String(att._id),
              originalName: att.originalName,
              mimeType: att.mimeType,
              size: att.size,
            }
          : String(att),
      )
    : [];

  return {
    id: String(tx._id),
    type: tx.type,
    amount: tx.amount,
    account,
    toAccount,
    category,
    date: tx.date,
    description: tx.description,
    notes: tx.notes || null,
    attachments,
    refundOf: tx.refundOf ? String(tx.refundOf) : null,
    recurringRuleId: tx.recurringRuleId ? String(tx.recurringRuleId) : null,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };
}

export function createTransactionService({ budgetService, notificationService } = {}) {
  return {
    async createTransaction(userId, body, { idempotencyKey, meta } = {}) {
      // 1. Idempotency check
      if (idempotencyKey && typeof idempotencyKey === 'string') {
        const trimmedKey = idempotencyKey.trim();
        if (trimmedKey.length > 0) {
          const existing = await Transaction.findOne({
            userId,
            idempotencyKey: trimmedKey,
          })
            .populate('accountId', 'name type')
            .populate('toAccountId', 'name type')
            .populate('categoryId', 'name type icon color')
            .populate('attachments', 'originalName mimeType size');

          if (existing) {
            return {
              transaction: toPublicTransaction(existing),
              isDuplicate: true,
            };
          }
        }
      }

      // 2. Validate date (no future dates)
      const txDate = new Date(body.date);
      if (Number.isNaN(txDate.getTime())) {
        throw new AppError(400, 'INVALID_DATE', 'Invalid date format.');
      }
      if (txDate.getTime() > Date.now() + 60 * 1000) {
        // Allow up to 1 minute clock skew
        throw new AppError(
          400,
          'FUTURE_DATE_NOT_ALLOWED',
          'Future-dated transactions are not allowed.',
        );
      }

      // 3. Validate source account
      if (!mongoose.Types.ObjectId.isValid(body.accountId)) {
        throw new AppError(400, 'INVALID_ACCOUNT_ID', 'Invalid source account ID.');
      }
      const account = await Account.findOne({ _id: body.accountId, userId });
      if (!account) {
        throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Source account not found.');
      }
      if (account.isArchived) {
        throw new AppError(
          400,
          'ACCOUNT_ARCHIVED',
          'Cannot create transaction for an archived account.',
        );
      }

      // 4. Validate transfer specifics
      if (body.type === 'transfer') {
        if (!body.toAccountId) {
          throw new AppError(
            400,
            'DESTINATION_ACCOUNT_REQUIRED',
            'Destination account is required for transfers.',
          );
        }
        if (String(body.accountId) === String(body.toAccountId)) {
          throw new AppError(
            400,
            'SAME_ACCOUNT_TRANSFER',
            'Source and destination accounts must be different.',
          );
        }
        if (!mongoose.Types.ObjectId.isValid(body.toAccountId)) {
          throw new AppError(400, 'INVALID_TO_ACCOUNT_ID', 'Invalid destination account ID.');
        }
        const toAccount = await Account.findOne({ _id: body.toAccountId, userId });
        if (!toAccount) {
          throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Destination account not found.');
        }
        if (toAccount.isArchived) {
          throw new AppError(400, 'ACCOUNT_ARCHIVED', 'Cannot transfer to an archived account.');
        }
        if (body.categoryId) {
          throw new AppError(400, 'INVALID_CATEGORY', 'Transfers cannot have a category.');
        }
      } else {
        // Non-transfer: income, expense, refund
        if (!body.categoryId) {
          throw new AppError(
            400,
            'CATEGORY_REQUIRED',
            'Category is required for this transaction type.',
          );
        }
        if (!mongoose.Types.ObjectId.isValid(body.categoryId)) {
          throw new AppError(400, 'INVALID_CATEGORY_ID', 'Invalid category ID.');
        }
        const category = await Category.findOne({ _id: body.categoryId, userId });
        if (!category) {
          throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
        }
        if (category.isArchived) {
          throw new AppError(
            400,
            'CATEGORY_ARCHIVED',
            'Cannot create transaction with an archived category.',
          );
        }

        if (body.type === 'expense' && category.type !== 'expense') {
          throw new AppError(
            400,
            'CATEGORY_TYPE_MISMATCH',
            'Expense transactions must use an expense category.',
          );
        }
        if (body.type === 'income' && category.type !== 'income') {
          throw new AppError(
            400,
            'CATEGORY_TYPE_MISMATCH',
            'Income transactions must use an income category.',
          );
        }
        if (body.type === 'refund') {
          if (category.type !== 'expense') {
            throw new AppError(
              400,
              'REFUND_CATEGORY_MUST_BE_EXPENSE',
              'Refund transactions must use an expense category.',
            );
          }
          if (body.refundOf) {
            if (!mongoose.Types.ObjectId.isValid(body.refundOf)) {
              throw new AppError(400, 'INVALID_REFUND_TARGET', 'Invalid refund target ID.');
            }
            const original = await Transaction.findOne({ _id: body.refundOf, userId });
            if (!original || original.type !== 'expense') {
              throw new AppError(
                400,
                'INVALID_REFUND_TARGET',
                'Refunded transaction must be an existing expense transaction.',
              );
            }
          }
        }
      }

      // 5. Validate attachments
      const attachmentIds = body.attachments || [];
      if (attachmentIds.length > MAX_TRANSACTION_ATTACHMENTS) {
        throw new AppError(
          400,
          'TOO_MANY_ATTACHMENTS',
          `Cannot attach more than ${MAX_TRANSACTION_ATTACHMENTS} receipts.`,
        );
      }
      if (attachmentIds.length > 0) {
        const oids = attachmentIds.map((id) => new mongoose.Types.ObjectId(id));
        const foundAttachments = await Attachment.find({
          _id: mongoose.trusted({ $in: oids }),
          userId,
        });
        if (foundAttachments.length !== attachmentIds.length) {
          throw new AppError(
            400,
            'INVALID_ATTACHMENTS',
            'One or more attachments are invalid or belong to another user.',
          );
        }
      }

      // 6. Create document in transaction
      let result;
      try {
        result = await withTransaction(async (session) => {
          const txDoc = {
            userId,
            type: body.type,
            amount: body.amount,
            accountId: body.accountId,
            toAccountId: body.type === 'transfer' ? body.toAccountId : null,
            categoryId: body.type !== 'transfer' ? body.categoryId : null,
            date: txDate,
            description: body.description.trim(),
            notes: body.notes ? body.notes.trim() : null,
            attachments: attachmentIds,
            refundOf: body.type === 'refund' && body.refundOf ? body.refundOf : null,
            recurringRuleId: body.recurringRuleId || null,
          };
          if (
            idempotencyKey &&
            typeof idempotencyKey === 'string' &&
            idempotencyKey.trim().length > 0
          ) {
            txDoc.idempotencyKey = idempotencyKey.trim();
          }

          const [createdTx] = await Transaction.create([txDoc], { session });

          if (attachmentIds.length > 0) {
            const oids = attachmentIds.map((id) => new mongoose.Types.ObjectId(id));
            await Attachment.updateMany(
              { _id: mongoose.trusted({ $in: oids }), userId },
              { $set: { transactionId: createdTx._id } },
              { session },
            );
          }

          await logActivity(
            {
              userId,
              event: 'transaction_created',
              context: meta,
              details: {
                transactionId: createdTx._id,
                type: createdTx.type,
                amount: createdTx.amount,
              },
            },
            { session },
          );

          return createdTx;
        });
      } catch (err) {
        if (
          err.code === 11000 &&
          idempotencyKey &&
          (err.keyPattern?.idempotencyKey || err.message?.includes('idempotencyKey'))
        ) {
          const existing = await Transaction.findOne({
            userId,
            idempotencyKey: idempotencyKey.trim(),
          })
            .populate('accountId', 'name type')
            .populate('toAccountId', 'name type')
            .populate('categoryId', 'name type icon color')
            .populate('attachments', 'originalName mimeType size');

          if (existing) {
            return {
              transaction: toPublicTransaction(existing),
              isDuplicate: true,
            };
          }
        }
        throw err;
      }

      if (budgetService) {
        await budgetService.recalculateAlertsForDate(userId, result.date, meta);
      }

      if (notificationService && result.type === 'expense' && result.categoryId) {
        await notificationService.checkUnusualSpending({
          userId,
          categoryId: result.categoryId,
          amount: result.amount,
          date: result.date,
          description: result.description,
        });
      }

      const populated = await Transaction.findById(result._id)
        .populate('accountId', 'name type')
        .populate('toAccountId', 'name type')
        .populate('categoryId', 'name type icon color')
        .populate('attachments', 'originalName mimeType size');

      return {
        transaction: toPublicTransaction(populated),
        isDuplicate: false,
      };
    },

    async getTransactions(userId, query = {}) {
      const filter = { userId: new mongoose.Types.ObjectId(userId) };

      // Search description (case-insensitive, escaped regex)
      if (query.q && typeof query.q === 'string') {
        const trimmed = query.q.trim();
        if (trimmed.length > 0) {
          const safeRegex = escapeRegex(trimmed);
          filter.description = mongoose.trusted({ $regex: safeRegex, $options: 'i' });
        }
      }

      if (query.type) {
        filter.type = query.type;
      }
      if (query.accountId && mongoose.Types.ObjectId.isValid(query.accountId)) {
        const accId = new mongoose.Types.ObjectId(query.accountId);
        filter.$or = [{ accountId: accId }, { toAccountId: accId }];
      }
      if (query.categoryId && mongoose.Types.ObjectId.isValid(query.categoryId)) {
        filter.categoryId = new mongoose.Types.ObjectId(query.categoryId);
      }

      // Amount min/max filtering (in integer paise)
      if (query.minAmount !== undefined && query.maxAmount !== undefined) {
        filter.amount = mongoose.trusted({
          $gte: Number(query.minAmount),
          $lte: Number(query.maxAmount),
        });
      } else if (query.minAmount !== undefined) {
        filter.amount = mongoose.trusted({ $gte: Number(query.minAmount) });
      } else if (query.maxAmount !== undefined) {
        filter.amount = mongoose.trusted({ $lte: Number(query.maxAmount) });
      }

      // Date range filtering
      if (query.startDate && query.endDate) {
        const start = new Date(query.startDate);
        const end =
          query.endDate.length === 10
            ? new Date(query.endDate + 'T23:59:59.999Z')
            : new Date(query.endDate);
        filter.date = mongoose.trusted({ $gte: start, $lte: end });
      } else if (query.startDate) {
        filter.date = mongoose.trusted({ $gte: new Date(query.startDate) });
      } else if (query.endDate) {
        const end =
          query.endDate.length === 10
            ? new Date(query.endDate + 'T23:59:59.999Z')
            : new Date(query.endDate);
        filter.date = mongoose.trusted({ $lte: end });
      }

      const page = Math.max(1, parseInt(query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
      const skip = (page - 1) * limit;

      const sortDir = query.sortOrder === 'asc' ? 1 : -1;
      let sort = { date: -1, _id: -1 };
      if (query.sortBy === 'amount') {
        sort = { amount: sortDir, date: -1, _id: -1 };
      } else {
        sort = { date: sortDir, _id: sortDir };
      }

      const [total, docs] = await Promise.all([
        Transaction.countDocuments(filter),
        Transaction.find(filter)
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .populate('accountId', 'name type')
          .populate('toAccountId', 'name type')
          .populate('categoryId', 'name type icon color')
          .populate('attachments', 'originalName mimeType size'),
      ]);

      return {
        transactions: docs.map(toPublicTransaction),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    },

    async getTransactionById(userId, transactionId) {
      if (!mongoose.Types.ObjectId.isValid(transactionId)) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
      }

      const tx = await Transaction.findOne({ _id: transactionId, userId })
        .populate('accountId', 'name type')
        .populate('toAccountId', 'name type')
        .populate('categoryId', 'name type icon color')
        .populate('attachments', 'originalName mimeType size');

      if (!tx) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
      }

      return toPublicTransaction(tx);
    },

    async updateTransaction(userId, transactionId, body, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(transactionId)) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
      }

      const tx = await Transaction.findOne({ _id: transactionId, userId });
      if (!tx) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
      }

      const oldDate = tx.date;
      const targetType = body.type || tx.type;

      // Validate date if changed
      if (body.date !== undefined) {
        const txDate = new Date(body.date);
        if (Number.isNaN(txDate.getTime())) {
          throw new AppError(400, 'INVALID_DATE', 'Invalid date format.');
        }
        if (txDate.getTime() > Date.now() + 60 * 1000) {
          throw new AppError(
            400,
            'FUTURE_DATE_NOT_ALLOWED',
            'Future-dated transactions are not allowed.',
          );
        }
        tx.date = txDate;
      }

      // Validate amount if changed
      if (body.amount !== undefined) {
        if (!Number.isInteger(body.amount) || body.amount <= 0) {
          throw new AppError(400, 'INVALID_AMOUNT', 'Amount must be a positive integer in paise.');
        }
        tx.amount = body.amount;
      }

      // Validate source account
      if (body.accountId !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(body.accountId)) {
          throw new AppError(400, 'INVALID_ACCOUNT_ID', 'Invalid source account ID.');
        }
        const account = await Account.findOne({ _id: body.accountId, userId });
        if (!account) {
          throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Source account not found.');
        }
        tx.accountId = account._id;
      }

      // Handle type change or specifics
      tx.type = targetType;
      if (targetType === 'transfer') {
        const destId = body.toAccountId !== undefined ? body.toAccountId : tx.toAccountId;
        if (!destId) {
          throw new AppError(
            400,
            'DESTINATION_ACCOUNT_REQUIRED',
            'Destination account is required for transfers.',
          );
        }
        if (String(tx.accountId) === String(destId)) {
          throw new AppError(
            400,
            'SAME_ACCOUNT_TRANSFER',
            'Source and destination accounts must be different.',
          );
        }
        const toAccount = await Account.findOne({ _id: destId, userId });
        if (!toAccount) {
          throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Destination account not found.');
        }
        tx.toAccountId = toAccount._id;
        tx.categoryId = null;
        tx.refundOf = null;
      } else {
        tx.toAccountId = null;
        const catId = body.categoryId !== undefined ? body.categoryId : tx.categoryId;
        if (!catId) {
          throw new AppError(
            400,
            'CATEGORY_REQUIRED',
            'Category is required for this transaction type.',
          );
        }
        const category = await Category.findOne({ _id: catId, userId });
        if (!category) {
          throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
        }
        if (targetType === 'expense' && category.type !== 'expense') {
          throw new AppError(
            400,
            'CATEGORY_TYPE_MISMATCH',
            'Expense transactions must use an expense category.',
          );
        }
        if (targetType === 'income' && category.type !== 'income') {
          throw new AppError(
            400,
            'CATEGORY_TYPE_MISMATCH',
            'Income transactions must use an income category.',
          );
        }
        if (targetType === 'refund') {
          if (category.type !== 'expense') {
            throw new AppError(
              400,
              'REFUND_CATEGORY_MUST_BE_EXPENSE',
              'Refund transactions must use an expense category.',
            );
          }
        }
        tx.categoryId = category._id;
      }

      if (body.description !== undefined) {
        tx.description = body.description.trim();
      }
      if (body.notes !== undefined) {
        tx.notes = body.notes ? body.notes.trim() : null;
      }

      // Attachments update
      if (body.attachments !== undefined) {
        if (body.attachments.length > MAX_TRANSACTION_ATTACHMENTS) {
          throw new AppError(
            400,
            'TOO_MANY_ATTACHMENTS',
            `Cannot attach more than ${MAX_TRANSACTION_ATTACHMENTS} receipts.`,
          );
        }
        const oids = body.attachments.map((id) => new mongoose.Types.ObjectId(id));
        const found = await Attachment.find({
          _id: mongoose.trusted({ $in: oids }),
          userId,
        });
        if (found.length !== body.attachments.length) {
          throw new AppError(
            400,
            'INVALID_ATTACHMENTS',
            'One or more attachments are invalid or belong to another user.',
          );
        }

        // Unlink old attachments no longer present
        await Attachment.updateMany(
          { transactionId: tx._id, _id: mongoose.trusted({ $nin: oids }) },
          { $set: { transactionId: null } },
        );
        // Link new attachments
        await Attachment.updateMany(
          { _id: mongoose.trusted({ $in: oids }) },
          { $set: { transactionId: tx._id } },
        );
        tx.attachments = oids;
      }

      await tx.save();

      await logActivity({
        userId,
        event: 'transaction_updated',
        context: meta,
        details: { transactionId: tx._id, type: tx.type, amount: tx.amount },
      });

      if (budgetService) {
        await budgetService.recalculateAlertsForDate(userId, tx.date, meta);
        if (oldDate && oldDate.getTime() !== tx.date.getTime()) {
          await budgetService.recalculateAlertsForDate(userId, oldDate, meta);
        }
      }

      const updated = await Transaction.findById(tx._id)
        .populate('accountId', 'name type')
        .populate('toAccountId', 'name type')
        .populate('categoryId', 'name type icon color')
        .populate('attachments', 'originalName mimeType size');

      return toPublicTransaction(updated);
    },

    async deleteTransaction(userId, transactionId, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(transactionId)) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
      }

      const tx = await Transaction.findOne({ _id: transactionId, userId });
      if (!tx) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
      }

      const txDate = tx.date;

      // Clean up attachments associated with this transaction
      const attachments = await Attachment.find({ transactionId: tx._id, userId });
      for (const att of attachments) {
        if (fs.existsSync(att.path)) {
          await fs.promises.unlink(att.path).catch(() => {});
        }
      }
      await Attachment.deleteMany({ transactionId: tx._id, userId });

      await Transaction.deleteOne({ _id: tx._id });

      await logActivity({
        userId,
        event: 'transaction_deleted',
        context: meta,
        details: { transactionId: tx._id, type: tx.type, amount: tx.amount },
      });

      if (budgetService) {
        await budgetService.recalculateAlertsForDate(userId, txDate, meta);
      }

      return { success: true, id: String(tx._id) };
    },
  };
}
