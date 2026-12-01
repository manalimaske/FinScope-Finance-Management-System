import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';
import Button from '../ui/Button.jsx';
import {
  getFrequencyLabel,
  getRecurringStatusBadgeClass,
  getTypeBadgeClass,
} from './recurringTheme.js';

export default function RecurringRuleCard({
  rule,
  currency = 'INR',
  onEdit,
  onStatusChange,
  onDelete,
}) {
  const isIncome = rule.type === 'income';
  const statusBadge = getRecurringStatusBadgeClass(rule.status);
  const typeBadge = getTypeBadgeClass(rule.type);
  const freqLabel = getFrequencyLabel(rule.frequency);

  const nextDateStr = rule.nextOccurrenceDate
    ? new Date(rule.nextOccurrenceDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'None';

  const startDateStr = rule.startDate
    ? new Date(rule.startDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const endDateStr = rule.endDate
    ? new Date(rule.endDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <div
      data-testid={`recurring-card-${rule.id}`}
      className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-sm transition-all hover:shadow-md"
    >
      <div>
        {/* Header: Title, Type badge, and Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-text text-base" title={rule.description}>
              {rule.description}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span
                className={`inline-flex items-center rounded px-2 py-0.5 font-medium border ${typeBadge}`}
              >
                {isIncome ? '+ Income' : '- Expense'}
              </span>
              <span className="inline-flex items-center rounded bg-surface-muted px-2 py-0.5 text-text-muted">
                {freqLabel}
              </span>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${statusBadge}`}
          >
            {rule.status}
          </span>
        </div>

        {/* Amount */}
        <div className="mt-4">
          <div className="flex items-baseline gap-1">
            <span
              className={`text-2xl font-bold tracking-tight ${
                isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-text'
              }`}
            >
              {isIncome ? '+' : '-'} {formatPaise(rule.amount, currency)}
            </span>
            <span className="text-xs text-text-muted">/ {freqLabel.toLowerCase()}</span>
          </div>
        </div>

        {/* Account and Category Metadata */}
        <div className="mt-3 space-y-1 text-xs text-text-muted border-t border-border pt-3">
          {rule.account?.name ? (
            <div className="flex items-center justify-between">
              <span>Account:</span>
              <span className="font-medium text-text">{rule.account.name}</span>
            </div>
          ) : null}
          {rule.category?.name ? (
            <div className="flex items-center justify-between">
              <span>Category:</span>
              <span className="font-medium text-text">{rule.category.name}</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between">
            <span>Next occurrence:</span>
            <span className="font-medium text-text">{nextDateStr}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Duration:</span>
            <span>
              {startDateStr}
              {endDateStr ? ` → ${endDateStr}` : ' (No end)'}
            </span>
          </div>
        </div>

        {rule.notes ? (
          <p className="mt-2 text-xs italic text-text-muted line-clamp-2">
            &ldquo;{rule.notes}&rdquo;
          </p>
        ) : null}
      </div>

      {/* Card Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <div className="flex items-center gap-1.5">
          {rule.status === 'active' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onStatusChange(rule, 'paused')}
              aria-label={`Pause ${rule.description}`}
            >
              Pause
            </Button>
          ) : null}
          {rule.status === 'paused' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onStatusChange(rule, 'active')}
              aria-label={`Resume ${rule.description}`}
            >
              Resume
            </Button>
          ) : null}
          {rule.status !== 'cancelled' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onEdit(rule)}
              aria-label={`Edit ${rule.description}`}
            >
              Edit
            </Button>
          ) : null}
        </div>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => onDelete(rule)}
          aria-label={`Delete ${rule.description}`}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}

RecurringRuleCard.propTypes = {
  rule: PropTypes.shape({
    id: PropTypes.string.isRequired,
    type: PropTypes.oneOf(['income', 'expense']).isRequired,
    amount: PropTypes.number.isRequired,
    description: PropTypes.string.isRequired,
    notes: PropTypes.string,
    frequency: PropTypes.string.isRequired,
    startDate: PropTypes.string.isRequired,
    endDate: PropTypes.string,
    status: PropTypes.string.isRequired,
    nextOccurrenceDate: PropTypes.string,
    account: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
    }),
    category: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
    }),
  }).isRequired,
  currency: PropTypes.string,
  onEdit: PropTypes.func.isRequired,
  onStatusChange: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};
