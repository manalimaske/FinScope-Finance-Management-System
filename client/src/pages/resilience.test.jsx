import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accountsApi from '../api/accounts.js';
import * as authApi from '../api/auth.js';
import * as budgetsApi from '../api/budgets.js';
import * as categoriesApi from '../api/categories.js';
import * as dashboardApi from '../api/dashboard.js';
import * as notificationsApi from '../api/notifications.js';
import * as recurringApi from '../api/recurring.js';
import { routes } from '../routes.jsx';
import { renderRoutes, signedInAuth } from '../test/renderWithProviders.jsx';

// A brand-new user has no data anywhere. Every page must render its empty state, not crash
// or show a blank screen. (Accounts, goals and transactions are covered in their own tests.)

vi.mock('../api/auth.js');
vi.mock('../api/accounts.js');
vi.mock('../api/categories.js');
vi.mock('../api/dashboard.js');
vi.mock('../api/budgets.js');
vi.mock('../api/recurring.js');
vi.mock('../api/notifications.js');

const newUser = {
  id: 'u-new',
  name: 'New User',
  email: 'new@finscope.test',
  role: 'user',
  setupCompleted: true,
  preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
};

const zeroDelta = { current: 0, previous: 0, deltaPercentage: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue(newUser);
  vi.mocked(accountsApi.listAccounts).mockResolvedValue({ accounts: [] });
  vi.mocked(categoriesApi.listCategories).mockResolvedValue({ categories: [] });
  vi.mocked(notificationsApi.getUnreadCount).mockResolvedValue({ unreadCount: 0 });
});

const open = (path) => renderRoutes(routes, { path, auth: signedInAuth(newUser) });

describe('Zero-data empty states', () => {
  it('Dashboard shows zero figures and empty widgets', async () => {
    vi.mocked(dashboardApi.getDashboardSummary).mockResolvedValue({
      dateRange: { startDate: '2026-12-01T00:00:00.000Z', endDate: '2026-12-31T23:59:59.999Z' },
      metrics: {
        totalBalance: 0,
        totalAssets: 0,
        totalLiabilities: 0,
        income: zeroDelta,
        expenses: zeroDelta,
        netCashFlow: zeroDelta,
        savingsProgress: { active: false, message: 'No savings goals yet' },
        budgetUtilization: { active: false, message: 'No budget for this period' },
      },
      categoryBreakdown: [],
      monthlyHistory: [],
      spendingTrend: [],
      recentTransactions: [],
    });

    open('/app/dashboard');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Financial Dashboard' }),
    ).toBeVisible();
    expect(screen.getByText('No category expenses recorded for this period.')).toBeVisible();
    expect(screen.getByText('No spending data for this period.')).toBeVisible();
    expect(screen.getByText(/No transactions yet/)).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Budgets invites the user to create a first budget', async () => {
    vi.mocked(budgetsApi.getCurrentBudget).mockResolvedValue({
      budget: null,
      currentPeriod: {
        periodStart: '2026-12-01T00:00:00.000Z',
        periodEnd: '2027-01-01T00:00:00.000Z',
      },
    });
    vi.mocked(budgetsApi.listBudgets).mockResolvedValue({
      budgets: [],
      pagination: { total: 0, page: 1, limit: 12, pages: 0 },
    });

    open('/app/budgets');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Budgets & Limits' }),
    ).toBeVisible();
    expect(screen.getByText('No Budget for This Period')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Configure Budget' })).toBeEnabled();
  });

  it('Recurring shows no rules and no upcoming occurrences', async () => {
    vi.mocked(recurringApi.listRecurringRules).mockResolvedValue({ rules: [], count: 0 });
    vi.mocked(recurringApi.getUpcomingOccurrences).mockResolvedValue({
      occurrences: [],
      startDate: '2026-12-01T00:00:00.000Z',
      endDate: '2026-12-31T00:00:00.000Z',
    });

    open('/app/recurring');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Recurring Transactions' }),
    ).toBeVisible();
    expect(await screen.findByText('No recurring rules set up yet')).toBeVisible();
    expect(screen.getByText(/No upcoming occurrences scheduled/)).toBeVisible();
  });

  it('Notifications shows an empty inbox', async () => {
    vi.mocked(notificationsApi.listNotifications).mockResolvedValue({
      notifications: [],
      unreadCount: 0,
      hasMore: false,
    });
    vi.mocked(notificationsApi.getNotificationPreferences).mockResolvedValue({ preferences: {} });

    open('/app/notifications');

    expect(await screen.findByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible();
    expect(await screen.findByText('No notifications yet')).toBeVisible();
  });

  it('Categories shows an empty list for the active tab', async () => {
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue({ totals: [] });

    open('/app/categories');

    expect(await screen.findByRole('heading', { level: 1, name: 'Categories' })).toBeVisible();
    expect(await screen.findByText('No expense categories found')).toBeVisible();
  });
});
