import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { formatPaise } from '@finscope/shared/money';
import { useAuth } from '../../auth/authContext.js';
import {
  getGoal,
  updateGoal,
  updateGoalStatus,
  deleteGoal,
  listContributions,
  addContribution,
  updateContribution,
  deleteContribution,
} from '../../api/goals.js';
import GoalModal from '../../components/goals/GoalModal.jsx';
import ContributionModal from '../../components/goals/ContributionModal.jsx';
import ContributionHistoryTable from '../../components/goals/ContributionHistoryTable.jsx';
import { getGoalProgressColor, getGoalStatusBadgeClass } from '../../components/goals/goalTheme.js';
import Button from '../../components/ui/Button.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';

export default function GoalDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [goal, setGoal] = useState(null);
  const [contributions, setContributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddContribOpen, setIsAddContribOpen] = useState(false);
  const [contribToEdit, setContribToEdit] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([getGoal(id), listContributions(id)])
      .then(([goalData, contribsData]) => {
        if (!active) return;
        setGoal(goalData.goal);
        setContributions(contribsData.contributions || []);
        setError(null);
        document.title = `${goalData.goal?.name || 'Goal'} · FinScope`;
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            'Failed to load savings goal details.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  async function handleUpdateGoal(payload) {
    await updateGoal(id, payload);
    setReloadKey((k) => k + 1);
  }

  async function handleStatusChange(nextStatus) {
    await updateGoalStatus(id, nextStatus);
    setReloadKey((k) => k + 1);
  }

  async function handleDeleteGoal() {
    if (
      !window.confirm(`Are you sure you want to delete "${goal.name}" and all its contributions?`)
    ) {
      return;
    }
    await deleteGoal(id);
    navigate('/app/goals', { replace: true });
  }

  async function handleAddContrib(payload) {
    await addContribution(id, payload);
    setReloadKey((k) => k + 1);
  }

  async function handleEditContrib(payload) {
    if (!contribToEdit) return;
    await updateContribution(id, contribToEdit.id, payload);
    setReloadKey((k) => k + 1);
  }

  async function handleDeleteContrib(contrib) {
    if (!window.confirm('Delete this contribution record?')) return;
    await deleteContribution(id, contrib.id);
    setReloadKey((k) => k + 1);
  }

  if (loading) {
    return <LoadingState message="Loading goal details..." />;
  }

  if (error || !goal) {
    return (
      <ErrorState
        message={error || 'Savings goal not found.'}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  }

  const isCompleted = goal.status === 'completed';
  const progressPercent = Math.min(100, Math.max(0, goal.progress || 0));
  const progressColor = getGoalProgressColor(goal.progress || 0);
  const statusBadge = getGoalStatusBadgeClass(goal.status);

  const targetDateStr = goal.targetDate
    ? new Date(goal.targetDate).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <div className="space-y-6">
      {/* Back link & Actions Header */}
      <div>
        <Link
          to="/app/goals"
          className="inline-flex items-center text-xs font-semibold text-primary hover:underline mb-3"
        >
          &larr; Back to all Goals
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white font-bold text-xl shadow-sm"
              style={{ backgroundColor: goal.color || '#10B981' }}
              aria-hidden="true"
            >
              {goal.name.charAt(0).toUpperCase()}
            </span>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
                  {goal.name}
                </h1>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${statusBadge}`}
                >
                  {goal.status}
                </span>
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                Target date: <span className="font-medium text-text">{targetDateStr}</span>
                {goal.monthsLeft !== undefined && ` (${goal.monthsLeft} months left)`}
              </p>
            </div>
          </div>

          {/* Lifecycle Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsEditModalOpen(true)}
            >
              Edit Goal
            </Button>

            {goal.status === 'active' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleStatusChange('paused')}
              >
                Pause
              </Button>
            )}

            {goal.status === 'paused' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleStatusChange('active')}
              >
                Resume
              </Button>
            )}

            {goal.status !== 'archived' ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleStatusChange('archived')}
              >
                Archive
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleStatusChange('active')}
              >
                Unarchive
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDeleteGoal}
              className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Progress Deep Dive Card */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Accumulated Savings
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 sm:text-4xl">
                {formatPaise(goal.savedAmount || 0, currency)}
              </span>
              <span className="text-text-muted text-sm">
                of {formatPaise(goal.targetAmount, currency)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Required Monthly
              </span>
              <p className="text-xl font-bold text-primary sm:text-2xl">
                {isCompleted
                  ? 'Goal Complete 🎉'
                  : `${formatPaise(goal.requiredMonthly || 0, currency)} / mo`}
              </p>
            </div>
          </div>
        </div>

        {/* Big Progress Bar */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-sm font-semibold mb-2">
            <span className="text-text">{goal.progress || 0}% Achieved</span>
            <span className="text-text-muted">
              {formatPaise(goal.remainingAmount || 0, currency)} remaining
            </span>
          </div>
          <div className="h-4 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={`h-full rounded-full transition-all duration-700 ${progressColor}`}
              style={{ width: `${progressPercent}%` }}
              role="progressbar"
              aria-valuenow={goal.progress || 0}
              aria-valuemin="0"
              aria-valuemax="100"
            />
          </div>
        </div>

        {/* Initial Amount & Notes */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-border pt-4 text-xs text-text-muted">
          <div>
            <span className="font-semibold text-text">Initial Starting Balance: </span>
            {formatPaise(goal.initialSavedAmount || 0, currency)}
          </div>
          {goal.notes && (
            <div>
              <span className="font-semibold text-text">Notes: </span>
              {goal.notes}
            </div>
          )}
        </div>
      </div>

      {/* Contributions History Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-text">Contribution History</h2>
            <p className="text-xs text-text-muted">
              Individual savings contributions allocated toward this goal.
            </p>
          </div>
          {goal.status !== 'archived' && (
            <Button type="button" size="sm" onClick={() => setIsAddContribOpen(true)}>
              + Add Contribution
            </Button>
          )}
        </div>

        <ContributionHistoryTable
          contributions={contributions}
          currency={currency}
          onEdit={(c) => setContribToEdit(c)}
          onDelete={handleDeleteContrib}
        />
      </div>

      {/* Edit Goal Modal */}
      {isEditModalOpen && (
        <GoalModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSubmit={handleUpdateGoal}
          goalToEdit={goal}
          currency={currency}
        />
      )}

      {/* Add Contribution Modal */}
      {isAddContribOpen && (
        <ContributionModal
          isOpen={isAddContribOpen}
          onClose={() => setIsAddContribOpen(false)}
          onSubmit={handleAddContrib}
          goal={goal}
          currency={currency}
        />
      )}

      {/* Edit Contribution Modal */}
      {contribToEdit && (
        <ContributionModal
          isOpen={Boolean(contribToEdit)}
          onClose={() => setContribToEdit(null)}
          onSubmit={handleEditContrib}
          goal={goal}
          contributionToEdit={contribToEdit}
          currency={currency}
        />
      )}
    </div>
  );
}
