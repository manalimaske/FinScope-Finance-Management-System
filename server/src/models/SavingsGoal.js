import mongoose from 'mongoose';
import { GOAL_STATUSES, GOAL_STATUS_ACTIVE } from '@finscope/shared/goals';

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    targetAmount: {
      type: Number,
      required: true,
      min: 1, // integer paise > 0
    },
    targetDate: {
      type: Date,
      required: true,
    },
    initialSavedAmount: {
      type: Number,
      default: 0,
      min: 0, // integer paise >= 0
    },
    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: GOAL_STATUS_ACTIVE,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    completionNotificationSent: {
      type: Boolean,
      default: false,
    },
    icon: {
      type: String,
      default: 'target',
      maxlength: 50,
    },
    color: {
      type: String,
      default: '#10B981',
      maxlength: 20,
    },
    notes: {
      type: String,
      maxlength: 1000,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

savingsGoalSchema.index({ userId: 1, status: 1 });
savingsGoalSchema.index({ userId: 1, targetDate: 1 });

export function toPublicGoal(doc, derived = {}) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    userId: obj.userId.toString(),
    name: obj.name,
    targetAmount: obj.targetAmount,
    targetDate:
      obj.targetDate instanceof Date
        ? obj.targetDate.toISOString()
        : new Date(obj.targetDate).toISOString(),
    initialSavedAmount: obj.initialSavedAmount ?? 0,
    status: obj.status,
    completedAt: obj.completedAt
      ? obj.completedAt instanceof Date
        ? obj.completedAt.toISOString()
        : new Date(obj.completedAt).toISOString()
      : null,
    completionNotificationSent: !!obj.completionNotificationSent,
    icon: obj.icon ?? 'target',
    color: obj.color ?? '#10B981',
    notes: obj.notes ?? null,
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
    ...derived,
  };
}

export const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);
