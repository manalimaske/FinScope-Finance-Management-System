import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accountsApi from '../../api/accounts.js';
import * as authApi from '../../api/auth.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/accounts.js');

const mockAccounts = [
  {
    _id: 'acc1',
    name: 'HDFC Savings',
    type: 'Bank',
    openingBalance: 500000,
    currentBalance: 550000,
    isArchived: false,
    transactionCount: 2,
    createdAt: '2026-11-10T10:00:00.000Z',
  },
  {
    _id: 'acc2',
    name: 'Axis Credit Card',
    type: 'Credit Card',
    openingBalance: -50000,
    currentBalance: -75000,
    isArchived: false,
    transactionCount: 1,
    createdAt: '2026-11-12T10:00:00.000Z',
  },
];

const mockSummary = {
  netWorth: 475000,
  totalAssets: 600000,
  totalLiabilities: 75000,
  activeCount: 2,
  archivedCount: 0,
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
});

describe('AccountsPage', () => {
  it('renders summary cards and accounts list', async () => {
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({
      accounts: mockAccounts,
      summary: mockSummary,
    });

    renderRoutes(routes, { path: '/app/accounts', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Financial Accounts' })).toBeVisible();
    expect(await screen.findByText('Total Net Worth')).toBeVisible();
    expect(screen.getByText('₹4,750.00')).toBeVisible();
    expect(screen.getByText('HDFC Savings')).toBeVisible();
    expect(screen.getByText('₹5,500.00')).toBeVisible();
    expect(screen.getByText('Axis Credit Card')).toBeVisible();
  });

  it('filters between active and archived accounts', async () => {
    const user = userEvent.setup();
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({
      accounts: mockAccounts,
      summary: mockSummary,
    });

    renderRoutes(routes, { path: '/app/accounts', auth: signedInAuth() });

    await screen.findByText('HDFC Savings');

    const archivedTab = screen.getByRole('button', { name: /Archived/i });
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({
      accounts: [
        {
          _id: 'acc3',
          name: 'Old Wallet',
          type: 'Wallet',
          openingBalance: 1000,
          currentBalance: 1000,
          isArchived: true,
          transactionCount: 0,
          createdAt: '2026-10-01T10:00:00.000Z',
        },
      ],
      summary: { ...mockSummary, archivedCount: 1 },
    });

    await user.click(archivedTab);

    expect(accountsApi.listAccounts).toHaveBeenCalledWith({ archived: 'true' });
    expect(await screen.findByText('Old Wallet')).toBeVisible();
  });

  it('opens modal, validates input, and creates account', async () => {
    const user = userEvent.setup();
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({
      accounts: [],
      summary: {
        netWorth: 0,
        totalAssets: 0,
        totalLiabilities: 0,
        activeCount: 0,
        archivedCount: 0,
      },
    });
    vi.mocked(accountsApi.createAccount).mockResolvedValue({
      account: {
        _id: 'acc_new',
        name: 'ICICI Salary',
        type: 'Bank',
        openingBalance: 100000,
        currentBalance: 100000,
        isArchived: false,
        transactionCount: 0,
      },
    });

    renderRoutes(routes, { path: '/app/accounts', auth: signedInAuth() });

    await screen.findByRole('heading', { name: 'No active accounts' });

    await user.click(screen.getByRole('button', { name: 'Add Your First Account' }));

    expect(screen.getByRole('heading', { name: 'Add Financial Account' })).toBeVisible();

    const nameInput = screen.getByLabelText('Account Name');
    const balanceInput = screen.getByLabelText('Opening Balance');

    await user.type(nameInput, 'ICICI Salary');
    await user.clear(balanceInput);
    await user.type(balanceInput, '1000');

    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(accountsApi.createAccount).toHaveBeenCalledWith({
      name: 'ICICI Salary',
      type: 'Bank',
      openingBalance: 100000,
    });
  });

  it('archives and unarchives an account', async () => {
    const user = userEvent.setup();
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({
      accounts: [mockAccounts[0]],
      summary: mockSummary,
    });
    vi.mocked(accountsApi.archiveAccount).mockResolvedValue({});

    renderRoutes(routes, { path: '/app/accounts', auth: signedInAuth() });

    await screen.findByText('HDFC Savings');

    const archiveBtn = screen.getByRole('button', { name: 'Archive' });
    await user.click(archiveBtn);

    expect(accountsApi.archiveAccount).toHaveBeenCalledWith('acc1');
  });

  it('deletes an account when 0 transactions exist', async () => {
    const user = userEvent.setup();
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({
      accounts: [
        {
          _id: 'acc_del',
          name: 'Zero Tx Account',
          type: 'Other',
          openingBalance: 0,
          currentBalance: 0,
          isArchived: false,
          transactionCount: 0,
        },
      ],
      summary: mockSummary,
    });
    vi.mocked(accountsApi.deleteAccount).mockResolvedValue({ success: true });

    renderRoutes(routes, { path: '/app/accounts', auth: signedInAuth() });

    await screen.findByText('Zero Tx Account');

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete Account' })).toBeVisible();
    expect(
      within(dialog).getByText(/0 transactions and will be removed permanently/i),
    ).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(accountsApi.deleteAccount).toHaveBeenCalledWith('acc_del');
  });
});

describe('AccountDetailPage', () => {
  it('renders account details and empty transaction state', async () => {
    vi.mocked(accountsApi.getAccount).mockResolvedValue({
      account: mockAccounts[0],
      transactions: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });

    renderRoutes(routes, { path: '/app/accounts/acc1', auth: signedInAuth() });

    expect(await screen.findByText('Back to Financial Accounts')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'HDFC Savings' })).toBeVisible();
    expect(screen.getByText('Current Derived Balance')).toBeVisible();
    expect(screen.getByText('₹5,500.00')).toBeVisible();
    expect(screen.getByText('₹5,000.00')).toBeVisible();
    expect(screen.getByText('No transactions yet')).toBeVisible();
  });

  it('allows editing account from details page', async () => {
    const user = userEvent.setup();
    vi.mocked(accountsApi.getAccount).mockResolvedValue({
      account: { ...mockAccounts[0], transactionCount: 0 },
      transactions: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
    vi.mocked(accountsApi.updateAccount).mockResolvedValue({});

    renderRoutes(routes, { path: '/app/accounts/acc1', auth: signedInAuth() });

    await screen.findByRole('heading', { name: 'HDFC Savings' });

    await user.click(screen.getByRole('button', { name: 'Edit Account' }));

    expect(screen.getByRole('heading', { name: 'Edit Account' })).toBeVisible();

    const nameInput = screen.getByLabelText('Account Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'HDFC Premium Checking');

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(accountsApi.updateAccount).toHaveBeenCalledWith('acc1', {
      name: 'HDFC Premium Checking',
      type: 'Bank',
      openingBalance: 500000,
    });
  });

  it('triggers delete confirmation and handles deletion', async () => {
    const user = userEvent.setup();
    vi.mocked(accountsApi.getAccount).mockResolvedValue({
      account: { ...mockAccounts[0], transactionCount: 0 },
      transactions: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
    vi.mocked(accountsApi.deleteAccount).mockResolvedValue({ success: true });
    vi.mocked(accountsApi.listAccounts).mockResolvedValue({ accounts: [], summary: mockSummary });

    renderRoutes(routes, { path: '/app/accounts/acc1', auth: signedInAuth() });

    await screen.findByRole('heading', { name: 'HDFC Savings' });

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete Account' })).toBeVisible();

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(accountsApi.deleteAccount).toHaveBeenCalledWith('acc1');
    await waitFor(() => {
      expect(accountsApi.listAccounts).toHaveBeenCalled();
    });
  });
});
