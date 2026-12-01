import { daysInMonth, localDateParts } from './dates.js';

export const REPORT_PRESETS = [
  'this_month',
  'last_month',
  'last_3_months',
  'last_6_months',
  'this_year',
  'last_year',
  'custom',
];

export const REPORT_PRESET_LABELS = {
  this_month: 'This Month',
  last_month: 'Last Month',
  last_3_months: 'Last 3 Months',
  last_6_months: 'Last 6 Months',
  this_year: 'This Year',
  last_year: 'Last Year',
  custom: 'Custom Range',
};

function pad2(num) {
  return String(num).padStart(2, '0');
}

export function formatDateString(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Computes { startDate, endDate } in 'YYYY-MM-DD' format for a given preset.
 */
export function computeReportDateRange(
  preset,
  { customStart, customEnd, now = new Date(), timeZone = 'UTC' } = {},
) {
  const { year, month } = localDateParts(now, timeZone);

  switch (preset) {
    case 'this_month': {
      const endDay = daysInMonth(year, month);
      return {
        startDate: formatDateString(year, month, 1),
        endDate: formatDateString(year, month, endDay),
      };
    }
    case 'last_month': {
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonth = month === 1 ? 12 : month - 1;
      const endDay = daysInMonth(prevYear, prevMonth);
      return {
        startDate: formatDateString(prevYear, prevMonth, 1),
        endDate: formatDateString(prevYear, prevMonth, endDay),
      };
    }
    case 'last_3_months': {
      // From 1st of month (month - 2) to end of current month
      let startYear = year;
      let startMonth = month - 2;
      while (startMonth < 1) {
        startMonth += 12;
        startYear -= 1;
      }
      const endDay = daysInMonth(year, month);
      return {
        startDate: formatDateString(startYear, startMonth, 1),
        endDate: formatDateString(year, month, endDay),
      };
    }
    case 'last_6_months': {
      // From 1st of month (month - 5) to end of current month
      let startYear = year;
      let startMonth = month - 5;
      while (startMonth < 1) {
        startMonth += 12;
        startYear -= 1;
      }
      const endDay = daysInMonth(year, month);
      return {
        startDate: formatDateString(startYear, startMonth, 1),
        endDate: formatDateString(year, month, endDay),
      };
    }
    case 'this_year': {
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
      };
    }
    case 'last_year': {
      return {
        startDate: `${year - 1}-01-01`,
        endDate: `${year - 1}-12-31`,
      };
    }
    case 'custom': {
      if (!customStart || !customEnd) {
        throw new Error('customStart and customEnd are required for custom preset');
      }
      if (customStart > customEnd) {
        throw new Error('customStart must be less than or equal to customEnd');
      }
      return {
        startDate: customStart,
        endDate: customEnd,
      };
    }
    default:
      throw new Error(`Unknown report preset: ${preset}`);
  }
}

/**
 * Computes preceding comparison period { startDate, endDate } of equivalent length.
 */
export function computePreviousComparisonRange(startDate, endDate, preset = null) {
  if (preset === 'this_month') {
    const [year, month] = startDate.split('-').map(Number);
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    return {
      startDate: formatDateString(prevYear, prevMonth, 1),
      endDate: formatDateString(prevYear, prevMonth, daysInMonth(prevYear, prevMonth)),
    };
  }

  if (preset === 'last_month') {
    const [year, month] = startDate.split('-').map(Number);
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    return {
      startDate: formatDateString(prevYear, prevMonth, 1),
      endDate: formatDateString(prevYear, prevMonth, daysInMonth(prevYear, prevMonth)),
    };
  }

  if (preset === 'this_year' || preset === 'last_year') {
    const [startYear] = startDate.split('-').map(Number);
    return {
      startDate: `${startYear - 1}-01-01`,
      endDate: `${startYear - 1}-12-31`,
    };
  }

  // Days-based duration shift for custom ranges or multi-month presets
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const durationMs = end.getTime() - start.getTime() + 86400000;
  const prevEndMs = start.getTime() - 86400000;
  const prevStartMs = prevEndMs - durationMs + 86400000;

  const prevStart = new Date(prevStartMs);
  const prevEnd = new Date(prevEndMs);

  return {
    startDate: prevStart.toISOString().slice(0, 10),
    endDate: prevEnd.toISOString().slice(0, 10),
  };
}

