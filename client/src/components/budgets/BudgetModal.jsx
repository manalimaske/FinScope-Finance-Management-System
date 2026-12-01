import { useState } from 'react';
import PropTypes from 'prop-types';
import { toPaise, fromPaise } from '@finscope/shared/money';
import { createBudget, updateBudget } from '../../api/budgets.js';
import CategoryIcon from '../categories/CategoryIcon.jsx';

export default function BudgetModal({
  isOpen,
  onClose,
  onSuccess,
  initialBudget = null,
  expenseCategories = [],
  currency = 'INR',
}) {
  const [overallLimitDisplay, setOverallLimitDisplay] = useState(() =>
    initialBudget?.overallLimit ? String(fromPaise(initialBudget.overallLimit)) : '',
  );
  const [categoryLimits, setCategoryLimits] = useState(() =>
    initialBudget?.categoryLimits
      ? initialBudget.categoryLimits.map((cl) => ({
          categoryId: cl.categoryId,
          limitDisplay: String(fromPaise(cl.limit)),
          carryForward: Boolean(cl.carryForward),
        }))
      : [],
  );
  const [selectedCatToAdd, setSelectedCatToAdd] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const overallPaise = overallLimitDisplay ? toPaise(Number(overallLimitDisplay)) : 0;
  const totalAllocatedPaise = categoryLimits.reduce((sum, item) => {
    const p = item.limitDisplay ? toPaise(Number(item.limitDisplay)) : 0;
    return sum + p;
  }, 0);

  const isExceeded = totalAllocatedPaise > overallPaise;
  const remainingToAllocate = overallPaise - totalAllocatedPaise;

  const usedCategoryIds = new Set(categoryLimits.map((c) => c.categoryId));
  const availableCategories = expenseCategories.filter((c) => !usedCategoryIds.has(c.id));

  function handleAddCategory() {
    if (!selectedCatToAdd) return;
    setCategoryLimits((prev) => [
      ...prev,
      {
        categoryId: selectedCatToAdd,
        limitDisplay: '',
        carryForward: false,
      },
    ]);
    setSelectedCatToAdd('');
  }

  function handleRemoveCategory(index) {
    setCategoryLimits((prev) => prev.filter((_, i) => i !== index));
  }

  function handleCategoryLimitChange(index, value) {
    setCategoryLimits((prev) =>
      prev.map((item, i) => (i === index ? { ...item, limitDisplay: value } : item)),
    );
  }

  function handleCarryForwardToggle(index) {
    setCategoryLimits((prev) =>
      prev.map((item, i) => (i === index ? { ...item, carryForward: !item.carryForward } : item)),
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (overallPaise <= 0) {
      setError('Please enter a valid overall budget limit.');
      return;
    }

    if (isExceeded) {
      setError('Category limits sum cannot exceed the overall budget limit.');
      return;
    }

    // Validate category limits positive
    for (let i = 0; i < categoryLimits.length; i += 1) {
      const p = categoryLimits[i].limitDisplay
        ? toPaise(Number(categoryLimits[i].limitDisplay))
        : 0;
      if (p <= 0) {
        setError('Each category limit must be greater than zero.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        overallLimit: overallPaise,
        categoryLimits: categoryLimits.map((cl) => ({
          categoryId: cl.categoryId,
          limit: toPaise(Number(cl.limitDisplay)),
          carryForward: Boolean(cl.carryForward),
        })),
      };

      if (initialBudget?.id) {
        await updateBudget(initialBudget.id, payload);
      } else {
        await createBudget(payload);
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message || 'Failed to save budget.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card border border-border p-6 shadow-xl text-text">
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <h2 className="text-xl font-bold text-text">
            {initialBudget ? 'Edit Period Budget' : 'Configure Period Budget'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-muted hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close dialog"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Overall Limit */}
          <div>
            <label htmlFor="overallLimit" className="block text-sm font-semibold text-text">
              Overall Budget Limit ({currency})
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-text-muted font-medium">
                {currency === 'INR' ? '₹' : currency}
              </span>
              <input
                id="overallLimit"
                type="number"
                min="1"
                step="any"
                required
                value={overallLimitDisplay}
                onChange={(e) => setOverallLimitDisplay(e.target.value)}
                placeholder="50000"
                className="w-full rounded-xl border border-border bg-input pl-10 pr-4 py-2.5 text-text focus:outline-hidden focus:ring-2 focus:ring-primary/40 focus:border-primary text-base font-medium"
              />
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Total maximum spending limit for this budget period.
            </p>
          </div>

          {/* Allocation balance preview */}
          {overallPaise > 0 && (
            <div
              className={`rounded-xl p-3 border text-xs font-medium flex items-center justify-between ${
                isExceeded
                  ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300'
                  : 'bg-slate-50 border-border text-text-muted dark:bg-slate-800/40'
              }`}
            >
              <span>
                Allocated to categories: {fromPaise(totalAllocatedPaise)} /{' '}
                {fromPaise(overallPaise)} {currency}
              </span>
              <span className={isExceeded ? 'font-bold' : ''}>
                {isExceeded
                  ? `Exceeded by ${fromPaise(totalAllocatedPaise - overallPaise)} ${currency}`
                  : `Unallocated: ${fromPaise(remainingToAllocate)} ${currency}`}
              </span>
            </div>
          )}

          {/* Category Limits Section */}
          <div className="pt-2 border-t border-border">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-semibold text-text">Category Limits (Optional)</h4>
                <p className="text-xs text-text-muted">
                  Assign dedicated caps to specific categories
                </p>
              </div>
            </div>

            {/* List of active category limits */}
            <div className="space-y-3">
              {categoryLimits.map((cl, index) => {
                const cat = expenseCategories.find((c) => c.id === cl.categoryId);
                return (
                  <div
                    key={cl.categoryId}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-border bg-slate-50/50 dark:bg-slate-800/30"
                  >
                    <div className="flex items-center gap-2 min-w-[140px]">
                      <div
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: cat?.color || '#64748B' }}
                      >
                        <CategoryIcon name={cat?.icon || 'tag'} className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-medium text-text truncate">
                        {cat?.name || 'Category'}
                      </span>
                    </div>

                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs text-text-muted">
                        {currency === 'INR' ? '₹' : currency}
                      </span>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={cl.limitDisplay}
                        onChange={(e) => handleCategoryLimitChange(index, e.target.value)}
                        placeholder="Limit"
                        className="w-full rounded-lg border border-border bg-input pl-8 pr-3 py-1.5 text-sm text-text focus:outline-hidden focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-text-muted">
                      <input
                        type="checkbox"
                        checked={cl.carryForward}
                        onChange={() => handleCarryForwardToggle(index)}
                        className="rounded-sm border-border text-primary focus:ring-primary h-4 w-4"
                      />
                      Rollover
                    </label>

                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(index)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors self-end sm:self-auto"
                      title="Remove category limit"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Add new category picker */}
            {availableCategories.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <select
                  value={selectedCatToAdd}
                  onChange={(e) => setSelectedCatToAdd(e.target.value)}
                  className="flex-1 rounded-xl border border-border bg-input px-3 py-2 text-sm text-text focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  <option value="">Select category to budget...</option>
                  {availableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedCatToAdd}
                  onClick={handleAddCategory}
                  className="rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-medium text-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                >
                  + Add
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || isExceeded || overallPaise <= 0}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors shadow-sm"
            >
              {submitting ? 'Saving...' : initialBudget ? 'Update Budget' : 'Create Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

BudgetModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  initialBudget: PropTypes.object,
  expenseCategories: PropTypes.arrayOf(PropTypes.object),
  currency: PropTypes.string,
};
