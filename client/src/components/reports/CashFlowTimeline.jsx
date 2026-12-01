import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function CashFlowTimeline({ cashFlowTimeline = [], currency = 'INR' }) {
  if (cashFlowTimeline.length === 0) return null;

  const maxAmount = Math.max(
    ...cashFlowTimeline.map((item) => Math.max(item.income, item.expense, 1)),
  );

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div>
        <h3 className="text-base font-bold text-text">Cash Flow Progression</h3>
        <p className="text-xs text-text-muted">
          Monthly trajectory of income, expenses, and net cash flow
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {cashFlowTimeline.map((item) => {
          const incomeWidth = Math.round((item.income / maxAmount) * 100);
          const expenseWidth = Math.round((item.expense / maxAmount) * 100);

          return (
            <div key={item.month} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-text">
                <span>{item.month}</span>
                <span
                  className={
                    item.net >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  Net: {formatPaise(item.net, { currency })}
                </span>
              </div>

              {/* Inflow bar */}
              <div className="flex items-center gap-2">
                <span className="w-14 text-2xs uppercase text-emerald-600 dark:text-emerald-400 font-bold">
                  Inflow
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${incomeWidth}%` }}
                  />
                </div>
                <span className="w-24 text-right text-xs text-text-muted">
                  {formatPaise(item.income, { currency })}
                </span>
              </div>

              {/* Outflow bar */}
              <div className="flex items-center gap-2">
                <span className="w-14 text-2xs uppercase text-rose-600 dark:text-rose-400 font-bold">
                  Outflow
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${expenseWidth}%` }}
                  />
                </div>
                <span className="w-24 text-right text-xs text-text-muted">
                  {formatPaise(item.expense, { currency })}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

CashFlowTimeline.propTypes = {
  cashFlowTimeline: PropTypes.array,
  currency: PropTypes.string,
};
