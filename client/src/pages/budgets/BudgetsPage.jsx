import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/authContext.js';
import { getCurrentBudget, listBudgets } from '../../api/budgets.js';
import { listCategories } from '../../api/categories.js';
import BudgetOverviewCard from '../../components/budgets/BudgetOverviewCard.jsx';
import CategoryBudgetTable from '../../components/budgets/CategoryBudgetTable.jsx';
import BudgetHistoryList from '../../components/budgets/BudgetHistoryList.jsx';
import BudgetModal from '../../components/budgets/BudgetModal.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';

export default function BudgetsPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentBudgetData, setCurrentBudgetData] = useState(null);
  const [historyBudgets, setHistoryBudgets] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      getCurrentBudget(),
      listBudgets({ limit: 12 }),
      listCategories({ type: 'expense' }),
    ])
      .then(([currentRes, listRes, catsRes]) => {
        if (!active) return;
        setCurrentBudgetData(currentRes);
        const currentId = currentRes.budget?.id;
        const history = (listRes.budgets || []).filter((b) => b.id !== currentId);
        setHistoryBudgets(history);

        const activeExpenseCats = (catsRes.categories || []).filter((c) => !c.isArchived);
        setExpenseCategories(activeExpenseCats);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err.response?.data?.error?.message || err.message || 'Failed to load budget data.',
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (loading) {
    return <LoadingState label="Loading budgets and spending limits…" />;
  }

  if (error) {
    return (
      <ErrorState
        title="Failed to load budgets"
        message={error}
        onRetry={() => {
          setLoading(true);
          setReloadKey((k) => k + 1);
        }}
      />
    );
  }

  const budget = currentBudgetData?.budget || null;
  const currentPeriod = currentBudgetData?.currentPeriod || null;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Budgets & Limits</h1>
          <p className="mt-1 text-sm text-text-muted">
            Manage period-based spending limits, category allocations, and threshold alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-primary-hover transition-colors self-start sm:self-auto"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          {budget ? 'Modify Budget' : 'Configure Budget'}
        </button>
      </div>

      {/* Active Period Overview Card */}
      <BudgetOverviewCard
        budget={budget}
        currentPeriod={currentPeriod}
        currency={currency}
        onEdit={() => setIsModalOpen(true)}
        onCreate={() => setIsModalOpen(true)}
      />

      {/* Category Breakdown (Planned vs. Actual) */}
      {budget && (
        <CategoryBudgetTable
          categoryLimits={budget.categoryLimits || []}
          overallLimit={budget.overallLimit}
          triggeredAlerts={budget.triggeredAlerts || []}
          currency={currency}
          onManageCategories={() => setIsModalOpen(true)}
        />
      )}

      {/* Past Budgets Performance History */}
      <BudgetHistoryList budgets={historyBudgets} currency={currency} />

      {/* Create / Edit Budget Modal */}
      {isModalOpen && (
        <BudgetModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => setReloadKey((k) => k + 1)}
          initialBudget={budget}
          expenseCategories={expenseCategories}
          currency={currency}
        />
      )}
    </div>
  );
}
