import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';
import { thresholdLabel } from '@finscope/shared/budgets';
import BudgetProgressBar from './BudgetProgressBar.jsx';
import { getUtilizationBadgeClass } from './budgetTheme.js';

export default function BudgetOverviewCard({
  budget,
  currentPeriod,
  currency = 'INR',
  onEdit,
  onCreate,
}) {
  if (!budget) {
    const startStr = currentPeriod?.periodStart
      ? new Date(currentPeriod.periodStart).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '';
    const endStr = currentPeriod?.periodEnd
      ? new Date(
          new Date(currentPeriod.periodEnd).getTime() - 24 * 60 * 60 * 1000,
        ).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '';

    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-card p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-text">No Budget for This Period</h3>
        {startStr && endStr && (
          <p className="mt-1 text-sm text-text-muted">
            Current Period: {startStr} – {endStr}
          </p>
        )}
        <p className="mt-2 text-sm text-text-muted max-w-md mx-auto">
          Setting a spending limit helps keep your expenses disciplined and lets you track
          utilization alerts across your categories.
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-hover transition-colors"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Budget
        </button>
      </div>
    );
  }

  const startFormatted = new Date(budget.periodStart).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  // Period end is exclusive (e.g. 1 Dec midnight UTC), so display end date as previous day
  const endFormatted = new Date(
    new Date(budget.periodEnd).getTime() - 24 * 60 * 60 * 1000,
  ).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const isOverBudget = budget.overallSpent > budget.overallLimit;
  const badgeClass = getUtilizationBadgeClass(budget.overallUtilization);

  // Highest alert triggered for overall budget
  const overallAlerts = budget.triggeredAlerts?.filter((a) => a.categoryId === null);
  const highestThreshold = overallAlerts?.length
    ? Math.max(...overallAlerts.map((a) => a.threshold))
    : null;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Current Period
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}
            >
              {budget.overallUtilization}% Spent
            </span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-text">
            {startFormatted} – {endFormatted}
          </h2>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto"
        >
          <svg
            className="h-4 w-4 text-text-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
            />
          </svg>
          Edit Budget
        </button>
      </div>

      {/* Metrics Row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-border/50">
          <p className="text-xs font-medium text-text-muted">Total Budget</p>
          <p className="mt-1 text-2xl font-bold text-text">
            {formatPaise(budget.overallLimit, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-border/50">
          <p className="text-xs font-medium text-text-muted">Spent so far</p>
          <p className="mt-1 text-2xl font-bold text-text">
            {formatPaise(budget.overallSpent, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-border/50">
          <p className="text-xs font-medium text-text-muted">
            {isOverBudget ? 'Over Budget By' : 'Remaining'}
          </p>
          <p
            className={`mt-1 text-2xl font-bold ${
              isOverBudget
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatPaise(Math.abs(budget.overallRemaining), currency)}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between text-xs text-text-muted">
          <span>0%</span>
          <span>50%</span>
          <span>75%</span>
          <span>90%</span>
          <span>100%</span>
        </div>
        <BudgetProgressBar utilization={budget.overallUtilization} height="h-3.5" />
      </div>

      {/* Active Threshold Alert Banner */}
      {highestThreshold !== null && highestThreshold >= 75 && (
        <div
          className={`mt-6 flex items-start gap-3 rounded-xl p-4 border ${
            isOverBudget
              ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200'
              : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200'
          }`}
        >
          <svg
            className="h-5 w-5 shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div className="text-sm">
            <p className="font-semibold">
              {isOverBudget
                ? 'Budget Exceeded!'
                : `Budget Warning: ${thresholdLabel(highestThreshold)} Reached`}
            </p>
            <p className="mt-0.5 opacity-90">
              {isOverBudget
                ? `You have exceeded your total limit of ${formatPaise(
                    budget.overallLimit,
                    currency,
                  )} by ${formatPaise(Math.abs(budget.overallRemaining), currency)}.`
                : `You have spent ${budget.overallUtilization}% of your overall limit.`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

BudgetOverviewCard.propTypes = {
  budget: PropTypes.shape({
    id: PropTypes.string,
    periodStart: PropTypes.string,
    periodEnd: PropTypes.string,
    overallLimit: PropTypes.number,
    overallSpent: PropTypes.number,
    overallRemaining: PropTypes.number,
    overallUtilization: PropTypes.number,
    triggeredAlerts: PropTypes.arrayOf(PropTypes.object),
  }),
  currentPeriod: PropTypes.shape({
    periodStart: PropTypes.string,
    periodEnd: PropTypes.string,
  }),
  currency: PropTypes.string,
  onEdit: PropTypes.func,
  onCreate: PropTypes.func,
};
