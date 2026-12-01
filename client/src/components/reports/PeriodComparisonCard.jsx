import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function PeriodComparisonCard({
  totals = {},
  comparison = {},
  dateRange = {},
  previousDateRange = {},
  currency = 'INR',
}) {
  const prev = comparison.previous || {};
  const delta = comparison.delta || {};
  const pct = comparison.percentageChange || {};

  const rows = [
    {
      metric: 'Income',
      current: totals.income ?? 0,
      previous: prev.income ?? 0,
      diff: delta.income ?? 0,
      percent: pct.income,
      inverse: false,
    },
    {
      metric: 'Expenses',
      current: totals.expense ?? 0,
      previous: prev.expense ?? 0,
      diff: delta.expense ?? 0,
      percent: pct.expense,
      inverse: true, // Lower expenses is good
    },
    {
      metric: 'Net Savings',
      current: totals.netSavings ?? 0,
      previous: prev.netSavings ?? 0,
      diff: delta.netSavings ?? 0,
      percent: pct.netSavings,
      inverse: false,
    },
  ];

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div>
        <h3 className="text-base font-bold text-text">Period Comparison</h3>
        <p className="text-xs text-text-muted">
          Current ({dateRange.startDate || ''} to {dateRange.endDate || ''}) vs Previous (
          {previousDateRange.startDate || ''} to {previousDateRange.endDate || ''})
        </p>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-text-muted">
              <th className="pb-3 font-semibold">Metric</th>
              <th className="pb-3 text-right font-semibold">Current Period</th>
              <th className="pb-3 text-right font-semibold">Previous Period</th>
              <th className="pb-3 text-right font-semibold">Variance</th>
              <th className="pb-3 text-right font-semibold">Change (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => {
              const isPositive = row.diff > 0;
              const isZero = row.diff === 0;
              const isGood = row.inverse ? !isPositive && !isZero : isPositive;

              const badgeColor = isZero
                ? 'text-text-muted'
                : isGood
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-rose-600 dark:text-rose-400 font-bold';

              return (
                <tr key={row.metric} className="hover:bg-surface-muted/50 transition-colors">
                  <td className="py-3 font-medium text-text">{row.metric}</td>
                  <td className="py-3 text-right font-semibold text-text">
                    {formatPaise(row.current, { currency })}
                  </td>
                  <td className="py-3 text-right text-text-muted">
                    {formatPaise(row.previous, { currency })}
                  </td>
                  <td className={`py-3 text-right ${badgeColor}`}>
                    {row.diff > 0 ? '+' : ''}
                    {formatPaise(row.diff, { currency })}
                  </td>
                  <td className={`py-3 text-right ${badgeColor}`}>
                    {row.percent !== null && row.percent !== undefined
                      ? `${row.percent > 0 ? '+' : ''}${row.percent}%`
                      : 'N/A'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

PeriodComparisonCard.propTypes = {
  totals: PropTypes.object,
  comparison: PropTypes.object,
  dateRange: PropTypes.object,
  previousDateRange: PropTypes.object,
  currency: PropTypes.string,
};
