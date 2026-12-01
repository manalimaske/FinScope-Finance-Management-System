import { useState } from 'react';
import PropTypes from 'prop-types';
import { toPaise, fromPaise } from '@finscope/shared/money';
import Button from '../ui/Button.jsx';
import FormAlert from '../form/FormAlert.jsx';
import TextField from '../form/TextField.jsx';

export default function ContributionModal({
  isOpen,
  onClose,
  onSubmit,
  goal,
  contributionToEdit = null,
  currency = 'INR',
}) {
  const isEditing = Boolean(contributionToEdit);

  const [amountDisplay, setAmountDisplay] = useState(() =>
    contributionToEdit?.amount ? String(fromPaise(contributionToEdit.amount)) : '',
  );
  const [date, setDate] = useState(() => {
    if (contributionToEdit?.date) {
      return new Date(contributionToEdit.date).toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });
  const [notes, setNotes] = useState(() => contributionToEdit?.notes || '');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !goal) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amountDisplay);
    if (!amountDisplay || Number.isNaN(numAmount) || numAmount <= 0) {
      setError('Contribution amount must be greater than zero.');
      return;
    }

    if (!date) {
      setError('Please select a contribution date.');
      return;
    }

    const payload = {
      amount: toPaise(numAmount),
      date: new Date(date).toISOString(),
      notes: notes.trim() || null,
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || err?.message || 'Failed to record contribution.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contrib-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close modal backdrop"
        tabIndex={-1}
        className="fixed inset-0 bg-text/40 backdrop-blur-xs transition-opacity cursor-default"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 id="contrib-modal-title" className="text-lg font-bold text-text">
              {isEditing ? 'Edit Contribution' : 'Add Goal Contribution'}
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Goal: <span className="font-semibold text-text">{goal.name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {error && <FormAlert className="mt-4">{error}</FormAlert>}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <TextField
            label={`Contribution Amount (${currency})`}
            name="amount"
            type="number"
            step="any"
            min="1"
            value={amountDisplay}
            onChange={(e) => setAmountDisplay(e.target.value)}
            placeholder="e.g. 5000"
            required
          />

          <TextField
            label="Date"
            name="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />

          <div>
            <label
              htmlFor="contrib-notes-textarea"
              className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
            >
              Notes / Source (Optional)
            </label>
            <textarea
              id="contrib-notes-textarea"
              rows="2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              placeholder="e.g. Monthly salary transfer, Birthday gift"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
            />
          </div>

          <p className="text-xs text-text-muted italic bg-surface-muted/40 p-2.5 rounded-lg border border-border/50">
            ℹ️ Contributions are progress tracking records only. They do not debit accounts or count
            as expenses.
          </p>

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : isEditing ? 'Update Contribution' : 'Add Contribution'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

ContributionModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  goal: PropTypes.object,
  contributionToEdit: PropTypes.object,
  currency: PropTypes.string,
};
