import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';
import { getTypeBadgeClass } from './recurringTheme.js';

export default function UpcomingOccurrencesList({
  occurrences = [],
  currency = 'INR',
  loading = false,
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="font-semibold text-text text-base mb-4">Upcoming in 30 Days</h3>
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-surface-muted rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-text text-base">Upcoming Forecast (30 Days)</h3>
        <span className="text-xs text-text-muted">
          {occurrences.length} {occurrences.length === 1 ? 'occurrence' : 'occurrences'}
        </span>
      </div>

      {occurrences.length === 0 ? (
        <p className="text-sm text-text-muted py-6 text-center italic">
          No upcoming occurrences scheduled in the next 30 days.
        </p>
      ) : (
        <div className="divide-y divide-border overflow-hidden">
          {occurrences.map((item, index) => {
            const isIncome = item.type === 'income';
            const typeBadge = getTypeBadgeClass(item.type);
            const dateStr = item.date
              ? new Date(item.date).toLocaleDateString('en-GB', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })
              : '';

            return (
              <div
                key={`${item.ruleId}-${item.date}-${index}`}
                className="py-3 flex items-center justify-between gap-3 text-sm hover:bg-surface-muted/50 transition-colors px-1"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-text truncate">{item.description}</span>
                    <span
                      className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-2xs font-medium border ${typeBadge}`}
                    >
                      {item.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-text-muted mt-0.5">
                    <span>{dateStr}</span>
                    {item.account?.name ? (
                      <>
                        <span>•</span>
                        <span>{item.account.name}</span>
                      </>
                    ) : null}
                    {item.category?.name ? (
                      <>
                        <span>•</span>
                        <span>{item.category.name}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`font-semibold ${
                      isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-text'
                    }`}
                  >
                    {isIncome ? '+' : '-'} {formatPaise(item.amount, currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

UpcomingOccurrencesList.propTypes = {
  occurrences: PropTypes.arrayOf(
    PropTypes.shape({
      date: PropTypes.string.isRequired,
      ruleId: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      amount: PropTypes.number.isRequired,
      type: PropTypes.oneOf(['income', 'expense']).isRequired,
      account: PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string,
      }),
      category: PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string,
      }),
    }),
  ),
  currency: PropTypes.string,
  loading: PropTypes.bool,
};
