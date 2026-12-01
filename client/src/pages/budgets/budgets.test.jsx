import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import * as budgetsApi from '../../api/budgets.js';
import * as categoriesApi from '../../api/categories.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/budgets.js');
vi.mock('../../api/categories.js');

const mockCategories = [
  {
    id: 'cat-food',
    name: 'Food & Dining',
    type: 'expense',
    icon: 'utensils',
    color: '#EF4444',
    isArchived: false,
  },
  {
    id: 'cat-transport',
    name: 'Transportation',
    type: 'expense',
    icon: 'car',
    color: '#3B82F6',
    isArchived: false,
  },
];

const mockCurrentBudget = {
  id: 'b-current',
  periodStart: '2026-11-01T00:00:00.000Z',
  periodEnd: '2026-12-01T00:00:00.000Z',
  overallLimit: 5000000, // 50,000 INR
  overallSpent: 4200000, // 42,000 INR -> 84%
  overallRemaining: 800000,
  overallUtilization: 84.0,
  categoryLimits: [
    {
      categoryId: 'cat-food',
      category: mockCategories[0],
      limit: 2500000,
      carryForward: true,
      carryForwardAmount: 500000,
      effectiveLimit: 3000000,
      spent: 2700000,
      remaining: 300000,
      utilization: 90.0,
    },
    {
      categoryId: 'cat-transport',
      category: mockCategories[1],
      limit: 1500000,
      carryForward: false,
      carryForwardAmount: 0,
      effectiveLimit: 1500000,
      spent: 1500000,
      remaining: 0,
      utilization: 100.0,
    },
  ],
  triggeredAlerts: [
    {
      categoryId: null,
      threshold: 75,
      triggeredAt: '2026-11-10T12:00:00.000Z',
      spent: 4200000,
      limit: 5000000,
    },
    {
      categoryId: 'cat-food',
      threshold: 90,
      triggeredAt: '2026-11-12T12:00:00.000Z',
      spent: 2700000,
      limit: 3000000,
    },
  ],
};

const mockHistoryBudgets = [
  {
    id: 'b-past-1',
    periodStart: '2026-10-01T00:00:00.000Z',
    periodEnd: '2026-11-01T00:00:00.000Z',
    overallLimit: 4000000,
    overallSpent: 3500000,
    overallRemaining: 500000,
    overallUtilization: 87.5,
    categoryLimits: [
      {
        categoryId: 'cat-food',
        category: mockCategories[0],
        limit: 2000000,
        effectiveLimit: 2000000,
        spent: 1500000,
        remaining: 500000,
        utilization: 75.0,
      },
    ],
    triggeredAlerts: [],
  },
];

describe('BudgetsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(authApi.getMe).mockResolvedValue({
      id: 'u1',
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'user',
      preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
    });
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({ categories: mockCategories });
    vi.mocked(budgetsApi.getCurrentBudget).mockResolvedValue({
      budget: mockCurrentBudget,
      currentPeriod: {
        periodStart: '2026-11-01T00:00:00.000Z',
        periodEnd: '2026-12-01T00:00:00.000Z',
      },
    });
    vi.mocked(budgetsApi.listBudgets).mockResolvedValue({
      budgets: [mockCurrentBudget, ...mockHistoryBudgets],
      pagination: { total: 2, page: 1, limit: 12, pages: 1 },
    });
    vi.mocked(budgetsApi.createBudget).mockResolvedValue({ budget: mockCurrentBudget });
    vi.mocked(budgetsApi.updateBudget).mockResolvedValue({ budget: mockCurrentBudget });
  });

  it('renders budget overview, metrics, and progress bar', async () => {
    renderRoutes(routes, { path: '/app/budgets', auth: signedInAuth() });

    expect(screen.getByRole('status')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Budgets & Limits')).toBeInTheDocument();
    });

    // Check overview card details
    expect(screen.getByText('84% Spent')).toBeInTheDocument();
    expect(screen.getByText('Total Budget')).toBeInTheDocument();
    expect(screen.getByText('Spent so far')).toBeInTheDocument();
    expect(screen.getAllByText('Remaining').length).toBeGreaterThanOrEqual(1);

    // Check alert banner for 75% reached
    expect(screen.getByText(/Budget Warning: 75% Reached/i)).toBeInTheDocument();
  });

  it('renders Planned vs Actual category breakdown table', async () => {
    renderRoutes(routes, { path: '/app/budgets', auth: signedInAuth() });

    await waitFor(() => {
      expect(screen.getByText('Planned vs. Actual Spending')).toBeInTheDocument();
    });

    expect(screen.getByText('Food & Dining')).toBeInTheDocument();
    expect(screen.getByText('Transportation')).toBeInTheDocument();
    expect(screen.getByText('Alert: 90%')).toBeInTheDocument();
    expect(screen.getByText('Total Categories')).toBeInTheDocument();
  });

  it('renders empty state when no active budget exists', async () => {
    budgetsApi.getCurrentBudget.mockResolvedValueOnce({
      budget: null,
      currentPeriod: {
        periodStart: '2026-11-01T00:00:00.000Z',
        periodEnd: '2026-12-01T00:00:00.000Z',
      },
    });

    renderRoutes(routes, { path: '/app/budgets', auth: signedInAuth() });

    await waitFor(() => {
      expect(screen.getByText('No Budget for This Period')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Create Budget/i })).toBeInTheDocument();
  });

  it('renders history list and allows expanding a historical period', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/budgets', auth: signedInAuth() });

    await waitFor(() => {
      expect(screen.getByText('Budget History')).toBeInTheDocument();
    });

    expect(screen.getByText('Under Budget')).toBeInTheDocument();

    // Click on history item to expand
    const historyItem = screen.getByText('Under Budget');
    await user.click(historyItem);

    await waitFor(() => {
      expect(screen.getByText('Category Breakdown')).toBeInTheDocument();
    });
  });

  it('opens modal, validates overall limit, and enforces category limit invariant', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/budgets', auth: signedInAuth() });

    await waitFor(() => {
      expect(screen.getByText('Modify Budget')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Modify Budget'));

    expect(screen.getByText('Edit Period Budget')).toBeInTheDocument();

    const overallInput = screen.getByLabelText(/Overall Budget Limit/i);
    expect(overallInput).toBeInTheDocument();

    // Type a lower overall limit than categories sum (which is 25,000 + 15,000 = 40,000)
    await user.clear(overallInput);
    await user.type(overallInput, '30000');

    // Should indicate exceeded
    await waitFor(() => {
      expect(screen.getByText(/Exceeded by/i)).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole('button', { name: /Update Budget/i });
    expect(submitBtn).toBeDisabled();

    // Fix the overall limit to be greater than category sum
    await user.clear(overallInput);
    await user.type(overallInput, '60000');

    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled();
    });

    await user.click(submitBtn);

    await waitFor(() => {
      expect(budgetsApi.updateBudget).toHaveBeenCalledWith(
        'b-current',
        expect.objectContaining({
          overallLimit: 6000000,
        }),
      );
    });
  });
});
