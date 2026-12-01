import { useEffect, useState } from 'react';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@finscope/shared/categories';
import {
  archiveDefaultCategory,
  createDefaultCategory,
  listDefaultCategories,
  updateDefaultCategory,
} from '../../api/admin.js';
import CategoryIcon from '../../components/categories/CategoryIcon.jsx';
import FormAlert from '../../components/form/FormAlert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('expense');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Modal State
  const [modal, setModal] = useState({
    open: false,
    mode: 'create', // 'create' or 'edit'
    id: null,
    name: '',
    type: 'expense',
    icon: 'utensils',
    color: '#3B82F6',
    submitting: false,
    error: null,
  });

  useEffect(() => {
    document.title = 'Default Categories · FinScope Admin';
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    listDefaultCategories()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories || []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            'Failed to load default categories.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const openCreateModal = () => {
    setModal({
      open: true,
      mode: 'create',
      id: null,
      name: '',
      type: activeTab,
      icon: activeTab === 'income' ? 'briefcase' : 'utensils',
      color: activeTab === 'income' ? '#10B981' : '#F97316',
      submitting: false,
      error: null,
    });
  };

  const openEditModal = (cat) => {
    setModal({
      open: true,
      mode: 'edit',
      id: cat.id,
      name: cat.name,
      type: cat.type,
      icon: cat.icon || 'tag',
      color: cat.color || '#3B82F6',
      submitting: false,
      error: null,
    });
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!modal.name.trim()) {
      setModal((m) => ({ ...m, error: 'Category name is required.' }));
      return;
    }

    setModal((m) => ({ ...m, submitting: true, error: null }));
    try {
      if (modal.mode === 'create') {
        await createDefaultCategory({
          name: modal.name.trim(),
          type: modal.type,
          icon: modal.icon,
          color: modal.color,
        });
        setActionNotice(`Default category "${modal.name}" created successfully.`);
      } else {
        await updateDefaultCategory(modal.id, {
          name: modal.name.trim(),
          icon: modal.icon,
          color: modal.color,
        });
        setActionNotice(`Default category "${modal.name}" updated successfully.`);
      }
      setModal((m) => ({ ...m, open: false, submitting: false }));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setModal((m) => ({
        ...m,
        submitting: false,
        error: err?.response?.data?.error?.message || 'Failed to save default category.',
      }));
    }
  };

  const handleToggleArchive = async (cat) => {
    try {
      const willArchive = !cat.isArchived;
      await archiveDefaultCategory(cat.id, willArchive);
      setActionNotice(`Category "${cat.name}" has been ${willArchive ? 'archived' : 'restored'}.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice(err?.response?.data?.error?.message || 'Failed to update category status.');
    }
  };

  const filteredCategories = categories.filter((c) => c.type === activeTab);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Default Categories</h1>
          <p className="text-sm text-text-muted">
            Starter categories automatically seeded to new users during account onboarding.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add Default Category
        </Button>
      </div>

      {actionNotice && (
        <div className="flex items-center justify-between rounded-lg border border-income/30 bg-income/10 px-4 py-3 text-sm text-income">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-income hover:opacity-80"
            aria-label="Dismiss message"
          >
            &times;
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-border">
        {['expense', 'income'].map((tabKey) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setActiveTab(tabKey)}
            className={`px-5 py-3 text-sm font-semibold capitalize border-b-2 transition-colors ${
              activeTab === tabKey
                ? 'border-primary text-primary'
                : 'border-transparent text-text-muted hover:text-text'
            }`}
          >
            {tabKey} Categories ({categories.filter((c) => c.type === tabKey).length})
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <LoadingState message="Loading default categories..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Categories"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : filteredCategories.length === 0 ? (
        <EmptyState
          title={`No default ${activeTab} categories`}
          message="Create the first default starter category for new users."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCategories.map((cat) => (
            <div
              key={cat.id}
              className={`flex items-center justify-between rounded-xl border p-4 shadow-sm transition-colors ${
                cat.isArchived
                  ? 'border-border/60 bg-surface-muted/50 opacity-70'
                  : 'border-border bg-surface hover:border-primary/40'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-on-primary shadow-sm"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="h-6 w-6 text-on-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-heading">{cat.name}</span>
                    {cat.isArchived && (
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-text-muted">
                        Archived
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-text-muted font-mono">{cat.icon}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditModal(cat)}
                  className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text"
                  aria-label={`Edit ${cat.name}`}
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleArchive(cat)}
                  className={`rounded-lg p-1.5 text-xs font-semibold ${
                    cat.isArchived
                      ? 'text-income hover:bg-income/10'
                      : 'text-text-muted hover:bg-surface-muted hover:text-expense'
                  }`}
                  aria-label={cat.isArchived ? `Restore ${cat.name}` : `Archive ${cat.name}`}
                  title={cat.isArchived ? 'Restore Category' : 'Archive Category'}
                >
                  {cat.isArchived ? 'Restore' : 'Archive'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="category-modal-title" className="text-lg font-bold text-heading">
              {modal.mode === 'create' ? 'Add Default Category' : 'Edit Default Category'}
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Configure starter category attributes for the platform.
            </p>

            {modal.error && (
              <div className="mt-4">
                <FormAlert message={modal.error} />
              </div>
            )}

            <form onSubmit={handleModalSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="category-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                >
                  Category Name *
                </label>
                <input
                  id="category-name"
                  type="text"
                  required
                  placeholder="e.g. Groceries, Investments..."
                  value={modal.name}
                  onChange={(e) => setModal((m) => ({ ...m, name: e.target.value, error: null }))}
                  className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {modal.mode === 'create' && (
                <div>
                  <label
                    htmlFor="category-type"
                    className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                  >
                    Type
                  </label>
                  <select
                    id="category-type"
                    value={modal.type}
                    onChange={(e) => setModal((m) => ({ ...m, type: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
              )}

              {/* Icon Selector Grid */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                  Select Icon
                </span>
                <div className="grid grid-cols-6 gap-2 max-h-36 overflow-y-auto p-1 rounded-lg border border-border bg-surface-muted">
                  {CATEGORY_ICONS.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setModal((m) => ({ ...m, icon: iconName }))}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                        modal.icon === iconName
                          ? 'bg-primary text-on-primary ring-2 ring-primary ring-offset-1 ring-offset-background'
                          : 'bg-surface text-text hover:bg-surface-muted'
                      }`}
                      aria-label={`Select icon ${iconName}`}
                    >
                      <CategoryIcon name={iconName} className="h-5 w-5" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Swatches */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                  Color Swatch
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {CATEGORY_COLORS.map((hexColor) => (
                    <button
                      key={hexColor}
                      type="button"
                      onClick={() => setModal((m) => ({ ...m, color: hexColor }))}
                      className={`h-7 w-7 rounded-full transition-transform ${
                        modal.color === hexColor
                          ? 'scale-125 ring-2 ring-primary ring-offset-2'
                          : ''
                      }`}
                      style={{ backgroundColor: hexColor }}
                      aria-label={`Select color ${hexColor}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={modal.submitting}
                  onClick={() => setModal((m) => ({ ...m, open: false }))}
                >
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" isLoading={modal.submitting}>
                  {modal.mode === 'create' ? 'Create Category' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
