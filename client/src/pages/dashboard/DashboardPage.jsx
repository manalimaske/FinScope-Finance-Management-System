import { useEffect, useState } from 'react';
import { formatPaise } from '@finscope/shared/money';
import { getDashboardSummary } from '../../api/dashboard.js';
import { useAuth } from '../../auth/authContext.js';
import CategoryBreakdown from '../../components/dashboard/CategoryBreakdown.jsx';
import IncomeExpenseBarChart from '../../components/dashboard/IncomeExpenseBarChart.jsx';
import MetricCard from '../../components/dashboard/MetricCard.jsx';
import PeriodSelector from '../../components/dashboard/PeriodSelector.jsx';
import RecentTransactionsWidget from '../../components/dashboard/RecentTransactionsWidget.jsx';
import SpendingTrendChart from '../../components/dashboard/SpendingTrendChart.jsx';
import TransactionModal from '../../components/transactions/TransactionModal.jsx';
import Button from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [period, setPeriod] = useState('this-month');
  const [customRange, setCustomRange] = useState({ startDate: '', endDate: '' });
  const [reloadKey, setReloadKey] = useState(0);

  const [state, setState] = useState({
    status: 'loading',
    data: null,
    error: null,
  });
  const { status, data, error } = state;

  // Quick Add Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState('expense');

  useEffect(() => {
    let active = true;

    const params = { period };
    if (period === 'custom' && customRange.startDate && customRange.endDate) {
      params.startDate = customRange.startDate;
      params.endDate = customRange.endDate;
    }

    getDashboardSummary(params)
      .then((resData) => {
        if (active) {
          setState({
            status: 'idle',
            data: resData,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active) {
          setState({
            status: 'error',
            data: null,
            error: err?.response?.data?.error?.message || 'Failed to load dashboard summary.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [period, customRange.startDate, customRange.endDate, reloadKey]);

  function handlePeriodChange({ period: newPeriod, startDate = '', endDate = '' }) {
    setPeriod(newPeriod);
    if (newPeriod === 'custom') {
      setCustomRange({ startDate, endDate });
    }
  }

  function handleOpenQuickAdd(type) {
    setQuickAddType(type);
    setIsModalOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header with Period Selector and Quick Add Buttons */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Financial Dashboard</h1>
          <p className="text-sm text-text-muted">
            Overview of your cash flow, net worth, spending trends, and recent activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PeriodSelector
            period={period}
            startDate={customRange.startDate}
            endDate={customRange.endDate}
            onChange={handlePeriodChange}
          />

          <div className="flex items-center gap-1.5 border-l border-border/80 pl-3">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleOpenQuickAdd('expense')}
              data-testid="quick-add-expense-btn"
            >
              + Expense
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleOpenQuickAdd('income')}
              data-testid="quick-add-income-btn"
            >
              + Income
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleOpenQuickAdd('transfer')}
              data-testid="quick-add-transfer-btn"
            >
              ⇄ Transfer
            </Button>
          </div>
        </div>
      </div>

      {status === 'loading' ? (
        <LoadingState message="Loading dashboard metrics..." />
      ) : status === 'error' ? (
        <ErrorState
          title="Could not load dashboard"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : data ? (
        <>
          {/* Row 1: Key Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Total Net Worth"
              value={formatPaise(data.metrics.totalBalance, currency)}
              subtitle={`Assets: ${formatPaise(data.metrics.totalAssets, currency)} • Liab: ${formatPaise(
                data.metrics.totalLiabilities,
                currency,
              )}`}
              icon="💼"
              testId="metric-total-balance"
            />

            <MetricCard
              title="Period Inflow (Income)"
              value={`+${formatPaise(data.metrics.income.current, currency)}`}
              delta={data.metrics.income.deltaPercentage}
              deltaType="positiveIsGood"
              icon="📈"
              testId="metric-income"
            />

            <MetricCard
              title="Period Outflow (Expenses)"
              value={`-${formatPaise(data.metrics.expenses.current, currency)}`}
              delta={data.metrics.expenses.deltaPercentage}
              deltaType="negativeIsGood"
              icon="📉"
              testId="metric-expenses"
            />

            <MetricCard
              title="Net Cash Flow"
              value={`${data.metrics.netCashFlow.current >= 0 ? '+' : ''}${formatPaise(
                data.metrics.netCashFlow.current,
                currency,
              )}`}
              delta={data.metrics.netCashFlow.deltaPercentage}
              deltaType="positiveIsGood"
              badge={data.metrics.netCashFlow.current >= 0 ? 'Surplus' : 'Deficit'}
              icon="⚖️"
              testId="metric-net-cash-flow"
            />
          </div>

          {/* Row 2: Historical Bar Chart and Category Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <IncomeExpenseBarChart data={data.monthlyHistory} currency={currency} />
            </div>

            <div className="lg:col-span-1">
              <CategoryBreakdown categories={data.categoryBreakdown} currency={currency} />
            </div>
          </div>

          {/* Row 3: Daily Spending Trend & Goal / Budget Placeholders */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <SpendingTrendChart data={data.spendingTrend} currency={currency} />
            </div>

            <div className="flex flex-col gap-4 lg:col-span-1">
              <MetricCard
                title="Savings Progress"
                value="0.0%"
                subtitle="Goal tracking activates in Module 9"
                badge="Coming Soon"
                icon="🎯"
                testId="metric-savings-progress"
              />

              <MetricCard
                title="Budget Utilization"
                value="0.0%"
                subtitle="Budget limits activate in Module 8"
                badge="Coming Soon"
                icon="📊"
                testId="metric-budget-utilization"
              />
            </div>
          </div>

          {/* Row 4: Recent 5 Transactions */}
          <div>
            <RecentTransactionsWidget transactions={data.recentTransactions} currency={currency} />
          </div>
        </>
      ) : null}

      {/* Reusable Transaction Modal for Quick Add */}
      {isModalOpen ? (
        <TransactionModal
          isOpen={isModalOpen}
          defaultType={quickAddType}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => setReloadKey((k) => k + 1)}
        />
      ) : null}
    </div>
  );
}
