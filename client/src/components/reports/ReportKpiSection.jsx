import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

function TrendBadge({ percent, inverse = false }) {
  if (percent === null || percent === undefined) return null;
  const isPositive = percent > 0;
  const isZero = percent === 0;

  // For expenses, an increase is bad (inverse = true)
  const isGood = inverse ? !isPositive && !isZero : isPositive;

  const colorClass = isZero
    ? 'bg-surface-muted text-text-muted'
    : isGood
      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400';

  const arrow = isZero ? '•' : isPositive ? '↑' : '↓';

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${colorClass}`}
    >
      <span>{arrow}</span>
      <span>{Math.abs(percent)}%</span>
    </span>
  );
}

TrendBadge.propTypes = {
  percent: PropTypes.number,
  inverse: PropTypes.bool,
};

export default function ReportKpiSection({ totals = {}, comparison = {}, currency = 'INR' }) {
  const {
    income = 0,
    expense = 0,
    netSavings = 0,
    savingsRate = 0,
    incomeCount = 0,
    expenseCount = 0,
  } = totals;

  const percentageChange = comparison.percentageChange || {};

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Total Income */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Total Income
          </span>
          <TrendBadge percent={percentageChange.income} />
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
          {formatPaise(income, { currency })}
        </p>
        <p className="mt-1 text-xs text-text-muted">
          {incomeCount} transaction{incomeCount === 1 ? '' : 's'}
        </p>
      </div>

      {/* Total Expense */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Total Expenses
          </span>
          <TrendBadge percent={percentageChange.expense} inverse={true} />
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
          {formatPaise(expense, { currency })}
        </p>
        <p className="mt-1 text-xs text-text-muted">
          {expenseCount} transaction{expenseCount === 1 ? '' : 's'}
        </p>
      </div>

      {/* Net Savings */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Net Savings
          </span>
          <TrendBadge percent={percentageChange.netSavings} />
        </div>
        <p
          className={`mt-2 text-2xl font-bold tracking-tight ${
            netSavings >= 0 ? 'text-text' : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {formatPaise(netSavings, { currency })}
        </p>
        <p className="mt-1 text-xs text-text-muted">
          {netSavings >= 0 ? 'Positive cash flow' : 'Deficit in period'}
        </p>
      </div>

      {/* Savings Rate */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Savings Rate
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
              savingsRate >= 20
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : savingsRate > 0
                  ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  : 'bg-surface-muted text-text-muted'
            }`}
          >
            {savingsRate >= 20 ? 'Optimal' : savingsRate > 0 ? 'Moderate' : 'Low'}
          </span>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-primary">{savingsRate}%</p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, savingsRate))}%` }}
          />
        </div>
      </div>
    </div>
  );
}

ReportKpiSection.propTypes = {
  totals: PropTypes.object,
  comparison: PropTypes.object,
  currency: PropTypes.string,
};
