import { useEffect, useState } from 'react';
import { formatPaise } from '@finscope/shared/money';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@finscope/shared/categories';
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  getCategoryTotals,
  listCategories,
  unarchiveCategory,
  updateCategory,
} from '../../api/categories.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import TextField from '../../components/form/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import CategoryIcon from '../../components/categories/CategoryIcon.jsx';

function getDatePresetRange(preset) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  if (preset === 'current-month') {
    const start = new Date(Date.UTC(year, month, 1));
    const end = new Date(Date.UTC(year, month + 1, 0));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }
  if (preset === 'last-month') {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }
  if (preset === 'year-to-date') {
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, month, now.getDate()));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }
  return { startDate: '', endDate: '' };
}

export default function CategoriesPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [activeTab, setActiveTab] = useState('expense'); // 'expense' | 'income'
  const [filter, setFilter] = useState('false'); // 'false' = active, 'true' = archived, 'all' = all
  const [datePreset, setDatePreset] = useState('current-month');
  const [dateRange, setDateRange] = useState(() => getDatePresetRange('current-month'));

  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    categories: [],
    totalsData: null,
    error: null,
  });
  const { status, categories, totalsData, error } = state;

  // Modal states
  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [targetCategory, setTargetCategory] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'expense',
    icon: 'tag',
    color: CATEGORY_COLORS[0],
  });
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete modal states
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch categories and totals
  useEffect(() => {
    let active = true;

    const categoriesQuery = {
      type: activeTab,
      ...(filter !== 'all' ? { archived: filter } : {}),
    };

    const totalsQuery = {
      type: activeTab,
      ...(dateRange.startDate ? { startDate: dateRange.startDate } : {}),
      ...(dateRange.endDate ? { endDate: dateRange.endDate } : {}),
    };

    Promise.all([listCategories(categoriesQuery), getCategoryTotals(totalsQuery)])
      .then(([catsData, totalsRes]) => {
        if (active) {
          setState({
            status: 'idle',
            categories: catsData.categories || [],
            totalsData: totalsRes,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active) {
          setState((prev) => ({
            ...prev,
            status: 'error',
            error: err?.response?.data?.error?.message || 'Failed to load categories.',
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, filter, dateRange, reloadKey]);

  function handlePresetChange(preset) {
    setDatePreset(preset);
    if (preset !== 'custom') {
      setDateRange(getDatePresetRange(preset));
    }
  }

  function handleOpenCreate() {
    setModalMode('create');
    setTargetCategory(null);
    setFormData({
      name: '',
      type: activeTab,
      icon: CATEGORY_ICONS[0] || 'tag',
      color: CATEGORY_COLORS[0] || '#EF4444',
    });
    setFormError(null);
  }

  function handleOpenEdit(cat) {
    setModalMode('edit');
    setTargetCategory(cat);
    setFormData({
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      color: cat.color,
    });
    setFormError(null);
  }

  function handleCloseModal() {
    setModalMode(null);
    setTargetCategory(null);
    setFormError(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError('Name is required.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      if (modalMode === 'create') {
        await createCategory({
          name: formData.name.trim(),
          type: formData.type,
          icon: formData.icon,
          color: formData.color,
        });
      } else if (modalMode === 'edit') {
        await updateCategory(targetCategory.id, {
          name: formData.name.trim(),
          icon: formData.icon,
          color: formData.color,
        });
      }
      handleCloseModal();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(err?.response?.data?.error?.message || 'Failed to save category.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleArchive(cat) {
    try {
      if (cat.isArchived) {
        await unarchiveCategory(cat.id);
      } else {
        await archiveCategory(cat.id);
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      alert(err?.response?.data?.error?.message || 'Failed to update category archive status.');
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      if (deleteTarget.transactionCount > 0) {
        // Archive instead of delete
        await archiveCategory(deleteTarget.id);
      } else {
        await deleteCategory(deleteTarget.id);
      }
      setDeleteTarget(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setDeleteError(err?.response?.data?.error?.message || 'Failed to delete category.');
    } finally {
      setIsDeleting(false);
    }
  }

  // Map totals by category id
  const totalsMap = new Map();
  if (totalsData?.totals) {
    for (const item of totalsData.totals) {
      totalsMap.set(item.id, item);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Categories</h1>
          <p className="text-sm text-text-muted">
            Organize your finances with expense and income categories, icon tags, and spending
            insights.
          </p>
        </div>
        <Button onClick={handleOpenCreate} data-testid="add-category-btn">
          + Add Category
        </Button>
      </div>

      {/* Tabs & Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Type Tabs */}
        <div className="flex rounded-lg bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => setActiveTab('expense')}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'expense'
                ? 'bg-surface text-text shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
            data-testid="tab-expenses"
          >
            Expenses
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('income')}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'income'
                ? 'bg-surface text-text shadow-sm'
                : 'text-text-muted hover:text-text'
            }`}
            data-testid="tab-income"
          >
            Income
          </button>
        </div>

        {/* Filter by status */}
        <div className="flex items-center gap-2">
          <label htmlFor="category-status-filter" className="text-xs font-medium text-text-muted">
            Status:
          </label>
          <select
            id="category-status-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            data-testid="status-filter"
          >
            <option value="false">Active Only</option>
            <option value="true">Archived Only</option>
            <option value="all">All Categories</option>
          </select>
        </div>
      </div>

      {/* Period Spending Overview Card */}
      <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
              {activeTab === 'expense' ? 'Net Spending Overview' : 'Total Income Overview'}
            </h2>
            <p className="mt-1 text-2xl font-bold text-text">
              {formatPaise(totalsData?.overallTotal || 0, currency)}
            </p>
          </div>

          {/* Date range filter */}
          <div className="flex flex-wrap items-center gap-2">
            {['current-month', 'last-month', 'year-to-date', 'all-time'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handlePresetChange(preset)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  datePreset === preset
                    ? 'bg-primary text-white'
                    : 'border border-border bg-surface text-text hover:bg-surface-muted'
                }`}
                data-testid={`preset-${preset}`}
              >
                {preset === 'current-month'
                  ? 'This Month'
                  : preset === 'last-month'
                    ? 'Last Month'
                    : preset === 'year-to-date'
                      ? 'Year to Date'
                      : 'All Time'}
              </button>
            ))}
          </div>
        </div>

        {/* Breakdown bar */}
        {totalsData?.totals && totalsData.totals.length > 0 && totalsData.overallTotal > 0 ? (
          <div className="mt-5 space-y-2">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
              {totalsData.totals
                .filter((t) => t.percentage > 0)
                .slice(0, 8)
                .map((t) => (
                  <div
                    key={t.id}
                    style={{ width: `${t.percentage}%`, backgroundColor: t.color }}
                    title={`${t.name}: ${t.percentage}% (${formatPaise(t.total, currency)})`}
                    className="h-full transition-all duration-300"
                  />
                ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
              {totalsData.totals
                .filter((t) => t.percentage > 0)
                .slice(0, 5)
                .map((t) => (
                  <div key={t.id} className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: t.color }}
                    />
                    <span>
                      {t.name} ({t.percentage}%)
                    </span>
                  </div>
                ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Categories Content */}
      {status === 'loading' ? (
        <LoadingState message="Loading categories..." />
      ) : status === 'error' ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : categories.length === 0 ? (
        <EmptyState
          title={filter === 'true' ? 'No archived categories' : `No ${activeTab} categories found`}
          description={
            filter === 'true'
              ? 'You have not archived any categories yet.'
              : `Create your first ${activeTab} category to start tracking your finances.`
          }
          action={
            filter !== 'true' ? <Button onClick={handleOpenCreate}>+ Add Category</Button> : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const periodStats = totalsMap.get(cat.id);
            return (
              <div
                key={cat.id}
                className={`relative flex flex-col justify-between rounded-xl border bg-surface p-4 transition-shadow hover:shadow-md ${
                  cat.isArchived ? 'border-dashed border-border opacity-70' : 'border-border'
                }`}
                data-testid={`category-card-${cat.id}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-xl shadow-sm"
                        style={{
                          backgroundColor: `${cat.color}20`,
                          color: cat.color,
                        }}
                      >
                        <CategoryIcon name={cat.icon} className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-semibold text-text">{cat.name}</h3>
                          {cat.isDefault ? (
                            <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                              Default
                            </span>
                          ) : null}
                        </div>
                        <span className="text-xs text-text-muted capitalize">{cat.type}</span>
                      </div>
                    </div>

                    {cat.isArchived ? (
                      <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                        Archived
                      </span>
                    ) : null}
                  </div>

                  {/* Stats in range */}
                  <div className="mt-4 rounded-lg bg-surface-muted/50 p-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-text-muted">Period Total:</span>
                      <span className="font-semibold text-text">
                        {formatPaise(periodStats?.total || 0, currency)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-text-muted">
                      <span>Usage:</span>
                      <span>{cat.transactionCount} transactions</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(cat)}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
                    data-testid={`edit-cat-${cat.id}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(cat)}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
                    data-testid={`archive-cat-${cat.id}`}
                  >
                    {cat.isArchived ? 'Unarchive' : 'Archive'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget(cat);
                      setDeleteError(null);
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                    data-testid={`delete-cat-${cat.id}`}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {modalMode ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-text">
              {modalMode === 'create' ? 'New Category' : 'Edit Category'}
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              {modalMode === 'create'
                ? 'Create a new category with a customized icon and color.'
                : 'Update category name, icon badge, or color.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {formError ? <FormAlert message={formError} /> : null}

              <TextField
                label="Category Name"
                id="category-name-input"
                name="name"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Coffee & Snacks"
                required
                maxLength={50}
                data-testid="category-name-input"
              />

              {modalMode === 'create' ? (
                <div>
                  <span className="block text-sm font-medium text-text">Category Type</span>
                  <div className="mt-1.5 flex gap-4">
                    <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
                      <input
                        type="radio"
                        name="categoryType"
                        value="expense"
                        checked={formData.type === 'expense'}
                        onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value }))}
                        className="text-primary focus:ring-primary"
                        data-testid="type-expense-radio"
                      />
                      Expense
                    </label>
                    <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
                      <input
                        type="radio"
                        name="categoryType"
                        value="income"
                        checked={formData.type === 'income'}
                        onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value }))}
                        className="text-primary focus:ring-primary"
                        data-testid="type-income-radio"
                      />
                      Income
                    </label>
                  </div>
                </div>
              ) : null}

              {/* Color Picker */}
              <div>
                <label htmlFor="color-hex-input" className="block text-sm font-medium text-text">
                  Color Badge
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CATEGORY_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, color: c }))}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        formData.color === c
                          ? 'ring-2 ring-primary ring-offset-2 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                      data-testid={`color-swatch-${c}`}
                    />
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="color"
                    id="color-swatch-picker"
                    aria-label="Color Picker"
                    value={formData.color.startsWith('#') ? formData.color : '#6B7280'}
                    onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                    className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent p-0"
                  />
                  <input
                    type="text"
                    id="color-hex-input"
                    value={formData.color}
                    onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                    className="w-28 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
                    maxLength={20}
                  />
                </div>
              </div>

              {/* Icon Picker */}
              <div>
                <span className="block text-sm font-medium text-text">Icon</span>
                <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-8 max-h-40 overflow-y-auto rounded-lg border border-border bg-surface-muted/30 p-2">
                  {CATEGORY_ICONS.map((iconKey) => {
                    const isSelected = formData.icon === iconKey;
                    return (
                      <button
                        key={iconKey}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, icon: iconKey }))}
                        className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                          isSelected
                            ? 'bg-primary text-white shadow-sm'
                            : 'text-text-muted hover:bg-surface-muted hover:text-text'
                        }`}
                        title={iconKey}
                        data-testid={`icon-choice-${iconKey}`}
                      >
                        <CategoryIcon name={iconKey} className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preview badge */}
              <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-muted/30 p-3">
                <span className="text-xs text-text-muted">Preview:</span>
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl shadow-sm"
                  style={{
                    backgroundColor: `${formData.color}20`,
                    color: formData.color,
                  }}
                >
                  <CategoryIcon name={formData.icon} className="h-5 w-5" />
                </div>
                <span className="text-sm font-medium text-text">
                  {formData.name || 'Category Name'}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <Button type="button" variant="secondary" onClick={handleCloseModal}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} data-testid="save-category-btn">
                  {isSubmitting ? 'Saving...' : modalMode === 'create' ? 'Create' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete / Archive Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 className="text-xl font-bold text-text">
              {deleteTarget.transactionCount > 0 ? 'Cannot Delete Category' : 'Delete Category'}
            </h2>

            {deleteError ? (
              <div className="mt-3">
                <FormAlert message={deleteError} />
              </div>
            ) : null}

            {deleteTarget.transactionCount > 0 ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-text-muted">
                  <strong>{deleteTarget.name}</strong> is currently used by{' '}
                  <span className="font-semibold text-text">
                    {deleteTarget.transactionCount} transaction(s)
                  </span>
                  . Categories with transaction history cannot be permanently deleted.
                </p>
                <p className="text-sm text-text-muted">
                  You can <strong>archive</strong> this category instead so it will no longer appear
                  when selecting categories for new transactions.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-text-muted">
                Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong>?
                This category has 0 transactions and this action cannot be undone.
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              {deleteTarget.transactionCount > 0 ? (
                <Button
                  type="button"
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}
                  data-testid="archive-instead-btn"
                >
                  {isDeleting ? 'Archiving...' : 'Archive Instead'}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}
                  data-testid="confirm-delete-btn"
                >
                  {isDeleting ? 'Deleting...' : 'Delete Permanently'}
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
