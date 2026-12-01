import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function HighestSpendingCard({
  highestSpendingCategory,
  highestSpendingMonth,
  cashFlowTimeline = [],
  currency = 'INR',
}) {
  const peakMonthData = cashFlowTimeline.find((m) => m.month === highestSpendingMonth);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Top Expense Category */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Peak Spending Category
        </span>
        {highestSpendingCategory ? (
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl font-bold text-white shadow-sm"
                style={{ backgroundColor: highestSpendingCategory.categoryColor || '#64748B' }}
              >
                {highestSpendingCategory.categoryName.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-bold text-text">{highestSpendingCategory.categoryName}</p>
                <p className="text-xs text-text-muted">
                  {highestSpendingCategory.count} transaction
                  {highestSpendingCategory.count === 1 ? '' : 's'} •{' '}
                  {highestSpendingCategory.percentage}% of all expenses
                </p>
              </div>
            </div>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400">
              {formatPaise(highestSpendingCategory.amount, { currency })}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-text-muted">No expenses recorded in this period.</p>
        )}
      </div>

      {/* Top Expense Month */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Peak Spending Month
        </span>
        {highestSpendingMonth && peakMonthData ? (
          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-text">{highestSpendingMonth}</p>
              <p className="text-xs text-text-muted">
                Net cash flow: {formatPaise(peakMonthData.net, { currency })}
              </p>
            </div>
            <p className="text-lg font-bold text-rose-600 dark:text-rose-400">
              {formatPaise(peakMonthData.expense, { currency })}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-text-muted">No peak month data available.</p>
        )}
      </div>
    </div>
  );
}

HighestSpendingCard.propTypes = {
  highestSpendingCategory: PropTypes.object,
  highestSpendingMonth: PropTypes.string,
  cashFlowTimeline: PropTypes.array,
  currency: PropTypes.string,
};
