import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';
import { thresholdLabel } from '@finscope/shared/budgets';
import CategoryIcon from '../categories/CategoryIcon.jsx';
import BudgetProgressBar from './BudgetProgressBar.jsx';
import { getUtilizationBadgeClass } from './budgetTheme.js';

export default function CategoryBudgetTable({
  categoryLimits = [],
  overallLimit = 0,
  triggeredAlerts = [],
  currency = 'INR',
  onManageCategories,
}) {
  const totalAllocated = categoryLimits.reduce((sum, cl) => sum + (cl.limit || 0), 0);
  const totalEffective = categoryLimits.reduce(
    (sum, cl) => sum + (cl.effectiveLimit || cl.limit || 0),
    0,
  );
  const totalSpent = categoryLimits.reduce((sum, cl) => sum + (cl.spent || 0), 0);
  const unallocated = Math.max(0, overallLimit - totalAllocated);

  if (categoryLimits.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-text">Category Budgets</h3>
          {onManageCategories && (
            <button
              type="button"
              onClick={onManageCategories}
              className="text-sm font-medium text-primary hover:text-primary-hover"
            >
              Set Category Limits
            </button>
          )}
        </div>
        <p className="mt-4 text-sm text-text-muted">
          No specific category limits set for this period. All spending is tracked under the overall
          budget limit.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      <div className="flex items-center justify-between p-6 border-b border-border">
        <div>
          <h3 className="text-lg font-bold text-text">Planned vs. Actual Spending</h3>
          <p className="text-sm text-text-muted">
            Track individual category limits, carry-forward rollover, and utilization.
          </p>
        </div>
        {onManageCategories && (
          <button
            type="button"
            onClick={onManageCategories}
            className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Adjust Limits
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-text">
          <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase tracking-wider text-text-muted border-b border-border">
            <tr>
              <th scope="col" className="px-6 py-3 font-semibold">
                Category
              </th>
              <th scope="col" className="px-6 py-3 font-semibold">
                Base Limit
              </th>
              <th scope="col" className="px-6 py-3 font-semibold">
                Rollover
              </th>
              <th scope="col" className="px-6 py-3 font-semibold">
                Effective Limit
              </th>
              <th scope="col" className="px-6 py-3 font-semibold">
                Spent
              </th>
              <th scope="col" className="px-6 py-3 font-semibold">
                Remaining
              </th>
              <th scope="col" className="px-6 py-3 font-semibold min-w-[180px]">
                Utilization
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categoryLimits.map((cl) => {
              const catName = cl.category?.name || 'Category';
              const catIcon = cl.category?.icon || 'tag';
              const catColor = cl.category?.color || '#64748B';
              const isOver = cl.spent > cl.effectiveLimit;
              const badgeClass = getUtilizationBadgeClass(cl.utilization);

              // Find alerts for this category
              const catAlerts = triggeredAlerts.filter((a) => a.categoryId === cl.categoryId);
              const highestAlert = catAlerts.length
                ? Math.max(...catAlerts.map((a) => a.threshold))
                : null;

              return (
                <tr
                  key={cl.categoryId}
                  className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
                        style={{ backgroundColor: catColor }}
                      >
                        <CategoryIcon name={catIcon} className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-text">{catName}</p>
                        {highestAlert && highestAlert >= 75 && (
                          <span className="inline-block text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            Alert: {thresholdLabel(highestAlert)}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4 font-medium text-text">
                    {formatPaise(cl.limit, currency)}
                  </td>

                  <td className="px-6 py-4">
                    {cl.carryForwardAmount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        +{formatPaise(cl.carryForwardAmount, currency)}
                      </span>
                    ) : (
                      <span className="text-xs text-text-muted">
                        {cl.carryForward ? 'Enabled (₹0)' : '—'}
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 font-bold text-text">
                    {formatPaise(cl.effectiveLimit, currency)}
                  </td>

                  <td className="px-6 py-4 font-medium text-text">
                    {formatPaise(cl.spent, currency)}
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={`font-semibold ${
                        isOver
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatPaise(Math.abs(cl.remaining), currency)}
                      {isOver && ' over'}
                    </span>
                  </td>

                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <BudgetProgressBar
                        utilization={cl.utilization}
                        showMarkers={false}
                        height="h-2.5"
                        className="flex-1"
                      />
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                      >
                        {cl.utilization}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-slate-50 dark:bg-slate-800/40 border-t border-border font-medium text-xs text-text">
            <tr>
              <td className="px-6 py-3 font-semibold">Total Categories</td>
              <td className="px-6 py-3 font-bold">{formatPaise(totalAllocated, currency)}</td>
              <td className="px-6 py-3">
                {formatPaise(totalEffective - totalAllocated, currency)}
              </td>
              <td className="px-6 py-3 font-bold">{formatPaise(totalEffective, currency)}</td>
              <td className="px-6 py-3 font-bold">{formatPaise(totalSpent, currency)}</td>
              <td className="px-6 py-3 font-bold">
                {formatPaise(totalEffective - totalSpent, currency)}
              </td>
              <td className="px-6 py-3 text-text-muted">
                Unallocated: {formatPaise(unallocated, currency)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

CategoryBudgetTable.propTypes = {
  categoryLimits: PropTypes.arrayOf(
    PropTypes.shape({
      categoryId: PropTypes.string.isRequired,
      category: PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string,
        icon: PropTypes.string,
        color: PropTypes.string,
      }),
      limit: PropTypes.number.isRequired,
      carryForward: PropTypes.bool,
      carryForwardAmount: PropTypes.number,
      effectiveLimit: PropTypes.number.isRequired,
      spent: PropTypes.number.isRequired,
      remaining: PropTypes.number.isRequired,
      utilization: PropTypes.number.isRequired,
    }),
  ),
  overallLimit: PropTypes.number,
  triggeredAlerts: PropTypes.arrayOf(PropTypes.object),
  currency: PropTypes.string,
  onManageCategories: PropTypes.func,
};
