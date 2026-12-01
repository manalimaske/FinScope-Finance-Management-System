import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function BudgetPerformanceTable({ budgetPerformance = [], currency = 'INR' }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div>
        <h3 className="text-base font-bold text-text">Budget Performance</h3>
        <p className="text-xs text-text-muted">
          Active budget limits vs actual spending in this period
        </p>
      </div>

      <div className="mt-4 overflow-x-auto">
        {budgetPerformance.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">
            No active budgets found overlapping this reporting period.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-text-muted">
                <th className="pb-3 font-semibold">Budget</th>
                <th className="pb-3 text-right font-semibold">Limit</th>
                <th className="pb-3 text-right font-semibold">Spent</th>
                <th className="pb-3 text-right font-semibold">Remaining</th>
                <th className="pb-3 font-semibold">Utilization</th>
                <th className="pb-3 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {budgetPerformance.map((b) => {
                const statusBadge =
                  b.status === 'exceeded' ? (
                    <span className="inline-flex rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Exceeded
                    </span>
                  ) : b.status === 'warning' ? (
                    <span className="inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      Near Limit
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      On Track
                    </span>
                  );

                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';

                return (
                  <tr key={b.budgetId} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="py-3 font-medium text-text">{b.name}</td>
                    <td className="py-3 text-right font-semibold text-text">
                      {formatPaise(b.limit, { currency })}
                    </td>
                    <td className="py-3 text-right font-bold text-rose-600 dark:text-rose-400">
                      {formatPaise(b.spent, { currency })}
                    </td>
                    <td className="py-3 text-right text-text-muted">
                      {formatPaise(b.remaining, { currency })}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${Math.min(100, b.utilizationPercent)}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-text-muted">
                          {b.utilizationPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-right">{statusBadge}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

BudgetPerformanceTable.propTypes = {
  budgetPerformance: PropTypes.array,
  currency: PropTypes.string,
};
