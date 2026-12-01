import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { formatPaise } from '@finscope/shared/money';
import Button from '../ui/Button.jsx';
import { getGoalProgressColor, getGoalStatusBadgeClass } from './goalTheme.js';

export default function GoalCard({ goal, currency = 'INR', onAddContribution }) {
  const isCompleted = goal.status === 'completed';
  const progressPercent = Math.min(100, Math.max(0, goal.progress || 0));
  const progressColor = getGoalProgressColor(goal.progress || 0);
  const statusBadge = getGoalStatusBadgeClass(goal.status);

  const targetDateStr = goal.targetDate
    ? new Date(goal.targetDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  return (
    <div className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-sm transition-all hover:shadow-md">
      <div>
        {/* Card Header: Color Swatch / Icon & Status Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white font-bold shadow-sm"
              style={{ backgroundColor: goal.color || '#10B981' }}
              aria-hidden="true"
            >
              {goal.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <Link
                to={`/app/goals/${goal.id}`}
                className="truncate block font-semibold text-text hover:text-primary hover:underline text-base"
              >
                {goal.name}
              </Link>
              <p className="text-xs text-text-muted truncate">Target: {targetDateStr}</p>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${statusBadge}`}
          >
            {goal.status}
          </span>
        </div>

        {/* Saved vs Target Amount */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-bold text-lg text-text">
              {formatPaise(goal.savedAmount || 0, currency)}
            </span>
            <span className="text-text-muted text-xs">
              of {formatPaise(goal.targetAmount, currency)}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
              style={{ width: `${progressPercent}%` }}
              role="progressbar"
              aria-valuenow={goal.progress || 0}
              aria-valuemin="0"
              aria-valuemax="100"
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-text-muted">
            <span className="font-medium text-text">{goal.progress || 0}% saved</span>
            <span>
              {isCompleted
                ? 'Target Achieved 🎉'
                : `${formatPaise(goal.remainingAmount || 0, currency)} remaining`}
            </span>
          </div>
        </div>

        {/* Monthly Requirement Pill */}
        {!isCompleted && goal.status !== 'archived' && (
          <div className="mt-4 rounded-lg bg-surface-muted/60 p-2.5 text-xs flex items-center justify-between">
            <span className="text-text-muted">Needed to stay on track:</span>
            <span className="font-semibold text-primary">
              {formatPaise(goal.requiredMonthly || 0, currency)} / mo
            </span>
          </div>
        )}
      </div>

      {/* Card Actions */}
      <div className="mt-5 flex items-center gap-2 border-t border-border pt-4">
        {goal.status !== 'archived' && (
          <Button
            type="button"
            size="sm"
            onClick={() => onAddContribution(goal)}
            className="flex-1"
          >
            + Contribute
          </Button>
        )}
        <Link
          to={`/app/goals/${goal.id}`}
          className="inline-flex h-8 items-center justify-center rounded-lg border border-border px-3 text-xs font-medium text-text hover:bg-surface-muted transition-colors"
        >
          Details &rarr;
        </Link>
      </div>
    </div>
  );
}

GoalCard.propTypes = {
  goal: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    targetAmount: PropTypes.number.isRequired,
    targetDate: PropTypes.string.isRequired,
    initialSavedAmount: PropTypes.number,
    savedAmount: PropTypes.number,
    remainingAmount: PropTypes.number,
    progress: PropTypes.number,
    monthsLeft: PropTypes.number,
    requiredMonthly: PropTypes.number,
    status: PropTypes.string.isRequired,
    color: PropTypes.string,
    icon: PropTypes.string,
    notes: PropTypes.string,
  }).isRequired,
  currency: PropTypes.string,
  onAddContribution: PropTypes.func.isRequired,
};
