import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accountsApi from '../../api/accounts.js';
import * as authApi from '../../api/auth.js';
import * as categoriesApi from '../../api/categories.js';
import * as dashboardApi from '../../api/dashboard.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/accounts.js');
vi.mock('../../api/categories.js');
vi.mock('../../api/dashboard.js');

const mockDashboardData = {
  period: 'this-month',
  dateRange: {
    startDate: '2026-03-01T00:00:00.000Z',
    endDate: '2026-03-31T23:59:59.999Z',
  },
  metrics: {
    totalBalance: 770000,
    totalAssets: 820000,
    totalLiabilities: 50000,
    income: {
      current: 500000,
      previous: 300000,
      deltaPercentage: 66.7,
    },
    expenses: {
      current: 130000,
      previous: 100000,
      deltaPercentage: 30.0,
    },
    netCashFlow: {
      current: 370000,
      previous: 200000,
      deltaPercentage: 85.0,
    },
    savingsProgress: {
      active: false,
      message: 'Savings goals activate in Module 9',
    },
    budgetUtilization: {
      active: false,
      message: 'Budgets activate in Module 8',
    },
  },
  categoryBreakdown: [
    {
      id: 'cat1',
      name: 'Groceries',
      icon: 'shopping-bag',
      color: '#10B981',
      total: 130000,
      percentage: 100,
    },
  ],
  monthlyHistory: [
    { month: '2025-10', label: 'Oct 2025', income: 400000, expenses: 150000 },
    { month: '2025-11', label: 'Nov 2025', income: 420000, expenses: 180000 },
    { month: '2025-12', label: 'Dec 2025', income: 450000, expenses: 220000 },
    { month: '2026-01', label: 'Jan 2026', income: 400000, expenses: 120000 },
    { month: '2026-02', label: 'Feb 2026', income: 300000, expenses: 100000 },
    { month: '2026-03', label: 'Mar 2026', income: 500000, expenses: 130000 },
  ],
  spendingTrend: [
    { date: '2026-03-05', amount: 80000, cumulative: 80000 },
    { date: '2026-03-10', amount: 50000, cumulative: 130000 },
  ],
  recentTransactions: [
    {
      id: 'tx1',
      type: 'expense',
      amount: 50000,
      account: { id: 'acc1', name: 'Credit Card' },
      category: { id: 'cat1', name: 'Groceries', icon: 'shopping-bag', color: '#10B981' },
      date: '2026-03-10T15:00:00.000Z',
      description: 'Restaurant Dinner',
    },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'user',
    preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
  });
  vi.mocked(accountsApi.listAccounts).mockResolvedValue({ accounts: [] });
  vi.mocked(categoriesApi.listCategories).mockResolvedValue({ categories: [] });
  vi.mocked(dashboardApi.getDashboardSummary).mockResolvedValue(mockDashboardData);
});

describe('DashboardPage', () => {
  it('renders all metrics cards, charts, and recent transactions', async () => {
    renderRoutes(routes, { path: '/app/dashboard', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Financial Dashboard' })).toBeVisible();

    // Metric cards
    expect(screen.getByTestId('metric-total-balance')).toBeVisible();
    expect(screen.getByTestId('metric-income')).toBeVisible();
    expect(screen.getByTestId('metric-expenses')).toBeVisible();
    expect(screen.getByTestId('metric-net-cash-flow')).toBeVisible();

    // Check deltas
    expect(screen.getByText('+66.7% vs last period')).toBeVisible();
    expect(screen.getByText('+30% vs last period')).toBeVisible();
    expect(screen.getByText('+85% vs last period')).toBeVisible();
    expect(screen.getByText('Surplus')).toBeVisible();

    // Charts & widgets
    expect(screen.getByTestId('income-expense-chart')).toBeVisible();
    expect(screen.getByTestId('category-breakdown')).toBeVisible();
    expect(screen.getByTestId('spending-trend-chart')).toBeVisible();
    expect(screen.getByTestId('recent-transactions-widget')).toBeVisible();
    expect(screen.getByText('Restaurant Dinner')).toBeVisible();
  });

  it('switches between period filters', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/dashboard', auth: signedInAuth() });

    await screen.findByRole('heading', { name: 'Financial Dashboard' });

    const lastMonthBtn = screen.getByTestId('period-last-month-btn');
    await user.click(lastMonthBtn);

    await waitFor(() => {
      expect(dashboardApi.getDashboardSummary).toHaveBeenCalledWith(
        expect.objectContaining({ period: 'last-month' }),
      );
    });
  });

  it('handles custom date range submission', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/dashboard', auth: signedInAuth() });

    await screen.findByRole('heading', { name: 'Financial Dashboard' });

    const customBtn = screen.getByTestId('period-custom-btn');
    await user.click(customBtn);

    expect(screen.getByTestId('custom-date-form')).toBeVisible();

    const startInput = screen.getByTestId('custom-start-input');
    const endInput = screen.getByTestId('custom-end-input');

    await user.clear(startInput);
    await user.type(startInput, '2026-03-01');

    await user.clear(endInput);
    await user.type(endInput, '2026-03-15');

    const applyBtn = screen.getByTestId('apply-custom-btn');
    await user.click(applyBtn);

    await waitFor(() => {
      expect(dashboardApi.getDashboardSummary).toHaveBeenCalledWith(
        expect.objectContaining({
          period: 'custom',
          startDate: '2026-03-01',
          endDate: '2026-03-15',
        }),
      );
    });
  });

  it('opens quick add modal with preselected type', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/dashboard', auth: signedInAuth() });

    await screen.findByRole('heading', { name: 'Financial Dashboard' });

    const quickExpenseBtn = screen.getByTestId('quick-add-expense-btn');
    await user.click(quickExpenseBtn);

    expect(screen.getByRole('heading', { name: 'New Transaction' })).toBeVisible();
  });
});
