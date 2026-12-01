import mongoose from 'mongoose';
import {
  RECURRING_FREQUENCIES,
  RECURRING_FREQUENCY_MONTHLY,
  RECURRING_STATUSES,
  RECURRING_STATUS_ACTIVE,
} from '@finscope/shared/recurring';

const recurringRuleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1, // integer paise > 0
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    notes: {
      type: String,
      maxlength: 1000,
      default: null,
    },
    frequency: {
      type: String,
      enum: RECURRING_FREQUENCIES,
      default: RECURRING_FREQUENCY_MONTHLY,
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: RECURRING_STATUSES,
      default: RECURRING_STATUS_ACTIVE,
      index: true,
    },
    lastProcessedDate: {
      type: Date,
      default: null,
    },
    nextOccurrenceDate: {
      type: Date,
      required: true,
      index: true,
    },
    originalStartDay: {
      type: Number,
      min: 1,
      max: 31,
      required: true,
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
  },
  {
    timestamps: true,
  },
);

recurringRuleSchema.index({ userId: 1, status: 1 });
recurringRuleSchema.index({ status: 1, nextOccurrenceDate: 1 });

export function toPublicRecurringRule(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    userId: obj.userId.toString(),
    accountId: obj.accountId?._id ? obj.accountId._id.toString() : obj.accountId?.toString(),
    account: obj.accountId?._id
      ? {
          id: obj.accountId._id.toString(),
          name: obj.accountId.name,
          type: obj.accountId.type,
        }
      : undefined,
    categoryId: obj.categoryId?._id ? obj.categoryId._id.toString() : obj.categoryId?.toString(),
    category: obj.categoryId?._id
      ? {
          id: obj.categoryId._id.toString(),
          name: obj.categoryId.name,
          icon: obj.categoryId.icon,
          color: obj.categoryId.color,
          type: obj.categoryId.type,
        }
      : undefined,
    type: obj.type,
    amount: obj.amount,
    description: obj.description,
    notes: obj.notes ?? null,
    frequency: obj.frequency,
    startDate:
      obj.startDate instanceof Date
        ? obj.startDate.toISOString()
        : new Date(obj.startDate).toISOString(),
    endDate: obj.endDate
      ? obj.endDate instanceof Date
        ? obj.endDate.toISOString()
        : new Date(obj.endDate).toISOString()
      : null,
    status: obj.status,
    lastProcessedDate: obj.lastProcessedDate
      ? obj.lastProcessedDate instanceof Date
        ? obj.lastProcessedDate.toISOString()
        : new Date(obj.lastProcessedDate).toISOString()
      : null,
    nextOccurrenceDate:
      obj.nextOccurrenceDate instanceof Date
        ? obj.nextOccurrenceDate.toISOString()
        : new Date(obj.nextOccurrenceDate).toISOString(),
    originalStartDay: obj.originalStartDay,
    timezone: obj.timezone || 'UTC',
    createdAt: obj.createdAt
      ? obj.createdAt instanceof Date
        ? obj.createdAt.toISOString()
        : new Date(obj.createdAt).toISOString()
      : undefined,
    updatedAt: obj.updatedAt
      ? obj.updatedAt instanceof Date
        ? obj.updatedAt.toISOString()
        : new Date(obj.updatedAt).toISOString()
      : undefined,
  };
}

export const RecurringRule = mongoose.model('RecurringRule', recurringRuleSchema);
