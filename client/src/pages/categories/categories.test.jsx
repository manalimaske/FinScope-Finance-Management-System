import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as categoriesApi from '../../api/categories.js';
import * as authApi from '../../api/auth.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/categories.js');

const mockCategories = [
  {
    id: 'cat1',
    name: 'Food & Dining',
    type: 'expense',
    icon: 'utensils',
    color: '#F97316',
    isDefault: true,
    isArchived: false,
    transactionCount: 5,
  },
  {
    id: 'cat2',
    name: 'Transport',
    type: 'expense',
    icon: 'car',
    color: '#3B82F6',
    isDefault: true,
    isArchived: false,
    transactionCount: 0,
  },
];

const mockTotals = {
  overallTotal: 450000, // 4500.00
  totals: [
    {
      id: 'cat1',
      name: 'Food & Dining',
      type: 'expense',
      icon: 'utensils',
      color: '#F97316',
      total: 350000,
      percentage: 77.8,
      transactionCount: 5,
    },
    {
      id: 'cat2',
      name: 'Transport',
      type: 'expense',
      icon: 'car',
      color: '#3B82F6',
      total: 100000,
      percentage: 22.2,
      transactionCount: 0,
    },
  ],
  startDate: '2026-03-01',
  endDate: '2026-03-31',
  type: 'expense',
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

describe('CategoriesPage', () => {
  it('renders category list and spending overview', async () => {
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Categories' })).toBeVisible();
    expect(screen.getByText('Net Spending Overview')).toBeVisible();
    expect(screen.getByText('₹4,500.00')).toBeVisible();
    expect(screen.getByText('Food & Dining')).toBeVisible();
    expect(screen.getByText('Transport')).toBeVisible();
    expect(screen.getByText('₹3,500.00')).toBeVisible();
    expect(screen.getByText('₹1,000.00')).toBeVisible();
  });

  it('switches between Expense and Income tabs', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    const incomeTab = screen.getByTestId('tab-income');
    await user.click(incomeTab);

    await waitFor(() => {
      expect(categoriesApi.listCategories).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'income' }),
      );
    });
  });

  it('filters by archived status', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    const statusFilter = screen.getByTestId('status-filter');
    await user.selectOptions(statusFilter, 'true');

    await waitFor(() => {
      expect(categoriesApi.listCategories).toHaveBeenCalledWith(
        expect.objectContaining({ archived: 'true' }),
      );
    });
  });

  it('creates a new category through the modal', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);
    vi.mocked(categoriesApi.createCategory).mockResolvedValue({
      id: 'cat-new',
      name: 'Fitness',
      type: 'expense',
      icon: 'heart-pulse',
      color: '#EF4444',
      isArchived: false,
    });

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    await user.click(screen.getByTestId('add-category-btn'));

    expect(screen.getByRole('heading', { name: 'New Category' })).toBeVisible();

    const nameInput = screen.getByTestId('category-name-input');
    await user.type(nameInput, 'Fitness');

    const iconBtn = screen.getByTestId('icon-choice-heart-pulse');
    await user.click(iconBtn);

    const saveBtn = screen.getByTestId('save-category-btn');
    await user.click(saveBtn);

    await waitFor(() => {
      expect(categoriesApi.createCategory).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Fitness',
          type: 'expense',
          icon: 'heart-pulse',
        }),
      );
    });
  });

  it('updates an existing category', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);
    vi.mocked(categoriesApi.updateCategory).mockResolvedValue({
      id: 'cat1',
      name: 'Restaurants & Bars',
      type: 'expense',
      icon: 'utensils',
      color: '#F97316',
    });

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    const editBtn = screen.getByTestId('edit-cat-cat1');
    await user.click(editBtn);

    expect(screen.getByRole('heading', { name: 'Edit Category' })).toBeVisible();

    const nameInput = screen.getByTestId('category-name-input');
    await user.clear(nameInput);
    await user.type(nameInput, 'Restaurants & Bars');

    const saveBtn = screen.getByTestId('save-category-btn');
    await user.click(saveBtn);

    await waitFor(() => {
      expect(categoriesApi.updateCategory).toHaveBeenCalledWith(
        'cat1',
        expect.objectContaining({
          name: 'Restaurants & Bars',
        }),
      );
    });
  });

  it('toggles archive status', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);
    vi.mocked(categoriesApi.archiveCategory).mockResolvedValue({
      id: 'cat1',
      name: 'Food & Dining',
      isArchived: true,
    });

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    const archiveBtn = screen.getByTestId('archive-cat-cat1');
    await user.click(archiveBtn);

    await waitFor(() => {
      expect(categoriesApi.archiveCategory).toHaveBeenCalledWith('cat1');
    });
  });

  it('deletes an unused category', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);
    vi.mocked(categoriesApi.deleteCategory).mockResolvedValue({
      success: true,
      id: 'cat2',
    });

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Transport');

    // cat2 has transactionCount = 0
    const deleteBtn = screen.getByTestId('delete-cat-cat2');
    await user.click(deleteBtn);

    expect(screen.getByRole('heading', { name: 'Delete Category' })).toBeVisible();
    expect(screen.getByText(/Are you sure you want to permanently delete/)).toBeVisible();

    const confirmBtn = screen.getByTestId('confirm-delete-btn');
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(categoriesApi.deleteCategory).toHaveBeenCalledWith('cat2');
    });
  });

  it('suggests archive instead when category has transactions', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);
    vi.mocked(categoriesApi.archiveCategory).mockResolvedValue({
      id: 'cat1',
      name: 'Food & Dining',
      isArchived: true,
    });

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    // cat1 has transactionCount = 5
    const deleteBtn = screen.getByTestId('delete-cat-cat1');
    await user.click(deleteBtn);

    expect(screen.getByRole('heading', { name: 'Cannot Delete Category' })).toBeVisible();
    expect(screen.getByText(/is currently used by/)).toBeVisible();

    const archiveInsteadBtn = screen.getByTestId('archive-instead-btn');
    await user.click(archiveInsteadBtn);

    await waitFor(() => {
      expect(categoriesApi.archiveCategory).toHaveBeenCalledWith('cat1');
    });
  });

  it('updates date presets for spending overview', async () => {
    const user = userEvent.setup();
    vi.mocked(categoriesApi.listCategories).mockResolvedValue({
      categories: mockCategories,
    });
    vi.mocked(categoriesApi.getCategoryTotals).mockResolvedValue(mockTotals);

    renderRoutes(routes, { path: '/app/categories', auth: signedInAuth() });

    await screen.findByText('Food & Dining');

    const ytdBtn = screen.getByTestId('preset-year-to-date');
    await user.click(ytdBtn);

    await waitFor(() => {
      expect(categoriesApi.getCategoryTotals).toHaveBeenCalledWith(
        expect.objectContaining({
          startDate: expect.stringMatching(/^\d{4}-01-01$/),
        }),
      );
    });
  });
});
