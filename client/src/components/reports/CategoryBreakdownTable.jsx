import { useState } from 'react';
import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function CategoryBreakdownTable({
  categoryBreakdown = [],
  incomeBreakdown = [],
  currency = 'INR',
}) {
  const [activeTab, setActiveTab] = useState('expenses');

  const items = activeTab === 'expenses' ? categoryBreakdown : incomeBreakdown;
  const isExpense = activeTab === 'expenses';

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-text">Category Breakdown</h3>
          <p className="text-xs text-text-muted">
            Detailed distribution of {isExpense ? 'expenses' : 'income'} across categories
          </p>
        </div>
        <div className="flex rounded-lg border border-border bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
              activeTab === 'expenses'
                ? 'bg-surface text-text shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            Expenses ({categoryBreakdown.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('income')}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
              activeTab === 'income'
                ? 'bg-surface text-text shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
          >
            Income Sources ({incomeBreakdown.length})
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">
            No {isExpense ? 'expense' : 'income'} data available for this period.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-text-muted">
                <th className="pb-3 font-semibold">Category</th>
                <th className="pb-3 text-center font-semibold">Transactions</th>
                <th className="pb-3 font-semibold">Share</th>
                <th className="pb-3 text-right font-semibold">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((cat, idx) => (
                <tr
                  key={cat.categoryId || idx}
                  className="hover:bg-surface-muted/50 transition-colors"
                >
                  <td className="py-3 font-medium text-text">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: cat.categoryColor || '#64748B' }}
                      />
                      <span>{cat.categoryName}</span>
                    </div>
                  </td>
                  <td className="py-3 text-center text-text-muted">{cat.count}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, cat.percentage)}%`,
                            backgroundColor:
                              cat.categoryColor || (isExpense ? '#EF4444' : '#10B981'),
                          }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-text-muted">
                        {cat.percentage}%
                      </span>
                    </div>
                  </td>
                  <td
                    className={`py-3 text-right font-bold ${isExpense ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}
                  >
                    {formatPaise(cat.amount, { currency })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

CategoryBreakdownTable.propTypes = {
  categoryBreakdown: PropTypes.array,
  incomeBreakdown: PropTypes.array,
  currency: PropTypes.string,
};
