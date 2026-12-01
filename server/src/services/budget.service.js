import mongoose from 'mongoose';
import { periodRange } from '@finscope/shared/dates';
import {
  calculateSpent,
  calculateUtilization,
  getCrossedThresholds,
  calculateCarryForward,
  validateCategoryLimitsSum,
} from '@finscope/shared/budgets';
import { Budget, toPublicBudget } from '../models/Budget.js';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';

export function createBudgetService({ notificationService } = {}) {
  async function getUserConfig(userId) {
    const user = await User.findById(userId).lean();
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    const budgetStartDay = user.preferences?.budgetStartDay ?? 1;
    const timeZone = user.preferences?.timezone ?? 'Asia/Kolkata';
    return { budgetStartDay, timeZone };
  }

  /**
   * Aggregates expenses and refunds within a budget's period.
   * Returns overall spent and per-category spent.
   */
  async function aggregatePeriodSpending(userId, periodStart, periodEnd) {
    const raw = await Transaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          date: { $gte: new Date(periodStart), $lt: new Date(periodEnd) },
          type: { $in: ['expense', 'refund'] },
        },
      },
      {
        $group: {
          _id: '$categoryId',
          expenses: {
            $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
          },
          refunds: {
            $sum: { $cond: [{ $eq: ['$type', 'refund'] }, '$amount', 0] },
          },
        },
      },
    ]);

    let totalExpenses = 0;
    let totalRefunds = 0;
    const categories = {};

    for (const item of raw) {
      totalExpenses += item.expenses || 0;
      totalRefunds += item.refunds || 0;
      const catId = item._id ? String(item._id) : null;
      if (catId) {
        categories[catId] = {
          spent: calculateSpent(item.expenses, item.refunds),
          expenses: item.expenses || 0,
          refunds: item.refunds || 0,
        };
      }
    }

    const overallSpent = calculateSpent(totalExpenses, totalRefunds);

    return {
      overall: {
        spent: overallSpent,
        expenses: totalExpenses,
        refunds: totalRefunds,
      },
      categories,
    };
  }

  /**
   * Evaluates alert thresholds against current spending and registers new triggers.
   */
  async function evaluateAlerts(budget, stats, meta = {}) {
    let modified = false;
    const triggeredSet = new Set(
      budget.triggeredAlerts.map(
        (a) => `${a.categoryId ? String(a.categoryId) : 'overall'}:${a.threshold}`,
      ),
    );

    // 1. Overall budget alerts
    const overallUtil = calculateUtilization(stats.overall.spent, budget.overallLimit);
    const overallCrossed = getCrossedThresholds(overallUtil);

    for (const t of overallCrossed) {
      const key = `overall:${t}`;
      if (!triggeredSet.has(key)) {
        const updated = await Budget.findOneAndUpdate(
          {
            _id: budget._id,
            triggeredAlerts: {
              $not: {
                $elemMatch: { categoryId: null, threshold: t },
              },
            },
          },
          {
            $push: {
              triggeredAlerts: {
                categoryId: null,
                threshold: t,
                triggeredAt: new Date(),
                spent: stats.overall.spent,
                limit: budget.overallLimit,
              },
            },
          },
          { new: true },
        );

        if (updated) {
          triggeredSet.add(key);
          budget.triggeredAlerts = updated.triggeredAlerts;

          await logActivity({
            userId: budget.userId,
            event: 'budget_alert_triggered',
            context: meta || {},
            details: {
              budgetId: budget._id,
              categoryId: null,
              threshold: t,
              spent: stats.overall.spent,
              limit: budget.overallLimit,
            },
          });

          if (notificationService) {
            const type = t >= 100 ? 'budget_exceeded' : 'budget_threshold';
            const title =
              t >= 100 ? 'Overall Budget Exceeded!' : `Overall Budget Alert: ${t}% Reached`;
            const message = `Your overall budget spending has reached ${t}% of your set limit.`;
            await notificationService.notifyUser({
              userId: budget.userId,
              type,
              title,
              message,
              data: {
                budgetId: budget._id,
                threshold: t,
                spent: stats.overall.spent,
                limit: budget.overallLimit,
              },
              actionUrl: '/app/budgets',
              actionLabel: 'View Budgets',
            });
          }
        }
      }
    }

    // 2. Category budget alerts
    if (Array.isArray(budget.categoryLimits)) {
      for (const cl of budget.categoryLimits) {
        const catIdStr = String(cl.categoryId._id || cl.categoryId);
        const catSpent = stats.categories[catIdStr]?.spent ?? 0;
        const effectiveLimit = cl.limit + (cl.carryForwardAmount || 0);
        const catUtil = calculateUtilization(catSpent, effectiveLimit);
        const catCrossed = getCrossedThresholds(catUtil);

        for (const t of catCrossed) {
          const key = `${catIdStr}:${t}`;
          if (!triggeredSet.has(key)) {
            const targetCatId = cl.categoryId._id || cl.categoryId;
            const updated = await Budget.findOneAndUpdate(
              {
                _id: budget._id,
                triggeredAlerts: {
                  $not: {
                    $elemMatch: { categoryId: targetCatId, threshold: t },
                  },
                },
              },
              {
                $push: {
                  triggeredAlerts: {
                    categoryId: targetCatId,
                    threshold: t,
                    triggeredAt: new Date(),
                    spent: catSpent,
                    limit: effectiveLimit,
                  },
                },
              },
              { new: true },
            );

            if (updated) {
              triggeredSet.add(key);
              budget.triggeredAlerts = updated.triggeredAlerts;

              await logActivity({
                userId: budget.userId,
                event: 'budget_alert_triggered',
                context: meta || {},
                details: {
                  budgetId: budget._id,
                  categoryId: targetCatId,
                  threshold: t,
                  spent: catSpent,
                  limit: effectiveLimit,
                },
              });

              if (notificationService) {
                const type = t >= 100 ? 'budget_exceeded' : 'budget_threshold';
                const catName = cl.categoryId?.name || 'Category';
                const title =
                  t >= 100 ? `${catName} Budget Exceeded!` : `${catName} Budget Alert: ${t}% Reached`;
                const message = `Your spending for "${catName}" has reached ${t}% of its limit.`;
                await notificationService.notifyUser({
                  userId: budget.userId,
                  type,
                  title,
                  message,
                  data: {
                    budgetId: budget._id,
                    categoryId: targetCatId,
                    threshold: t,
                    spent: catSpent,
                    limit: effectiveLimit,
                  },
                  actionUrl: '/app/budgets',
                  actionLabel: 'View Budgets',
                });
              }
            }
          }
        }
      }
    }
  }

  /**
   * Validates category limits against user ownership and expense type.
   */
  async function validateCategoryLimits(userId, categoryLimits) {
    if (!Array.isArray(categoryLimits) || categoryLimits.length === 0) {
      return [];
    }

    const catIds = categoryLimits.map((c) => new mongoose.Types.ObjectId(c.categoryId));
    const categories = await Category.find({
      _id: mongoose.trusted({ $in: catIds }),
      userId,
    }).lean();

    if (categories.length !== categoryLimits.length) {
      throw new AppError(
        400,
        'INVALID_BUDGET_CATEGORY',
        'One or more categories do not exist or belong to another user.',
      );
    }

    for (const cat of categories) {
      if (cat.type !== 'expense') {
        throw new AppError(
          400,
          'CATEGORY_TYPE_MISMATCH',
          `Budget category "${cat.name}" must be an expense category.`,
        );
      }
    }

    return categoryLimits;
  }

  /**
   * Computes carry-forward amounts from the preceding period's budget.
   */
  async function applyCarryForward(userId, periodStart, categoryLimits) {
    if (!Array.isArray(categoryLimits) || categoryLimits.length === 0) {
      return categoryLimits;
    }

    // Find preceding budget
    const prevBudget = await Budget.findOne({
      userId,
      periodEnd: mongoose.trusted({ $lte: new Date(periodStart) }),
    })
      .sort({ periodEnd: -1 })
      .lean();

    if (!prevBudget) {
      return categoryLimits.map((cl) => ({
        ...cl,
        carryForwardAmount: 0,
      }));
    }

    // Aggregate spending for preceding budget
    const prevStats = await aggregatePeriodSpending(
      userId,
      prevBudget.periodStart,
      prevBudget.periodEnd,
    );

    return categoryLimits.map((cl) => {
      if (!cl.carryForward) {
        return { ...cl, carryForwardAmount: 0 };
      }

      const prevCategory = prevBudget.categoryLimits.find(
        (pcl) => String(pcl.categoryId) === String(cl.categoryId),
      );

      if (!prevCategory) {
        return { ...cl, carryForwardAmount: 0 };
      }

      const prevEffectiveLimit = prevCategory.limit + (prevCategory.carryForwardAmount || 0);
      const prevSpent = prevStats.categories[String(cl.categoryId)]?.spent ?? 0;
      const unused = calculateCarryForward(prevEffectiveLimit, prevSpent);

      return {
        ...cl,
        carryForwardAmount: unused,
      };
    });
  }

  return {
    async createBudget(userId, data, meta = {}) {
      const { budgetStartDay, timeZone } = await getUserConfig(userId);

      // 1. Determine period
      let periodStart;
      let periodEnd;

      if (data.periodStart && data.periodEnd) {
        periodStart = new Date(data.periodStart);
        periodEnd = new Date(data.periodEnd);
        if (periodStart >= periodEnd) {
          throw new AppError(400, 'INVALID_PERIOD', 'periodStart must be before periodEnd.');
        }
      } else {
        const refDate = data.periodDate ? new Date(data.periodDate) : new Date();
        const range = periodRange(refDate, timeZone, budgetStartDay);
        periodStart = range.start;
        periodEnd = range.end;
      }

      // 2. Validate category limits
      const rawCategoryLimits = data.categoryLimits || [];
      if (!validateCategoryLimitsSum(rawCategoryLimits, data.overallLimit)) {
        throw new AppError(
          400,
          'CATEGORY_LIMITS_EXCEED_OVERALL',
          'Sum of category limits cannot exceed overall budget limit.',
        );
      }
      await validateCategoryLimits(userId, rawCategoryLimits);

      // 3. Check for overlapping periods
      const overlap = await Budget.findOne({
        userId,
        periodStart: mongoose.trusted({ $lt: periodEnd }),
        periodEnd: mongoose.trusted({ $gt: periodStart }),
      }).lean();

      if (overlap) {
        throw new AppError(
          409,
          'BUDGET_PERIOD_CONFLICT',
          'A budget already exists that overlaps with this period.',
        );
      }

      // 4. Calculate carry-forward amounts
      const categoryLimits = await applyCarryForward(userId, periodStart, rawCategoryLimits);

      // 5. Create budget document
      const budget = new Budget({
        userId,
        periodStart,
        periodEnd,
        overallLimit: data.overallLimit,
        categoryLimits,
        triggeredAlerts: [],
      });

      await budget.save();
      await budget.populate('categoryLimits.categoryId');

      // 6. Aggregate existing spending and evaluate alerts
      const stats = await aggregatePeriodSpending(userId, periodStart, periodEnd);
      await evaluateAlerts(budget, stats, meta);

      await logActivity({
        userId,
        event: 'budget_created',
        context: meta || {},
        details: {
          budgetId: budget._id,
          periodStart,
          periodEnd,
          overallLimit: budget.overallLimit,
        },
      });

      return toPublicBudget(budget, stats);
    },

    async getCurrentBudget(userId) {
      const { budgetStartDay, timeZone } = await getUserConfig(userId);
      const { start, end } = periodRange(new Date(), timeZone, budgetStartDay);

      const budget = await Budget.findOne({
        userId,
        periodStart: mongoose.trusted({ $lte: new Date() }),
        periodEnd: mongoose.trusted({ $gt: new Date() }),
      }).populate('categoryLimits.categoryId');

      if (!budget) {
        return {
          budget: null,
          currentPeriod: {
            periodStart: start,
            periodEnd: end,
          },
        };
      }

      const stats = await aggregatePeriodSpending(userId, budget.periodStart, budget.periodEnd);
      await evaluateAlerts(budget, stats);

      return {
        budget: toPublicBudget(budget, stats),
        currentPeriod: {
          periodStart: budget.periodStart,
          periodEnd: budget.periodEnd,
        },
      };
    },

    async getBudgets(userId, query = {}) {
      const page = query.page || 1;
      const limit = query.limit || 20;
      const skip = (page - 1) * limit;

      const filter = { userId };
      if (query.periodDate) {
        const date = new Date(query.periodDate);
        filter.periodStart = mongoose.trusted({ $lte: date });
        filter.periodEnd = mongoose.trusted({ $gt: date });
      }

      const [budgets, total] = await Promise.all([
        Budget.find(filter)
          .sort({ periodStart: -1 })
          .skip(skip)
          .limit(limit)
          .populate('categoryLimits.categoryId'),
        Budget.countDocuments(filter),
      ]);

      const items = await Promise.all(
        budgets.map(async (budget) => {
          const stats = await aggregatePeriodSpending(userId, budget.periodStart, budget.periodEnd);
          return toPublicBudget(budget, stats);
        }),
      );

      return {
        budgets: items,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      };
    },

    async getBudgetById(userId, budgetId) {
      if (!mongoose.Types.ObjectId.isValid(budgetId)) {
        throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
      }

      const budget = await Budget.findOne({ _id: budgetId, userId }).populate(
        'categoryLimits.categoryId',
      );

      if (!budget) {
        throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
      }

      const stats = await aggregatePeriodSpending(userId, budget.periodStart, budget.periodEnd);
      await evaluateAlerts(budget, stats);

      return toPublicBudget(budget, stats);
    },

    async updateBudget(userId, budgetId, data, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(budgetId)) {
        throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
      }

      const budget = await Budget.findOne({ _id: budgetId, userId });
      if (!budget) {
        throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
      }

      const newOverallLimit = data.overallLimit ?? budget.overallLimit;

      if (data.categoryLimits !== undefined) {
        if (!validateCategoryLimitsSum(data.categoryLimits, newOverallLimit)) {
          throw new AppError(
            400,
            'CATEGORY_LIMITS_EXCEED_OVERALL',
            'Sum of category limits cannot exceed overall budget limit.',
          );
        }
        await validateCategoryLimits(userId, data.categoryLimits);
        const categoryLimitsWithCarry = await applyCarryForward(
          userId,
          budget.periodStart,
          data.categoryLimits,
        );
        budget.categoryLimits = categoryLimitsWithCarry;
      } else if (data.overallLimit !== undefined) {
        if (!validateCategoryLimitsSum(budget.categoryLimits, data.overallLimit)) {
          throw new AppError(
            400,
            'CATEGORY_LIMITS_EXCEED_OVERALL',
            'Sum of category limits cannot exceed overall budget limit.',
          );
        }
      }

      if (data.overallLimit !== undefined) {
        budget.overallLimit = data.overallLimit;
      }

      await budget.save();
      await budget.populate('categoryLimits.categoryId');

      const stats = await aggregatePeriodSpending(userId, budget.periodStart, budget.periodEnd);
      await evaluateAlerts(budget, stats, meta);

      await logActivity({
        userId,
        event: 'budget_updated',
        context: meta || {},
        details: {
          budgetId: budget._id,
          overallLimit: budget.overallLimit,
        },
      });

      return toPublicBudget(budget, stats);
    },

    async deleteBudget(userId, budgetId, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(budgetId)) {
        throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
      }

      const budget = await Budget.findOneAndDelete({ _id: budgetId, userId });
      if (!budget) {
        throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found.');
      }

      await logActivity({
        userId,
        event: 'budget_deleted',
        context: meta || {},
        details: {
          budgetId,
        },
      });

      return { id: String(budgetId) };
    },

    async recalculateAlertsForDate(userId, date, meta = {}) {
      if (!date) return;
      const targetDate = new Date(date);
      const budget = await Budget.findOne({
        userId,
        periodStart: mongoose.trusted({ $lte: targetDate }),
        periodEnd: mongoose.trusted({ $gt: targetDate }),
      }).populate('categoryLimits.categoryId');

      if (!budget) return;

      const stats = await aggregatePeriodSpending(userId, budget.periodStart, budget.periodEnd);
      await evaluateAlerts(budget, stats, meta);
    },
  };
}
