import { useEffect, useState } from 'react';
import { formatPaise } from '@finscope/shared/money';
import { useAuth } from '../../auth/authContext.js';
import { listGoals, getGoalsSummary, createGoal, addContribution } from '../../api/goals.js';
import GoalCard from '../../components/goals/GoalCard.jsx';
import GoalModal from '../../components/goals/GoalModal.jsx';
import ContributionModal from '../../components/goals/ContributionModal.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

const STATUS_TABS = [
  { key: 'all', label: 'All Goals' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'completed', label: 'Completed' },
  { key: 'archived', label: 'Archived' },
];

export default function GoalsPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals state
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [contribGoal, setContribGoal] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.title = 'Savings Goals · FinScope';
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([listGoals(activeTab !== 'all' ? { status: activeTab } : {}), getGoalsSummary()])
      .then(([goalsData, summaryData]) => {
        if (!active) return;
        setGoals(goalsData.goals || []);
        setSummary(summaryData);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load savings goals.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, reloadKey]);

  async function handleCreateGoal(payload) {
    await createGoal(payload);
    setReloadKey((k) => k + 1);
  }

  async function handleAddContribution(payload) {
    if (!contribGoal) return;
    await addContribution(contribGoal.id, payload);
    setReloadKey((k) => k + 1);
  }

  if (loading) {
    return <LoadingState message="Loading savings goals..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">Savings Goals</h1>
          <p className="mt-1 text-sm text-text-muted">
            Track future financial targets, manage contributions, and keep your savings momentum.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setIsGoalModalOpen(true)}
          className="shrink-0 self-start sm:self-auto"
        >
          + Create Goal
        </Button>
      </div>

      {/* Summary Metrics Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Saved
            </span>
            <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400 sm:text-2xl">
              {formatPaise(summary.totalSaved || 0, currency)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Target
            </span>
            <p className="mt-1 text-xl font-bold text-text sm:text-2xl">
              {formatPaise(summary.totalTarget || 0, currency)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Overall Progress
            </span>
            <p className="mt-1 text-xl font-bold text-primary sm:text-2xl">
              {summary.overallProgress || 0}%
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Active Goals
            </span>
            <p className="mt-1 text-xl font-bold text-text sm:text-2xl">
              {summary.counts?.active || 0}
              <span className="text-xs font-normal text-text-muted ml-1.5">
                ({summary.counts?.completed || 0} completed)
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="border-b border-border">
        <nav aria-label="Goals by status" className="-mb-px flex space-x-4 overflow-x-auto">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap border-b-2 py-3 px-1 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-text-muted hover:border-border hover:text-text'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Goal Cards Grid or Empty State */}
      {goals.length === 0 ? (
        <EmptyState
          title={
            activeTab === 'all'
              ? 'No savings goals created yet'
              : `No ${activeTab} savings goals found`
          }
          description="Create your first savings goal with a future target date and start tracking contributions towards it."
          action={
            <Button type="button" onClick={() => setIsGoalModalOpen(true)}>
              + Create Goal
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              currency={currency}
              onAddContribution={(g) => setContribGoal(g)}
            />
          ))}
        </div>
      )}

      {/* Create Goal Modal */}
      {isGoalModalOpen && (
        <GoalModal
          isOpen={isGoalModalOpen}
          onClose={() => setIsGoalModalOpen(false)}
          onSubmit={handleCreateGoal}
          currency={currency}
        />
      )}

      {/* Add Contribution Modal */}
      {contribGoal && (
        <ContributionModal
          isOpen={Boolean(contribGoal)}
          onClose={() => setContribGoal(null)}
          onSubmit={handleAddContribution}
          goal={contribGoal}
          currency={currency}
        />
      )}
    </div>
  );
}
