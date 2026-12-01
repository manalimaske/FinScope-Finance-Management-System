import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import * as reportsApi from '../../api/reports.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/reports.js');

const mockReportData = {
  preset: 'this_month',
  dateRange: { startDate: '2026-11-01', endDate: '2026-11-30' },
  previousDateRange: { startDate: '2026-10-01', endDate: '2026-10-31' },
  totals: {
    income: 15000000, // 150,000.00
    expense: 4500000, // 45,000.00
    netSavings: 10500000,
    savingsRate: 70.0,
    transactionCount: 4,
    incomeCount: 1,
    expenseCount: 3,
    transferCount: 0,
  },
  comparison: {
    previous: {
      income: 14000000,
      expense: 5000000,
      netSavings: 9000000,
      savingsRate: 64.3,
      transactionCount: 5,
    },
    delta: {
      income: 1000000,
      expense: -500000,
      netSavings: 1500000,
    },
    percentageChange: {
      income: 7.1,
      expense: -10.0,
      netSavings: 16.7,
    },
  },
  categoryBreakdown: [
    {
      categoryId: 'cat-1',
      categoryName: 'Food & Dining',
      categoryColor: '#EF4444',
      amount: 2500000,
      count: 2,
      percentage: 55.6,
    },
    {
      categoryId: 'cat-2',
      categoryName: 'Subscriptions',
      categoryColor: '#8B5CF6',
      amount: 2000000,
      count: 1,
      percentage: 44.4,
    },
  ],
  incomeBreakdown: [
    {
      categoryId: 'cat-inc',
      categoryName: 'Tech Salary',
      categoryColor: '#10B981',
      amount: 15000000,
      count: 1,
      percentage: 100,
    },
  ],
  highestSpendingCategory: {
    categoryName: 'Food & Dining',
    categoryColor: '#EF4444',
    amount: 2500000,
    count: 2,
    percentage: 55.6,
  },
  highestSpendingMonth: '2026-11',
  cashFlowTimeline: [
    {
      month: '2026-11',
      income: 15000000,
      expense: 4500000,
      net: 10500000,
    },
  ],
  budgetPerformance: [
    {
      budgetId: 'bud-1',
      name: 'Monthly Budget',
      limit: 5000000,
      spent: 4500000,
      remaining: 500000,
      utilizationPercent: 90.0,
      status: 'warning',
    },
  ],
  accountBalances: [
    {
      accountId: 'acc-1',
      name: 'Main Checking',
      type: 'Checking',
      currentBalance: 8500000,
      inflow: 15000000,
      outflow: 4500000,
      netChange: 10500000,
    },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Manali Maske',
    email: 'manali@example.com',
    role: 'user',
    status: 'active',
    setupCompleted: true,
    preferences: { currency: 'INR', timezone: 'UTC' },
  });

  vi.mocked(reportsApi.getFinancialReport).mockResolvedValue(mockReportData);
  vi.mocked(reportsApi.downloadTransactionsCsv).mockResolvedValue('test.csv');
  vi.mocked(reportsApi.downloadTransactionsPdf).mockResolvedValue('test.pdf');
  vi.mocked(reportsApi.downloadFinancialReportPdf).mockResolvedValue('test.pdf');

  window.print = vi.fn();
});

describe('ReportsPage', () => {
  it('renders report KPI metrics, category breakdowns, budgets, and accounts', async () => {
    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    // Verify title and page layout
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Reports & Exports' }),
      ).toBeInTheDocument();
    });

    // Check KPI metrics rendered
    expect(await screen.findByText('Total Income')).toBeInTheDocument();
    expect(screen.getByText('Total Expenses')).toBeInTheDocument();
    expect(screen.getAllByText('Net Savings').length).toBeGreaterThan(0);
    expect(screen.getByText('Savings Rate')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();

    // Check Peak Spending
    expect(screen.getByText('Peak Spending Category')).toBeInTheDocument();
    expect(screen.getAllByText('Food & Dining').length).toBeGreaterThan(0);

    // Check Category Breakdown table
    expect(screen.getByText('Subscriptions')).toBeInTheDocument();

    // Check Budget Performance
    expect(screen.getByText('Monthly Budget')).toBeInTheDocument();
    expect(screen.getByText('Near Limit')).toBeInTheDocument();

    // Check Account Balances
    expect(screen.getByText('Main Checking')).toBeInTheDocument();
  });

  it('switches period presets and refetches report', async () => {
    const user = userEvent.setup();

    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Period:')).toBeInTheDocument();
    });

    const select = screen.getByLabelText('Period:');
    await user.selectOptions(select, 'last_month');

    await waitFor(() => {
      expect(reportsApi.getFinancialReport).toHaveBeenCalledWith(
        expect.objectContaining({ preset: 'last_month' }),
      );
    });
  });

  it('applies custom date range', async () => {
    const user = userEvent.setup();

    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Period:')).toBeInTheDocument();
    });

    // Switch to custom preset
    await user.selectOptions(screen.getByLabelText('Period:'), 'custom');

    // Fill in custom dates
    const startInput = screen.getByLabelText('Start date');
    const endInput = screen.getByLabelText('End date');
    await user.clear(startInput);
    await user.type(startInput, '2026-03-01');
    await user.clear(endInput);
    await user.type(endInput, '2026-03-31');

    const applyBtn = screen.getByRole('button', { name: 'Apply' });
    await user.click(applyBtn);

    await waitFor(() => {
      expect(reportsApi.getFinancialReport).toHaveBeenCalledWith(
        expect.objectContaining({
          preset: 'custom',
          startDate: '2026-03-01',
          endDate: '2026-03-31',
        }),
      );
    });
  });

  it('triggers CSV download when Export CSV button is clicked', async () => {
    const user = userEvent.setup();

    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Export CSV' })).toBeInTheDocument();
    });

    const csvBtn = screen.getByRole('button', { name: 'Export CSV' });
    await user.click(csvBtn);

    await waitFor(() => {
      expect(reportsApi.downloadTransactionsCsv).toHaveBeenCalledWith(
        expect.objectContaining({
          preset: 'this_month',
          startDate: '2026-11-01',
          endDate: '2026-11-30',
        }),
      );
    });
  });

  it('triggers Statement PDF download when Statement PDF button is clicked', async () => {
    const user = userEvent.setup();

    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Statement PDF' })).toBeInTheDocument();
    });

    const pdfBtn = screen.getByRole('button', { name: 'Statement PDF' });
    await user.click(pdfBtn);

    await waitFor(() => {
      expect(reportsApi.downloadTransactionsPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          preset: 'this_month',
          startDate: '2026-11-01',
          endDate: '2026-11-30',
        }),
      );
    });
  });

  it('triggers Financial Report PDF download when Financial Report button is clicked', async () => {
    const user = userEvent.setup();

    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Financial Report (PDF)' })).toBeInTheDocument();
    });

    const summaryPdfBtn = screen.getByRole('button', { name: 'Financial Report (PDF)' });
    await user.click(summaryPdfBtn);

    await waitFor(() => {
      expect(reportsApi.downloadFinancialReportPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          preset: 'this_month',
          startDate: '2026-11-01',
          endDate: '2026-11-30',
        }),
      );
    });
  });

  it('invokes window.print when Print button is clicked', async () => {
    const user = userEvent.setup();

    renderRoutes(routes, {
      path: '/app/reports',
      auth: signedInAuth(),
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Print Report' })).toBeInTheDocument();
    });

    const printBtn = screen.getByRole('button', { name: 'Print Report' });
    await user.click(printBtn);

    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
