import mongoose from 'mongoose';

const goalContributionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SavingsGoal',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1, // integer paise > 0
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    notes: {
      type: String,
      maxlength: 500,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

goalContributionSchema.index({ userId: 1, goalId: 1, date: -1 });

export function toPublicContribution(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    goalId: obj.goalId.toString(),
    amount: obj.amount,
    date: obj.date instanceof Date ? obj.date.toISOString() : new Date(obj.date).toISOString(),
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
  };
}

export const GoalContribution = mongoose.model('GoalContribution', goalContributionSchema);
