import { useState } from 'react';
import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';
import BudgetProgressBar from './BudgetProgressBar.jsx';
import CategoryIcon from '../categories/CategoryIcon.jsx';

export default function BudgetHistoryList({ budgets = [], currency = 'INR' }) {
  const [expandedId, setExpandedId] = useState(null);

  if (budgets.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center text-text-muted">
        <p className="text-sm">No historical budgets recorded yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="p-6 border-b border-border">
        <h3 className="text-lg font-bold text-text">Budget History</h3>
        <p className="text-sm text-text-muted">
          Review your spending performance across previous budget periods.
        </p>
      </div>

      <div className="divide-y divide-border">
        {budgets.map((b) => {
          const isExpanded = expandedId === b.id;
          const startFormatted = new Date(b.periodStart).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
          const endFormatted = new Date(
            new Date(b.periodEnd).getTime() - 24 * 60 * 60 * 1000,
          ).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });

          const isOver = b.overallSpent > b.overallLimit;

          return (
            <div
              key={b.id}
              className="transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
            >
              <button
                type="button"
                className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between p-5 gap-4 cursor-pointer select-none"
                onClick={() => setExpandedId(isExpanded ? null : b.id)}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-text text-base">
                      {startFormatted} – {endFormatted}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                        isOver
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {isOver ? 'Over Budget' : 'Under Budget'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    Limit: {formatPaise(b.overallLimit, currency)} • Spent:{' '}
                    {formatPaise(b.overallSpent, currency)}
                  </p>
                </div>

                <div className="flex items-center gap-4 min-w-[200px]">
                  <div className="flex-1">
                    <div className="flex justify-between text-xs text-text-muted mb-1">
                      <span>Utilization</span>
                      <span className="font-bold">{b.overallUtilization}%</span>
                    </div>
                    <BudgetProgressBar
                      utilization={b.overallUtilization}
                      showMarkers={false}
                      height="h-2"
                    />
                  </div>

                  <svg
                    className={`h-5 w-5 text-text-muted transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </div>
              </button>

              {/* Expanded Category Breakdown */}
              {isExpanded && b.categoryLimits?.length > 0 && (
                <div className="px-5 pb-5 pt-1 bg-slate-50/70 dark:bg-slate-800/50 border-t border-border/60">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
                    Category Breakdown
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {b.categoryLimits.map((cl) => {
                      const catName = cl.category?.name || 'Category';
                      const catColor = cl.category?.color || '#64748B';
                      const catIcon = cl.category?.icon || 'tag';

                      return (
                        <div
                          key={cl.categoryId}
                          className="rounded-xl border border-border bg-card p-3 shadow-2xs"
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <div
                              className="flex h-6 w-6 items-center justify-center rounded-md text-white text-xs"
                              style={{ backgroundColor: catColor }}
                            >
                              <CategoryIcon name={catIcon} className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-xs font-medium text-text truncate">
                              {catName}
                            </span>
                            <span className="ml-auto text-xs font-bold text-text">
                              {cl.utilization}%
                            </span>
                          </div>

                          <BudgetProgressBar
                            utilization={cl.utilization}
                            showMarkers={false}
                            height="h-1.5"
                          />

                          <div className="mt-2 flex justify-between text-[11px] text-text-muted">
                            <span>Spent: {formatPaise(cl.spent, currency)}</span>
                            <span>Limit: {formatPaise(cl.effectiveLimit, currency)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

BudgetHistoryList.propTypes = {
  budgets: PropTypes.arrayOf(PropTypes.object),
  currency: PropTypes.string,
};
