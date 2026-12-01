import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { toPaise, fromPaise } from '@finscope/shared/money';
import { FREQUENCY_OPTIONS } from './recurringTheme.js';
import Button from '../ui/Button.jsx';
import FormAlert from '../form/FormAlert.jsx';
import TextField from '../form/TextField.jsx';

export default function RecurringRuleModal({
  isOpen,
  onClose,
  onSubmit,
  ruleToEdit = null,
  accounts = [],
  categories = [],
  currency = 'INR',
}) {
  const isEditing = Boolean(ruleToEdit);

  const [type, setType] = useState(() => ruleToEdit?.type || 'expense');
  const [description, setDescription] = useState(() => ruleToEdit?.description || '');
  const [amountDisplay, setAmountDisplay] = useState(() =>
    ruleToEdit?.amount ? String(fromPaise(ruleToEdit.amount)) : '',
  );
  const [accountId, setAccountId] = useState(() => ruleToEdit?.accountId || accounts[0]?.id || '');
  const [categoryId, setCategoryId] = useState(() => {
    if (ruleToEdit?.categoryId) return ruleToEdit.categoryId;
    const initialType = ruleToEdit?.type || 'expense';
    const matching = categories.filter(
      (c) => !c.type || c.type === initialType || c.type === 'both',
    );
    return matching[0]?.id || '';
  });
  const [frequency, setFrequency] = useState(() => ruleToEdit?.frequency || 'monthly');
  const [startDate, setStartDate] = useState(() => {
    if (ruleToEdit?.startDate) {
      return ruleToEdit.startDate.split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    if (ruleToEdit?.endDate) {
      return ruleToEdit.endDate.split('T')[0];
    }
    return '';
  });
  const [notes, setNotes] = useState(() => ruleToEdit?.notes || '');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Filter categories by selected transaction type
  const availableCategories = categories.filter(
    (c) => !c.type || c.type === type || c.type === 'both',
  );

  function handleTypeChange(newType) {
    setType(newType);
    const matching = categories.filter((c) => !c.type || c.type === newType || c.type === 'both');
    setCategoryId(matching[0]?.id || '');
  }

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      setError('Please provide a description.');
      return;
    }

    const numAmount = Number(amountDisplay);
    if (!amountDisplay || Number.isNaN(numAmount) || numAmount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }

    if (!accountId) {
      setError('Please select an account.');
      return;
    }

    if (!categoryId) {
      setError('Please select a category.');
      return;
    }

    if (!startDate) {
      setError('Please select a start date.');
      return;
    }

    if (endDate && new Date(endDate).getTime() <= new Date(startDate).getTime()) {
      setError('End date must be strictly after start date.');
      return;
    }

    const payload = {
      type,
      description: trimmedDesc,
      amount: toPaise(numAmount),
      accountId,
      categoryId,
      frequency,
      startDate: new Date(startDate).toISOString(),
      endDate: endDate ? new Date(endDate).toISOString() : null,
      notes: notes.trim() || null,
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || err?.message || 'Failed to save recurring rule.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recurring-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl transition-all">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 id="recurring-modal-title" className="text-xl font-bold text-text">
            {isEditing ? 'Edit Recurring Rule' : 'New Recurring Rule'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text transition-colors"
          >
            ✕
          </button>
        </div>

        {error ? (
          <div className="mt-4">
            <FormAlert tone="error">{error}</FormAlert>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Type Toggle: Expense / Income */}
          <div>
            <span className="block text-sm font-medium text-text mb-1.5">Rule Type</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className={`py-2 px-3 text-sm font-semibold rounded-lg border transition-all ${
                  type === 'expense'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    : 'border-border bg-surface hover:bg-surface-muted text-text-muted'
                }`}
                onClick={() => handleTypeChange('expense')}
              >
                Expense
              </button>
              <button
                type="button"
                className={`py-2 px-3 text-sm font-semibold rounded-lg border transition-all ${
                  type === 'income'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-border bg-surface hover:bg-surface-muted text-text-muted'
                }`}
                onClick={() => handleTypeChange('income')}
              >
                Income
              </button>
            </div>
          </div>

          {/* Description */}
          <TextField
            id="recurring-desc"
            label="Description"
            placeholder="e.g. Netflix Subscription, Salary, Rent"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          {/* Amount */}
          <TextField
            id="recurring-amount"
            label={`Amount (${currency})`}
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amountDisplay}
            onChange={(e) => setAmountDisplay(e.target.value)}
            required
          />

          {/* Account & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="recurring-account"
                className="block text-sm font-medium text-text mb-1"
              >
                Account
              </label>
              <select
                id="recurring-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
                required
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="recurring-category"
                className="block text-sm font-medium text-text mb-1"
              >
                Category
              </label>
              <select
                id="recurring-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
                required
              >
                <option value="">Select Category</option>
                {availableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Frequency & Start Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="recurring-freq" className="block text-sm font-medium text-text mb-1">
                Frequency
              </label>
              <select
                id="recurring-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {FREQUENCY_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <TextField
              id="recurring-start-date"
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </div>

          {/* Optional End Date */}
          <TextField
            id="recurring-end-date"
            label="End Date (Optional)"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
          />

          {/* Notes */}
          <div>
            <label htmlFor="recurring-notes" className="block text-sm font-medium text-text mb-1">
              Notes (Optional)
            </label>
            <textarea
              id="recurring-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details or reference notes"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              {isEditing ? 'Save Changes' : 'Create Rule'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

RecurringRuleModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  ruleToEdit: PropTypes.object,
  accounts: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
    }),
  ),
  categories: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      type: PropTypes.string,
    }),
  ),
  currency: PropTypes.string,
};
