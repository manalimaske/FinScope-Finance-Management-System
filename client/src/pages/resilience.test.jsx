import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accountsApi from '../api/accounts.js';
import * as authApi from '../api/auth.js';
import * as budgetsApi from '../api/budgets.js';
import * as categoriesApi from '../api/categories.js';
import * as dashboardApi from '../api/dashboard.js';
import * as goalsApi from '../api/goals.js';
import * as notificationsApi from '../api/notifications.js';
import * as recurringApi from '../api/recurring.js';
import * as transactionsApi from '../api/transactions.js';
import { routes } from '../routes.jsx';
import { renderRoutes, signedInAuth } from '../test/renderWithProviders.jsx';

vi.mock('../api/auth.js');
vi.mock('../api/accounts.js');
vi.mock('../api/categories.js');
vi.mock('../api/dashboard.js');
vi.mock('../api/transactions.js');
vi.mock('../api/budgets.js');
vi.mock('../api/goals.js');
vi.mock('../api/recurring.js');
vi.mock('../api/notifications.js');

describe('Module 15: Client Resilience & Zero-Data Empty States', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(authApi.getMe).mockResolvedValue({
      id: 'test-user-id',
      name: 'Resilient Tester',
      email: 'resilient@finscope.test',
      role: 'user',
      setupCompleted: true,
      preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
    });

    vi.mocked(accountsApi.listAccounts).mockResolvedValue({ accounts: [] });
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({ categories: [] });
    vi.mocked(notificationsApi.listNotifications).mockResolvedValue({
      notifications: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    vi.mocked(notificationsApi.getUnreadCount).mockResolvedValue({ unreadCount: 0 });
  });

  it('1. Dashboard renders zero metrics and empty widgets without runtime exceptions', async () => {
    vi.mocked(dashboardApi.getDashboard).mockResolvedValue({
      period: 'this-month',
      dateRange: {
        startDate: '2026-11-01T00:00:00.000Z',
        endDate: '2026-11-30T23:59:59.999Z',
      },
      metrics: {
        totalBalance: 0,
        totalAssets: 0,
        totalLiabilities: 0,
        income: { current: 0, previous: 0, deltaPercentage: null },
        expenses: { current: 0, previous: 0, deltaPercentage: null },
        netCashFlow: { current: 0, previous: 0, deltaPercentage: null },
        savingsProgress: { active: false, message: 'No savings goals set' },
        budgetUtilization: { active: false, message: 'No active budget' },
      },
      categoryBreakdown: [],
      monthlyHistory: [],
      recentTransactions: [],
    });

    renderRoutes(routes, { path: '/app', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    expect(screen.getByText('Total Balance')).toBeVisible();
    expect(screen.getByText('Income')).toBeVisible();
    expect(screen.getByText('Expenses')).toBeVisible();
    expect(screen.getByText('Net Cash Flow')).toBeVisible();
  });

  it('2. Transactions page renders empty state illustration and actionable buttons with 0 records', async () => {
    vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
      transactions: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Transactions' })).toBeVisible();
    expect(screen.getByText('No transactions found')).toBeVisible();
  });

  it('3. Accounts page renders empty state cleanly when user has no accounts', async () => {
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({ accounts: [] });

    renderRoutes(routes, { path: '/app/accounts', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Accounts' })).toBeVisible();
    expect(screen.getByText('No accounts found')).toBeVisible();
  });

  it('4. Budgets page renders empty state inviting user to create first budget', async () => {
    vi.mocked(budgetsApi.getCurrentBudget).mockResolvedValue({ budget: null });
    vi.mocked(budgetsApi.listBudgets).mockResolvedValue({ budgets: [] });

    renderRoutes(routes, { path: '/app/budgets', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Budgets' })).toBeVisible();
    expect(screen.getByText('No budget set for this period')).toBeVisible();
  });

  it('5. Savings Goals page renders empty state when zero goals exist', async () => {
    vi.mocked(goalsApi.listGoals).mockResolvedValue({
      goals: [],
      summary: { totalSaved: 0, totalTarget: 0, overallProgress: 0, activeCount: 0 },
    });
    vi.mocked(goalsApi.getGoalsSummary).mockResolvedValue({
      totalSaved: 0,
      totalTarget: 0,
      overallProgress: 0,
      activeCount: 0,
    });

    renderRoutes(routes, { path: '/app/goals', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Savings Goals' })).toBeVisible();
    expect(screen.getByText('No savings goals yet')).toBeVisible();
  });

  it('6. Recurring transactions page renders empty state with zero rules', async () => {
    vi.mocked(recurringApi.listRecurringRules).mockResolvedValue({
      rules: [],
      stats: { totalActive: 0, totalPaused: 0, totalCancelled: 0, totalMonthlyAmount: 0 },
    });
    vi.mocked(recurringApi.getUpcomingOccurrences).mockResolvedValue({ occurrences: [] });

    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Recurring Transactions' }),
    ).toBeVisible();
    expect(screen.getByText('No recurring rules found')).toBeVisible();
  });

  it('7. Notifications page renders empty state when inbox is clean', async () => {
    vi.mocked(notificationsApi.listNotifications).mockResolvedValue({
      notifications: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible();
    expect(screen.getByText('No notifications')).toBeVisible();
  });
});
