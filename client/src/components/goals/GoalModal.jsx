import { useState } from 'react';
import PropTypes from 'prop-types';
import { toPaise, fromPaise } from '@finscope/shared/money';
import { GOAL_COLORS } from './goalTheme.js';
import Button from '../ui/Button.jsx';
import FormAlert from '../form/FormAlert.jsx';
import TextField from '../form/TextField.jsx';

export default function GoalModal({
  isOpen,
  onClose,
  onSubmit,
  goalToEdit = null,
  currency = 'INR',
}) {
  const isEditing = Boolean(goalToEdit);

  // Form state
  const [name, setName] = useState(() => goalToEdit?.name || '');
  const [targetDisplay, setTargetDisplay] = useState(() =>
    goalToEdit?.targetAmount ? String(fromPaise(goalToEdit.targetAmount)) : '',
  );
  const [targetDate, setTargetDate] = useState(() => {
    if (goalToEdit?.targetDate) {
      return new Date(goalToEdit.targetDate).toISOString().split('T')[0];
    }
    const defaultDate = new Date();
    defaultDate.setFullYear(defaultDate.getFullYear() + 1);
    return defaultDate.toISOString().split('T')[0];
  });
  const [initialSavedDisplay, setInitialSavedDisplay] = useState(() =>
    goalToEdit?.initialSavedAmount ? String(fromPaise(goalToEdit.initialSavedAmount)) : '',
  );
  const [color, setColor] = useState(() => goalToEdit?.color || GOAL_COLORS[0]);
  const [notes, setNotes] = useState(() => goalToEdit?.notes || '');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  // Minimum date for targetDate is tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDateStr = tomorrow.toISOString().split('T')[0];

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please provide a goal name.');
      return;
    }

    const numTarget = Number(targetDisplay);
    if (!targetDisplay || Number.isNaN(numTarget) || numTarget <= 0) {
      setError('Target amount must be greater than zero.');
      return;
    }

    if (!targetDate) {
      setError('Please select a target deadline.');
      return;
    }

    const targetDateObj = new Date(targetDate);
    if (!isEditing && targetDateObj.getTime() <= Date.now()) {
      setError('Target date must be in the future.');
      return;
    }

    let initialSavedPaise = 0;
    if (initialSavedDisplay) {
      const numInitial = Number(initialSavedDisplay);
      if (Number.isNaN(numInitial) || numInitial < 0) {
        setError('Initial saved amount cannot be negative.');
        return;
      }
      initialSavedPaise = toPaise(numInitial);
    }

    const payload = {
      name: trimmedName,
      targetAmount: toPaise(numTarget),
      targetDate: new Date(targetDate).toISOString(),
      color,
      notes: notes.trim() || null,
    };

    if (!isEditing) {
      payload.initialSavedAmount = initialSavedPaise;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error?.message || err?.message || 'Failed to save goal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close modal backdrop"
        tabIndex={-1}
        className="fixed inset-0 bg-text/40 backdrop-blur-xs transition-opacity cursor-default"
        onClick={onClose}
      />

      {/* Modal Dialog Content */}
      <div className="relative w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 id="goal-modal-title" className="text-lg font-bold text-text">
            {isEditing ? 'Edit Savings Goal' : 'Create New Savings Goal'}
          </h2>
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
            label="Goal Name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emergency Fund, New Car, Vacation"
            required
            maxLength={100}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label={`Target Amount (${currency})`}
              name="targetAmount"
              type="number"
              step="any"
              min="1"
              value={targetDisplay}
              onChange={(e) => setTargetDisplay(e.target.value)}
              placeholder="e.g. 50000"
              required
            />

            <TextField
              label="Target Deadline"
              name="targetDate"
              type="date"
              min={isEditing ? undefined : minDateStr}
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              required
            />
          </div>

          {!isEditing && (
            <TextField
              label={`Initial Amount Already Saved (${currency})`}
              name="initialSavedAmount"
              type="number"
              step="any"
              min="0"
              value={initialSavedDisplay}
              onChange={(e) => setInitialSavedDisplay(e.target.value)}
              placeholder="0.00"
              hint="Any savings you already have set aside for this goal"
            />
          )}

          {/* Color Palette Selector */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
              Color Theme
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {GOAL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === c
                      ? 'scale-110 ring-2 ring-primary ring-offset-2 ring-offset-surface'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="goal-notes-textarea"
              className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
            >
              Notes (Optional)
            </label>
            <textarea
              id="goal-notes-textarea"
              rows="3"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              placeholder="Add any reminders or motivation details..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : isEditing ? 'Update Goal' : 'Create Goal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

GoalModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  goalToEdit: PropTypes.object,
  currency: PropTypes.string,
};
