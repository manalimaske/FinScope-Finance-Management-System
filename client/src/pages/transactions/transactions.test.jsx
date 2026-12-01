import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accountsApi from '../../api/accounts.js';
import * as authApi from '../../api/auth.js';
import * as categoriesApi from '../../api/categories.js';
import * as transactionsApi from '../../api/transactions.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/accounts.js');
vi.mock('../../api/categories.js');
vi.mock('../../api/transactions.js');

const mockAccounts = [
  { _id: 'acc1', name: 'Main Checking', type: 'Bank' },
  { _id: 'acc2', name: 'Savings Vault', type: 'Bank' },
];

const mockCategories = [
  { id: 'cat1', name: 'Groceries', type: 'expense', icon: 'shopping-bag', color: '#10B981' },
  { id: 'cat2', name: 'Salary', type: 'income', icon: 'briefcase', color: '#3B82F6' },
];

const mockTransactions = [
  {
    id: 'tx1',
    type: 'expense',
    amount: 150000, // 1,500.00
    account: { id: 'acc1', name: 'Main Checking', type: 'Bank' },
    category: {
      id: 'cat1',
      name: 'Groceries',
      type: 'expense',
      icon: 'shopping-bag',
      color: '#10B981',
    },
    date: '2026-03-10T12:00:00.000Z',
    description: 'Weekly Supermarket',
    notes: 'Produce and dairy',
    attachments: [],
  },
  {
    id: 'tx2',
    type: 'income',
    amount: 5000000, // 50,000.00
    account: { id: 'acc1', name: 'Main Checking', type: 'Bank' },
    category: { id: 'cat2', name: 'Salary', type: 'income', icon: 'briefcase', color: '#3B82F6' },
    date: '2026-03-01T10:00:00.000Z',
    description: 'March Salary',
    notes: null,
    attachments: [],
  },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'user',
    preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
  });
  vi.mocked(accountsApi.listAccounts).mockResolvedValue({
    accounts: mockAccounts,
  });
  vi.mocked(categoriesApi.listCategories).mockResolvedValue({
    categories: mockCategories,
  });
});

