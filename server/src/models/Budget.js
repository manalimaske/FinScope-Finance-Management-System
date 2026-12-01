import mongoose from 'mongoose';

const categoryLimitSchema = new mongoose.Schema(
  {
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    limit: {
      type: Number,
      required: true,
      min: 1,
    },
    carryForward: {
      type: Boolean,
      default: false,
    },
    carryForwardAmount: {
      type: Number,
      default: 0,
    },
  },
  { _id: false },
);

const budgetAlertSchema = new mongoose.Schema(
  {
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    threshold: {
      type: Number,
      required: true,
    },
    triggeredAt: {
      type: Date,
      default: Date.now,
    },
    spent: {
      type: Number,
      required: true,
    },
    limit: {
      type: Number,
      required: true,
    },
  },
  { _id: false },
);

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
    },
    overallLimit: {
      type: Number,
      required: true,
      min: 1,
    },
    categoryLimits: {
      type: [categoryLimitSchema],
      default: [],
    },
    triggeredAlerts: {
      type: [budgetAlertSchema],
      default: [],
    },
  },
  { timestamps: true },
);

budgetSchema.index({ userId: 1, periodStart: 1 }, { unique: true });
budgetSchema.index({ userId: 1, periodEnd: 1 });
budgetSchema.index({ userId: 1, 'categoryLimits.categoryId': 1 });

export const Budget = mongoose.model('Budget', budgetSchema);

export function toPublicBudget(budget, stats = null) {
  const categoryLimits = Array.isArray(budget.categoryLimits)
    ? budget.categoryLimits.map((cl) => {
        const cat =
          cl.categoryId && typeof cl.categoryId === 'object' && cl.categoryId._id
            ? {
                id: String(cl.categoryId._id),
                name: cl.categoryId.name,
                type: cl.categoryId.type,
                icon: cl.categoryId.icon,
                color: cl.categoryId.color,
              }
            : {
                id: String(cl.categoryId),
              };

        const catStat = stats?.categories?.[String(cl.categoryId?._id || cl.categoryId)];
        const spent = catStat?.spent ?? 0;
        const effectiveLimit = cl.limit + (cl.carryForwardAmount || 0);
        const remaining = effectiveLimit - spent;
        const utilization =
          effectiveLimit > 0 ? Math.round((spent / effectiveLimit) * 1000) / 10 : 0;

        return {
          categoryId: cat.id,
          category: cat.name ? cat : null,
          limit: cl.limit,
          carryForward: Boolean(cl.carryForward),
          carryForwardAmount: cl.carryForwardAmount || 0,
          effectiveLimit,
          spent,
          remaining,
          utilization,
        };
      })
    : [];

  const overallSpent = stats?.overall?.spent ?? 0;
  const overallRemaining = budget.overallLimit - overallSpent;
  const overallUtilization =
    budget.overallLimit > 0 ? Math.round((overallSpent / budget.overallLimit) * 1000) / 10 : 0;

  const triggeredAlerts = Array.isArray(budget.triggeredAlerts)
    ? budget.triggeredAlerts.map((a) => ({
        categoryId: a.categoryId ? String(a.categoryId) : null,
        threshold: a.threshold,
        triggeredAt: a.triggeredAt,
        spent: a.spent,
        limit: a.limit,
      }))
    : [];

  return {
    id: String(budget._id),
    periodStart: budget.periodStart,
    periodEnd: budget.periodEnd,
    overallLimit: budget.overallLimit,
    overallSpent,
    overallRemaining,
    overallUtilization,
    categoryLimits,
    triggeredAlerts,
    createdAt: budget.createdAt,
    updatedAt: budget.updatedAt,
  };
}
