import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction.js';
import { toPublicTransaction } from './transaction.service.js';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function calculateDeltaPercentage(current, previous) {
  if (previous === 0) {
    if (current === 0) return 0;
    return current > 0 ? 100 : -100;
  }
  const delta = ((current - previous) / Math.abs(previous)) * 100;
  return Math.round(delta * 10) / 10;
}

export function computePeriodDates(period, customStart, customEnd, now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  if (period === 'last-month') {
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    const prevStart = new Date(Date.UTC(year, month - 2, 1, 0, 0, 0, 0));
    const prevEnd = new Date(Date.UTC(year, month - 1, 0, 23, 59, 59, 999));
    return { start, end, prevStart, prevEnd };
  }

  if (period === 'custom') {
    const start = new Date(
      customStart.length === 10 ? `${customStart}T00:00:00.000Z` : customStart,
    );
    const end = new Date(customEnd.length === 10 ? `${customEnd}T23:59:59.999Z` : customEnd);
    const durationMs = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - durationMs);
    return { start, end, prevStart, prevEnd };
  }

  // Default: 'this-month'
  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
  const prevStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const prevEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end, prevStart, prevEnd };
}

export function createDashboardService({ financialAccountService, categoryService } = {}) {
  async function getPeriodCashFlow(userId, pStart, pEnd) {
    const results = await mongoose.connection
      .collection('transactions')
      .aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            date: { $gte: pStart, $lte: pEnd },
          },
        },
        {
          $group: {
            _id: null,
            income: {
              $sum: {
                $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0],
              },
            },
            expenses: {
              $sum: {
                $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0],
              },
            },
            refunds: {
              $sum: {
                $cond: [{ $eq: ['$type', 'refund'] }, '$amount', 0],
              },
            },
          },
        },
      ])
      .toArray();

    const data = results[0] || { income: 0, expenses: 0, refunds: 0 };
    const netExpenses = Math.max(0, data.expenses - data.refunds);
    const netCashFlow = data.income - netExpenses;

    return {
      income: data.income,
      expenses: netExpenses,
      netCashFlow,
    };
  }

  async function getCategoryBreakdown(userId, start, end) {
    if (categoryService) {
      const catTotals = await categoryService.getCategoryTotals(userId, {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        type: 'expense',
      });
      return catTotals.totals
        .filter((t) => t.total > 0)
        .map((t) => ({
          id: t.id,
          name: t.name,
          icon: t.icon,
          color: t.color,
          total: t.total,
          percentage: t.percentage,
        }));
    }

    // Direct aggregation fallback if categoryService not injected
    const results = await mongoose.connection
      .collection('transactions')
      .aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            type: { $in: ['expense', 'refund'] },
            date: { $gte: start, $lte: end },
            categoryId: { $ne: null },
          },
        },
        {
          $group: {
            _id: '$categoryId',
            total: {
              $sum: {
                $cond: [{ $eq: ['$type', 'expense'] }, '$amount', { $multiply: ['$amount', -1] }],
              },
            },
          },
        },
        { $match: { total: { $gt: 0 } } },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: '$cat' },
        { $sort: { total: -1 } },
      ])
      .toArray();

    const overall = results.reduce((acc, item) => acc + item.total, 0);
    return results.map((item) => ({
      id: String(item._id),
      name: item.cat.name,
      icon: item.cat.icon,
      color: item.cat.color,
      total: item.total,
      percentage: overall > 0 ? Math.round((item.total / overall) * 1000) / 10 : 0,
    }));
  }

  async function getMonthlyHistory(userId, end) {
    const sixMonthsAgo = new Date(
      Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5, 1, 0, 0, 0, 0),
    );

    const results = await mongoose.connection
      .collection('transactions')
      .aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            date: { $gte: sixMonthsAgo, $lte: end },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m', date: '$date' },
            },
            income: {
              $sum: {
                $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0],
              },
            },
            expenses: {
              $sum: {
                $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0],
              },
            },
            refunds: {
              $sum: {
                $cond: [{ $eq: ['$type', 'refund'] }, '$amount', 0],
              },
            },
          },
        },
      ])
      .toArray();

    const historyMap = new Map();
    for (const item of results) {
      const netExp = Math.max(0, item.expenses - item.refunds);
      historyMap.set(item._id, { income: item.income, expenses: netExp });
    }

    const months = [];
    for (let i = 5; i >= 0; i -= 1) {
      const mDate = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1));
      const key = `${mDate.getUTCFullYear()}-${String(mDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const entry = historyMap.get(key) || { income: 0, expenses: 0 };
      months.push({
        month: key,
        label: `${MONTH_NAMES[mDate.getUTCMonth()]} ${mDate.getUTCFullYear()}`,
        income: entry.income,
        expenses: entry.expenses,
      });
    }

    return months;
  }

  async function getSpendingTrend(userId, start, end) {
    const results = await mongoose.connection
      .collection('transactions')
      .aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            type: { $in: ['expense', 'refund'] },
            date: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$date' },
            },
            netExpense: {
              $sum: {
                $cond: [{ $eq: ['$type', 'expense'] }, '$amount', { $multiply: ['$amount', -1] }],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    let cumulative = 0;
    return results.map((item) => {
      const amount = Math.max(0, item.netExpense);
      cumulative += amount;
      return {
        date: item._id,
        amount,
        cumulative,
      };
    });
  }

  return {
    async getDashboardSummary(
      userId,
      { period = 'this-month', startDate, endDate } = {},
      { now = new Date() } = {},
    ) {
      const { start, end, prevStart, prevEnd } = computePeriodDates(
        period,
        startDate,
        endDate,
        now,
      );

      // Run parallel queries
      const [
        accountsSummary,
        currentCashFlow,
        previousCashFlow,
        categoryBreakdown,
        monthlyHistory,
        spendingTrend,
        recentDocs,
      ] = await Promise.all([
        financialAccountService
          ? financialAccountService.getAccounts(userId, { archived: 'false' })
          : Promise.resolve({ netWorth: 0, totalAssets: 0, totalLiabilities: 0 }),
        getPeriodCashFlow(userId, start, end),
        getPeriodCashFlow(userId, prevStart, prevEnd),
        getCategoryBreakdown(userId, start, end),
        getMonthlyHistory(userId, end),
        getSpendingTrend(userId, start, end),
        Transaction.find({ userId })
          .sort({ date: -1, _id: -1 })
          .limit(5)
          .populate('accountId', 'name type')
          .populate('toAccountId', 'name type')
          .populate('categoryId', 'name type icon color')
          .populate('attachments', 'originalName mimeType size'),
      ]);

      const incomeDelta = calculateDeltaPercentage(currentCashFlow.income, previousCashFlow.income);
      const expensesDelta = calculateDeltaPercentage(
        currentCashFlow.expenses,
        previousCashFlow.expenses,
      );
      const netCashFlowDelta = calculateDeltaPercentage(
        currentCashFlow.netCashFlow,
        previousCashFlow.netCashFlow,
      );

      return {
        period,
        dateRange: {
          startDate: start.toISOString(),
          endDate: end.toISOString(),
        },
        metrics: {
          totalBalance: accountsSummary?.summary?.netWorth ?? 0,
          totalAssets: accountsSummary?.summary?.totalAssets ?? 0,
          totalLiabilities: accountsSummary?.summary?.totalLiabilities ?? 0,
          income: {
            current: currentCashFlow.income,
            previous: previousCashFlow.income,
            deltaPercentage: incomeDelta,
          },
          expenses: {
            current: currentCashFlow.expenses,
            previous: previousCashFlow.expenses,
            deltaPercentage: expensesDelta,
          },
          netCashFlow: {
            current: currentCashFlow.netCashFlow,
            previous: previousCashFlow.netCashFlow,
            deltaPercentage: netCashFlowDelta,
          },
          savingsProgress: {
            active: false,
            message: 'Savings goals activate in Module 9',
          },
          budgetUtilization: {
            active: false,
            message: 'Budgets activate in Module 8',
          },
        },
        categoryBreakdown,
        monthlyHistory,
        spendingTrend,
        recentTransactions: recentDocs.map(toPublicTransaction),
      };
    },
  };
}