describe('TransactionsPage & TransactionModal', () => {
  it('renders summary cards and transaction list', async () => {
    vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
      transactions: mockTransactions,
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Transactions' })).toBeVisible();
    expect(await screen.findByText('Total Inflow')).toBeVisible();
    expect(screen.getByText('Total Outflow')).toBeVisible();
    expect(screen.getByText('Net Cash Flow')).toBeVisible();

    expect(await screen.findByText('Weekly Supermarket')).toBeVisible();
    expect(screen.getByText('March Salary')).toBeVisible();
  });

  it('filters by type', async () => {
    const user = userEvent.setup();
    vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
      transactions: mockTransactions,
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

    await screen.findByText('Weekly Supermarket');

    const typeSelect = screen.getByTestId('filter-type-select');
    await user.selectOptions(typeSelect, 'expense');

    await waitFor(() => {
      expect(transactionsApi.listTransactions).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'expense' }),
      );
    });
  });

  it('opens modal and creates a new transaction', async () => {
    const user = userEvent.setup();
    vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
      transactions: mockTransactions,
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(transactionsApi.createTransaction).mockResolvedValue({
      transaction: {
        id: 'tx-new',
        type: 'expense',
        amount: 25000,
        description: 'Coffee Beans',
      },
    });

    renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

    await screen.findByText('Weekly Supermarket');

    await user.click(screen.getByTestId('add-transaction-btn'));

    expect(screen.getByRole('heading', { name: 'New Transaction' })).toBeVisible();

    const amountInput = screen.getByTestId('tx-amount-input');
    await user.type(amountInput, '250.00');

    const descInput = screen.getByTestId('tx-desc-input');
    await user.type(descInput, 'Coffee Beans');

    const saveBtn = screen.getByTestId('save-transaction-btn');
    await user.click(saveBtn);

    await waitFor(() => {
      expect(transactionsApi.createTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'expense',
          amount: 25000, // 250 * 100 paise
          description: 'Coffee Beans',
        }),
      );
    });
  });

  it('handles transfer type selection in modal', async () => {
    const user = userEvent.setup();
    vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
      transactions: mockTransactions,
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(transactionsApi.createTransaction).mockResolvedValue({
      transaction: {
        id: 'tx-transfer',
        type: 'transfer',
        amount: 100000,
        description: 'Move to vault',
      },
    });

    renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

    await screen.findByText('Weekly Supermarket');

    await user.click(screen.getByTestId('add-transaction-btn'));

    const transferBtn = screen.getByTestId('tx-type-transfer');
    await user.click(transferBtn);

    // Destination account select should appear
    expect(screen.getByTestId('tx-to-account-select')).toBeVisible();

    const amountInput = screen.getByTestId('tx-amount-input');
    await user.type(amountInput, '1000.00');

    const toAccountSelect = screen.getByTestId('tx-to-account-select');
    await user.selectOptions(toAccountSelect, 'acc2');

    const descInput = screen.getByTestId('tx-desc-input');
    await user.type(descInput, 'Move to vault');

    const saveBtn = screen.getByTestId('save-transaction-btn');
    await user.click(saveBtn);

    await waitFor(() => {
      expect(transactionsApi.createTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'transfer',
          amount: 100000,
          toAccountId: 'acc2',
        }),
      );
    });
  });

  it('deletes a transaction with confirmation', async () => {
    const user = userEvent.setup();
    vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
      transactions: mockTransactions,
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(transactionsApi.deleteTransaction).mockResolvedValue({
      success: true,
      id: 'tx1',
    });

    renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

    await screen.findByText('Weekly Supermarket');

    const deleteBtn = screen.getByTestId('delete-tx-tx1');
    await user.click(deleteBtn);

    expect(screen.getByRole('heading', { name: 'Delete Transaction' })).toBeVisible();

    const confirmBtn = screen.getByTestId('confirm-delete-tx-btn');
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(transactionsApi.deleteTransaction).toHaveBeenCalledWith('tx1');
    });
  });

  describe('Module 6: Search, Filters & History', () => {
    it('initializes filters from URL query parameters', async () => {
      vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
        transactions: [mockTransactions[1]],
        pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });

      renderRoutes(routes, {
        path: '/app/transactions?q=Salary&type=income&sortBy=amount&sortOrder=asc',
        auth: signedInAuth(),
      });

      await screen.findByText('March Salary');

      expect(transactionsApi.listTransactions).toHaveBeenCalledWith(
        expect.objectContaining({
          q: 'Salary',
          type: 'income',
          sortBy: 'amount',
          sortOrder: 'asc',
        }),
      );

      expect(screen.getByTestId('filter-chip-q')).toBeVisible();
      expect(screen.getByTestId('filter-chip-type')).toBeVisible();
      expect(screen.getByTestId('filter-chip-sort')).toBeVisible();
    });

    it('searches by description and displays active filter chip', async () => {
      const user = userEvent.setup();
      vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
        transactions: mockTransactions,
        pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
      });

      renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

      await screen.findByText('Weekly Supermarket');

      const searchInput = screen.getByTestId('search-input');
      await user.type(searchInput, 'Coffee');

      await waitFor(() => {
        expect(transactionsApi.listTransactions).toHaveBeenCalledWith(
          expect.objectContaining({ q: 'Coffee' }),
        );
      });

      expect(screen.getByTestId('filter-chip-q')).toHaveTextContent('Search: "Coffee"');
    });

    it('changes sort options', async () => {
      const user = userEvent.setup();
      vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
        transactions: mockTransactions,
        pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
      });

      renderRoutes(routes, { path: '/app/transactions', auth: signedInAuth() });

      await screen.findByText('Weekly Supermarket');

      const sortSelect = screen.getByTestId('sort-select');
      await user.selectOptions(sortSelect, 'amount:desc');

      await waitFor(() => {
        expect(transactionsApi.listTransactions).toHaveBeenCalledWith(
          expect.objectContaining({ sortBy: 'amount', sortOrder: 'desc' }),
        );
      });

      expect(screen.getByTestId('filter-chip-sort')).toBeVisible();
    });

    it('removes a single filter chip', async () => {
      const user = userEvent.setup();
      vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
        transactions: mockTransactions,
        pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
      });

      renderRoutes(routes, {
        path: '/app/transactions?type=expense',
        auth: signedInAuth(),
      });

      await screen.findByText('Weekly Supermarket');

      expect(screen.getByTestId('filter-chip-type')).toBeVisible();

      const removeBtn = screen.getByLabelText('Remove type filter');
      await user.click(removeBtn);

      await waitFor(() => {
        expect(screen.queryByTestId('filter-chip-type')).toBeNull();
      });
    });

    it('displays empty search results state when filters yield no transactions', async () => {
      const user = userEvent.setup();
      vi.mocked(transactionsApi.listTransactions).mockResolvedValue({
        transactions: [],
        pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
      });

      renderRoutes(routes, {
        path: '/app/transactions?q=NonExistentItem',
        auth: signedInAuth(),
      });

      expect(await screen.findByText('No transactions found')).toBeVisible();
      expect(
        screen.getByText(
          'No transactions match your search and filter criteria. Try adjusting or clearing your filters.',
        ),
      ).toBeVisible();

      const clearBtn = screen.getByTestId('empty-clear-filters-btn');
      await user.click(clearBtn);

      await waitFor(() => {
        expect(screen.queryByTestId('filter-chip-q')).toBeNull();
      });
    });
  });
});
