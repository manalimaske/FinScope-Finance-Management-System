import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function ContributionHistoryTable({
  contributions = [],
  currency = 'INR',
  onEdit,
  onDelete,
}) {
  if (contributions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center bg-surface-muted/30">
        <p className="text-sm font-medium text-text">No contributions recorded yet.</p>
        <p className="text-xs text-text-muted mt-1">
          Add contributions to track your progress towards achieving this savings goal.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className="w-full text-left text-sm text-text">
        <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold uppercase tracking-wider text-text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 sm:px-6">
              Date
            </th>
            <th scope="col" className="px-4 py-3 sm:px-6">
              Amount
            </th>
            <th scope="col" className="px-4 py-3 sm:px-6">
              Notes
            </th>
            <th scope="col" className="px-4 py-3 sm:px-6 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {contributions.map((c) => {
            const dateStr = c.date
              ? new Date(c.date).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : '—';

            return (
              <tr key={c.id} className="hover:bg-surface-muted/40 transition-colors">
                <td className="whitespace-nowrap px-4 py-3.5 sm:px-6 font-medium text-text">
                  {dateStr}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 sm:px-6 font-semibold text-emerald-600 dark:text-emerald-400">
                  +{formatPaise(c.amount, currency)}
                </td>
                <td className="px-4 py-3.5 sm:px-6 text-text-muted text-xs max-w-xs truncate">
                  {c.notes || '—'}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 sm:px-6 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(c)}
                      className="rounded p-1 text-xs font-medium text-primary hover:underline hover:bg-surface-muted"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(c)}
                      className="rounded p-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline hover:bg-surface-muted"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

ContributionHistoryTable.propTypes = {
  contributions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      amount: PropTypes.number.isRequired,
      date: PropTypes.string.isRequired,
      notes: PropTypes.string,
    }),
  ),
  currency: PropTypes.string,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};
