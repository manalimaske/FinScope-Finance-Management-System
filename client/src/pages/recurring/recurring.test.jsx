import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import * as recurringApi from '../../api/recurring.js';
import * as accountsApi from '../../api/accounts.js';
import * as categoriesApi from '../../api/categories.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/recurring.js');
vi.mock('../../api/accounts.js');
vi.mock('../../api/categories.js');

const mockAccount = {
  id: 'acc-1',
  name: 'HDFC Salary Account',
  type: 'checking',
};

const mockCategory1 = {
  id: 'cat-1',
  name: 'Subscriptions',
  type: 'expense',
};

const mockCategory2 = {
  id: 'cat-2',
  name: 'Salary',
  type: 'income',
};

const mockRule1 = {
  id: 'rule-1',
  type: 'expense',
  amount: 49900, // 499.00
  description: 'Netflix Premium',
  notes: 'Family sharing',
  frequency: 'monthly',
  startDate: '2026-11-01T00:00:00.000Z',
  endDate: null,
  status: 'active',
  nextOccurrenceDate: '2026-12-01T00:00:00.000Z',
  originalStartDay: 1,
  accountId: 'acc-1',
  categoryId: 'cat-1',
  account: { id: 'acc-1', name: 'HDFC Salary Account' },
  category: { id: 'cat-1', name: 'Subscriptions' },
};

const mockRule2 = {
  id: 'rule-2',
  type: 'income',
  amount: 15000000, // 150,000.00
  description: 'Monthly Tech Salary',
  notes: 'Direct deposit',
  frequency: 'monthly',
  startDate: '2026-11-01T00:00:00.000Z',
  endDate: null,
  status: 'active',
  nextOccurrenceDate: '2026-12-01T00:00:00.000Z',
  originalStartDay: 1,
  accountId: 'acc-1',
  categoryId: 'cat-2',
  account: { id: 'acc-1', name: 'HDFC Salary Account' },
  category: { id: 'cat-2', name: 'Salary' },
};

const mockUpcoming = [
  {
    ruleId: 'rule-1',
    date: '2026-12-01T00:00:00.000Z',
    description: 'Netflix Premium',
    amount: 49900,
    type: 'expense',
    accountId: 'acc-1',
    categoryId: 'cat-1',
    account: { id: 'acc-1', name: 'HDFC Salary Account' },
    category: { id: 'cat-1', name: 'Subscriptions' },
  },
  {
    ruleId: 'rule-2',
    date: '2026-12-01T00:00:00.000Z',
    description: 'Monthly Tech Salary',
    amount: 15000000,
    type: 'income',
    accountId: 'acc-1',
    categoryId: 'cat-2',
    account: { id: 'acc-1', name: 'HDFC Salary Account' },
    category: { id: 'cat-2', name: 'Salary' },
  },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Manali Maske',
    email: 'manali@example.com',
    role: 'user',
    preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
  });

  vi.mocked(recurringApi.listRecurringRules).mockResolvedValue({
    rules: [mockRule1, mockRule2],
    count: 2,
  });
  vi.mocked(recurringApi.getUpcomingOccurrences).mockResolvedValue({
    occurrences: mockUpcoming,
    startDate: '2026-11-17T00:00:00.000Z',
    endDate: '2026-12-17T00:00:00.000Z',
  });
  vi.mocked(accountsApi.listAccounts).mockResolvedValue({
    accounts: [mockAccount],
  });
  vi.mocked(categoriesApi.listCategories).mockResolvedValue({
    categories: [mockCategory1, mockCategory2],
  });
});

describe('RecurringPage', () => {
  it('renders summary cards, rules list, and upcoming forecast', async () => {
    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();

    // Summary metrics cards
    expect(screen.getByText('Active Rules')).toBeVisible();
    expect(screen.getByText('Est. Monthly Outflow')).toBeVisible();
    expect(screen.getByText('Est. Monthly Inflow')).toBeVisible();
    expect(screen.getByText('2')).toBeVisible(); // active rules count

    // Rules and Upcoming
    expect(screen.getAllByText('Netflix Premium').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Monthly Tech Salary').length).toBeGreaterThanOrEqual(1);

    // Upcoming forecast section
    expect(screen.getByText('Upcoming Forecast (30 Days)')).toBeVisible();
    expect(screen.getByText('2 occurrences')).toBeVisible();
  });

  it('filters rules by status tab', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();

    vi.mocked(recurringApi.listRecurringRules).mockResolvedValueOnce({
      rules: [],
      count: 0,
    });

    const pausedTab = screen.getByRole('button', { name: 'Paused' });
    await user.click(pausedTab);

    await waitFor(() => {
      expect(recurringApi.listRecurringRules).toHaveBeenCalledWith({ status: 'paused' });
    });
  });

  it('opens modal and creates a new recurring rule', async () => {
    const user = userEvent.setup();
    vi.mocked(recurringApi.createRecurringRule).mockResolvedValueOnce({
      ...mockRule1,
      id: 'rule-new',
      description: 'Gym Membership',
      amount: 150000,
    });

    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();

    const newBtn = screen.getByRole('button', { name: '+ New Recurring Rule' });
    await user.click(newBtn);

    expect(screen.getByRole('dialog', { name: 'New Recurring Rule' })).toBeVisible();

    const descInput = screen.getByLabelText('Description');
    await user.type(descInput, 'Gym Membership');

    const amountInput = screen.getByLabelText(/Amount/);
    await user.type(amountInput, '1500');

    const submitBtn = screen.getByRole('button', { name: 'Create Rule' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(recurringApi.createRecurringRule).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Gym Membership',
          amount: 150000,
          accountId: 'acc-1',
          categoryId: 'cat-1',
        }),
      );
    });
  });

  it('pauses an active recurring rule', async () => {
    const user = userEvent.setup();
    vi.mocked(recurringApi.updateRecurringStatus).mockResolvedValueOnce({
      ...mockRule1,
      status: 'paused',
    });

    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();

    const pauseBtn = screen.getByRole('button', { name: 'Pause Netflix Premium' });
    await user.click(pauseBtn);

    await waitFor(() => {
      expect(recurringApi.updateRecurringStatus).toHaveBeenCalledWith('rule-1', 'paused');
    });
  });

  it('deletes a recurring rule after confirmation', async () => {
    const user = userEvent.setup();
    vi.mocked(recurringApi.deleteRecurringRule).mockResolvedValueOnce({
      id: 'rule-1',
      deleted: true,
    });

    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();

    const deleteBtn = screen.getByRole('button', { name: 'Delete Netflix Premium' });
    await user.click(deleteBtn);

    // Confirmation dialog appears
    expect(screen.getByRole('dialog', { name: 'Delete Recurring Rule?' })).toBeVisible();
    expect(
      screen.getByText(/Past transactions generated by this rule will be preserved/),
    ).toBeVisible();

    const confirmDeleteBtn = screen.getByRole('button', { name: 'Delete Rule' });
    await user.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(recurringApi.deleteRecurringRule).toHaveBeenCalledWith('rule-1');
    });
  });

  it('processes due transactions on demand', async () => {
    const user = userEvent.setup();
    vi.mocked(recurringApi.processRecurringRules).mockResolvedValueOnce({
      processedCount: 2,
    });

    renderRoutes(routes, { path: '/app/recurring', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();

    const processBtn = screen.getByRole('button', { name: 'Process Due Now' });
    await user.click(processBtn);

    await waitFor(() => {
      expect(recurringApi.processRecurringRules).toHaveBeenCalled();
    });

    expect(
      await screen.findByText('Successfully generated 2 due recurring transactions!'),
    ).toBeVisible();
  });
});
