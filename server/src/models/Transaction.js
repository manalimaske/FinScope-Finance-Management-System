import mongoose from 'mongoose';
import { TRANSACTION_TYPES } from '@finscope/shared/transactions';

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: true,
      index: true,
    },
    amount: { type: Number, required: true }, // Integer paise > 0
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    toAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    date: { type: Date, required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
    attachments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attachment' }],
    refundOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', default: null },
    recurringRuleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecurringRule',
      default: null,
      index: true,
    },
    idempotencyKey: { type: String, trim: true, maxlength: 128, default: null },
  },
  { timestamps: true },
);

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, accountId: 1 });
transactionSchema.index({ userId: 1, categoryId: 1 });
transactionSchema.index(
  { recurringRuleId: 1, date: 1 },
  {
    unique: true,
    partialFilterExpression: { recurringRuleId: { $type: 'objectId' } },
  },
);
transactionSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
);

export const Transaction = mongoose.model('Transaction', transactionSchema);