/**
 * Neutralizes CSV formula injection characters (=, +, -, @, \t, \r)
 * per OWASP guidelines and formats according to RFC 4180.
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  const needsFormulaEscape = /^[=+\-@\t\r]/.test(stringValue);
  const sanitized = needsFormulaEscape ? `'${stringValue}` : stringValue;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function formatCsvRow(fields) {
  return fields.map(sanitizeCsvCell).join(',');
}

/**
 * Calculates comprehensive report aggregates and metrics from transactions, accounts, and budgets.
 * Enforces the SPEC invariant: Report totals MUST strictly equal the sum of underlying transactions.
 */
export function calculateReportSummary({
  transactions = [],
  accounts = [],
  budgets = [],
  previousTransactions = [],
}) {
  const incomeTransactions = transactions.filter((t) => t.type === 'income');
  const expenseTransactions = transactions.filter((t) => t.type === 'expense');
  const transferTransactions = transactions.filter((t) => t.type === 'transfer');

  const totalIncome = incomeTransactions.reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = expenseTransactions.reduce((acc, t) => acc + t.amount, 0);
  const netSavings = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100 * 10) / 10) : 0;

  // Prior period comparisons
  const prevIncome = previousTransactions
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const prevExpense = previousTransactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);
  const prevNetSavings = prevIncome - prevExpense;
  const prevSavingsRate =
    prevIncome > 0 ? Math.max(0, Math.round((prevNetSavings / prevIncome) * 100 * 10) / 10) : 0;

  const deltaIncome = totalIncome - prevIncome;
  const deltaExpense = totalExpense - prevExpense;
  const deltaNetSavings = netSavings - prevNetSavings;
  const incomeChangePercent =
    prevIncome > 0 ? Math.round((deltaIncome / prevIncome) * 100 * 10) / 10 : null;
  const expenseChangePercent =
    prevExpense > 0 ? Math.round((deltaExpense / prevExpense) * 100 * 10) / 10 : null;
  const netSavingsChangePercent =
    prevNetSavings !== 0
      ? Math.round((deltaNetSavings / Math.abs(prevNetSavings)) * 100 * 10) / 10
      : null;

  // Breakdown by expense category
  const expenseByCategory = {};
  for (const t of expenseTransactions) {
    const key = t.categoryId ? String(t.categoryId) : 'uncategorized';
    if (!expenseByCategory[key]) {
      expenseByCategory[key] = {
        categoryId: t.categoryId ?? null,
        categoryName: t.categoryName || 'Uncategorized',
        categoryIcon: t.categoryIcon || 'other',
        categoryColor: t.categoryColor || '#64748B',
        amount: 0,
        count: 0,
      };
    }
    expenseByCategory[key].amount += t.amount;
    expenseByCategory[key].count += 1;
  }

  const categoryBreakdown = Object.values(expenseByCategory)
    .map((item) => ({
      ...item,
      percentage: totalExpense > 0 ? Math.round((item.amount / totalExpense) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Breakdown by income source
  const incomeBySource = {};
  for (const t of incomeTransactions) {
    const key = t.categoryId ? String(t.categoryId) : 'uncategorized';
    if (!incomeBySource[key]) {
      incomeBySource[key] = {
        categoryId: t.categoryId ?? null,
        categoryName: t.categoryName || 'Other Income',
        categoryIcon: t.categoryIcon || 'other',
        categoryColor: t.categoryColor || '#10B981',
        amount: 0,
        count: 0,
      };
    }
    incomeBySource[key].amount += t.amount;
    incomeBySource[key].count += 1;
  }

  const incomeBreakdown = Object.values(incomeBySource)
    .map((item) => ({
      ...item,
      percentage: totalIncome > 0 ? Math.round((item.amount / totalIncome) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Highest spending category
  const highestSpendingCategory = categoryBreakdown[0] ?? null;

  // Cash flow timeline & highest spending month
  const monthlyFlow = {};
  for (const t of transactions) {
    const dateStr = typeof t.date === 'string' ? t.date : t.date?.toISOString?.().slice(0, 10);
    if (!dateStr) continue;
    const monthKey = dateStr.slice(0, 7); // 'YYYY-MM'
    if (!monthlyFlow[monthKey]) {
      monthlyFlow[monthKey] = {
        month: monthKey,
        income: 0,
        expense: 0,
        net: 0,
      };
    }
    if (t.type === 'income') monthlyFlow[monthKey].income += t.amount;
    if (t.type === 'expense') monthlyFlow[monthKey].expense += t.amount;
    monthlyFlow[monthKey].net = monthlyFlow[monthKey].income - monthlyFlow[monthKey].expense;
  }

  const cashFlowTimeline = Object.values(monthlyFlow).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  let highestSpendingMonth = null;
  let maxMonthExpense = 0;
  for (const item of cashFlowTimeline) {
    if (item.expense > maxMonthExpense) {
      maxMonthExpense = item.expense;
      highestSpendingMonth = item.month;
    }
  }

  // Account balances & period changes
  const accountBalances = accounts.map((acc) => {
    const accId = String(acc._id || acc.id);
    let inflow = 0;
    let outflow = 0;
    for (const t of transactions) {
      const srcId = t.accountId ? String(t.accountId) : null;
      const dstId = t.toAccountId ? String(t.toAccountId) : null;
      if (t.type === 'income' && srcId === accId) inflow += t.amount;
      if (t.type === 'expense' && srcId === accId) outflow += t.amount;
      if (t.type === 'transfer') {
        if (srcId === accId) outflow += t.amount;
        if (dstId === accId) inflow += t.amount;
      }
    }
    return {
      accountId: accId,
      name: acc.name,
      type: acc.type,
      currentBalance: acc.currentBalance ?? acc.balance ?? 0,
      inflow,
      outflow,
      netChange: inflow - outflow,
    };
  });

  // Budget performance in period
  const budgetPerformance = budgets.map((b) => {
    const limit = b.amount ?? b.limit ?? 0;
    let spent = 0;
    for (const t of expenseTransactions) {
      if (b.categoryId && String(t.categoryId) === String(b.categoryId)) {
        spent += t.amount;
      }
    }
    const remaining = Math.max(0, limit - spent);
    const utilizationPercent = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;
    const status = spent > limit ? 'exceeded' : spent >= limit * 0.8 ? 'warning' : 'under';

    return {
      budgetId: String(b._id || b.id),
      name: b.name || b.categoryName || 'Budget',
      limit,
      spent,
      remaining,
      utilizationPercent,
      status,
    };
  });

  return {
    totals: {
      income: totalIncome,
      expense: totalExpense,
      netSavings,
      savingsRate,
      transactionCount: transactions.length,
      incomeCount: incomeTransactions.length,
      expenseCount: expenseTransactions.length,
      transferCount: transferTransactions.length,
    },
    comparison: {
      previous: {
        income: prevIncome,
        expense: prevExpense,
        netSavings: prevNetSavings,
        savingsRate: prevSavingsRate,
        transactionCount: previousTransactions.length,
      },
      delta: {
        income: deltaIncome,
        expense: deltaExpense,
        netSavings: deltaNetSavings,
      },
      percentageChange: {
        income: incomeChangePercent,
        expense: expenseChangePercent,
        netSavings: netSavingsChangePercent,
      },
    },
    categoryBreakdown,
    incomeBreakdown,
    highestSpendingCategory,
    highestSpendingMonth,
    cashFlowTimeline,
    accountBalances,
    budgetPerformance,
  };
}
