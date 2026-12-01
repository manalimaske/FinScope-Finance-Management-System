import { useEffect, useState, useMemo } from 'react';
import { formatPaise } from '@finscope/shared/money';
import { useAuth } from '../../auth/authContext.js';
import {
  listRecurringRules,
  getUpcomingOccurrences,
  createRecurringRule,
  updateRecurringRule,
  updateRecurringStatus,
  deleteRecurringRule,
  processRecurringRules,
} from '../../api/recurring.js';
import { listAccounts } from '../../api/accounts.js';
import { listCategories } from '../../api/categories.js';
import RecurringRuleCard from '../../components/recurring/RecurringRuleCard.jsx';
import RecurringRuleModal from '../../components/recurring/RecurringRuleModal.jsx';
import UpcomingOccurrencesList from '../../components/recurring/UpcomingOccurrencesList.jsx';
import { computeMonthlyNormalizedPaise } from '../../components/recurring/recurringTheme.js';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

const STATUS_TABS = [
  { key: 'all', label: 'All Rules' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function RecurringPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [rules, setRules] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [ruleToEdit, setRuleToEdit] = useState(null);
  const [ruleToDelete, setRuleToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [processingDue, setProcessingDue] = useState(false);
  const [bannerNotice, setBannerNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.title = 'Recurring Transactions · FinScope';
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      listRecurringRules(activeTab !== 'all' ? { status: activeTab } : {}),
      getUpcomingOccurrences({ days: 30 }),
      listAccounts(),
      listCategories(),
    ])
      .then(([rulesData, upcomingData, accountsData, categoriesData]) => {
        if (!active) return;
        setRules(rulesData.rules || []);
        setUpcoming(upcomingData.occurrences || []);
        setAccounts(accountsData.accounts || []);
        setCategories(categoriesData.categories || []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            'Failed to load recurring transactions.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, reloadKey]);

  // Compute monthly metrics
  const { activeRulesCount, monthlyInflow, monthlyOutflow } = useMemo(() => {
    let activeCount = 0;
    let inflow = 0;
    let outflow = 0;

    for (const rule of rules) {
      if (rule.status === 'active') {
        activeCount += 1;
        const normalized = computeMonthlyNormalizedPaise(rule);
        if (rule.type === 'income') {
          inflow += normalized;
        } else {
          outflow += normalized;
        }
      }
    }

    return {
      activeRulesCount: activeCount,
      monthlyInflow: inflow,
      monthlyOutflow: outflow,
    };
  }, [rules]);

  async function handleCreateOrEdit(payload) {
    if (ruleToEdit) {
      await updateRecurringRule(ruleToEdit.id, payload);
    } else {
      await createRecurringRule(payload);
    }
    setReloadKey((k) => k + 1);
  }

  async function handleStatusChange(rule, newStatus) {
    try {
      await updateRecurringStatus(rule.id, newStatus);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          'Failed to update recurring rule status.',
      );
    }
  }

  async function handleConfirmDelete() {
    if (!ruleToDelete) return;
    setDeleting(true);
    try {
      await deleteRecurringRule(ruleToDelete.id);
      setRuleToDelete(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || err?.message || 'Failed to delete recurring rule.',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleProcessDue() {
    setProcessingDue(true);
    setBannerNotice(null);
    try {
      const res = await processRecurringRules();
      const count = res.processedCount || 0;
      setBannerNotice(
        count === 0
          ? 'Recurring transaction check complete. No transactions were due today.'
          : `Successfully generated ${count} due recurring transaction${count > 1 ? 's' : ''}!`,
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          'Failed to process due recurring rules.',
      );
    } finally {
      setProcessingDue(false);
    }
  }

  if (loading) {
    return <LoadingState message="Loading recurring transactions..." />;
  }

  if (error && rules.length === 0) {
    return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Recurring Transactions</h1>
          <p className="mt-1 text-sm text-text-muted">
            Automate and forecast your regular bills, subscriptions, salaries, and expenses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={handleProcessDue}
            isLoading={processingDue}
          >
            Process Due Now
          </Button>
          <Button
            type="button"
            onClick={() => {
              setRuleToEdit(null);
              setIsModalOpen(true);
            }}
          >
            + New Recurring Rule
          </Button>
        </div>
      </div>

      {/* Info Banner if present */}
      {bannerNotice ? (
        <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-primary">
          <span>{bannerNotice}</span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="text-primary hover:opacity-75 font-bold"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            Active Rules
          </p>
          <p className="mt-2 text-2xl font-bold text-text">{activeRulesCount}</p>
          <p className="mt-1 text-xs text-text-muted">Currently generating on schedule</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            Est. Monthly Outflow
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatPaise(monthlyOutflow, currency)}
          </p>
          <p className="mt-1 text-xs text-text-muted">Scheduled recurring expenses</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            Est. Monthly Inflow
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatPaise(monthlyInflow, currency)}
          </p>
          <p className="mt-1 text-xs text-text-muted">Scheduled recurring income</p>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="border-b border-border">
        <nav
          aria-label="Recurring rules by status"
          className="-mb-px flex space-x-4 overflow-x-auto"
        >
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

      {/* Main Grid: Rules (left/center) and Forecast (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-4">
          {rules.length === 0 ? (
            <EmptyState
              title={
                activeTab === 'all'
                  ? 'No recurring rules set up yet'
                  : `No ${activeTab} recurring rules found`
              }
              description="Create a recurring transaction rule for rent, subscriptions, or salaries to automatically generate transactions on schedule."
              action={
                <Button
                  type="button"
                  onClick={() => {
                    setRuleToEdit(null);
                    setIsModalOpen(true);
                  }}
                >
                  + Create Recurring Rule
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rules.map((rule) => (
                <RecurringRuleCard
                  key={rule.id}
                  rule={rule}
                  currency={currency}
                  onEdit={(r) => {
                    setRuleToEdit(r);
                    setIsModalOpen(true);
                  }}
                  onStatusChange={handleStatusChange}
                  onDelete={(r) => setRuleToDelete(r)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Forecast Sidebar */}
        <div className="lg:col-span-1">
          <UpcomingOccurrencesList occurrences={upcoming} currency={currency} loading={false} />
        </div>
      </div>

      {/* Create / Edit Rule Modal */}
      {isModalOpen ? (
        <RecurringRuleModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setRuleToEdit(null);
          }}
          onSubmit={handleCreateOrEdit}
          ruleToEdit={ruleToEdit}
          accounts={accounts}
          categories={categories}
          currency={currency}
        />
      ) : null}

      {/* Delete Confirmation Dialog */}
      {ruleToDelete ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-rule-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setRuleToDelete(null)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="delete-rule-title" className="text-lg font-bold text-text">
              Delete Recurring Rule?
            </h2>
            <p className="mt-2 text-sm text-text-muted">
              Are you sure you want to delete &ldquo;{ruleToDelete.description}&rdquo;?
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Note: Past transactions generated by this rule will be preserved as standard
              transactions. No future occurrences will be created.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setRuleToDelete(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmDelete}
                isLoading={deleting}
              >
                Delete Rule
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
