import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  NOTIFICATION_TYPES,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '@finscope/shared/notifications';
import Button from '../ui/Button.jsx';
import FormAlert from '../form/FormAlert.jsx';
import { getNotificationTypeLabel } from './notificationTheme.js';

const TYPE_DESCRIPTIONS = {
  budget_threshold: 'Warning when spending approaches your budget limit (e.g. 80%).',
  budget_exceeded: 'Urgent notice when a budget or category limit is exceeded (100%+).',
  upcoming_income: 'Reminder 1 day before recurring salary or scheduled income.',
  upcoming_expense: 'Reminder 1 day before upcoming subscriptions, bills, or rent.',
  goal_completed: 'Celebration when a savings goal reaches its target amount.',
  unusual_spending: 'Alert when a transaction is >2x your 90-day category average.',
  monthly_summary: 'Comprehensive monthly financial recap on the 1st of each month.',
  announcement: 'System updates, maintenance notices, and platform news.',
};

export default function NotificationPreferencesModal({
  isOpen,
  onClose,
  initialPreferences = {},
  onSave,
}) {
  const [preferences, setPreferences] = useState(() => ({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...initialPreferences,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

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

  function toggleChannel(type, channel) {
    setPreferences((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [channel]: !prev[type]?.[channel],
      },
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSave(preferences);
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          'Failed to update notification preferences.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-prefs-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border p-5">
          <div>
            <h2 id="notif-prefs-title" className="text-xl font-bold text-text">
              Notification Preferences
            </h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Choose how you want to receive alerts and reminders for each event.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences modal"
            className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content Table */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error ? <FormAlert tone="error">{error}</FormAlert> : null}

          <div className="border border-border rounded-xl overflow-hidden divide-y divide-border">
            <div className="grid grid-cols-12 bg-surface-muted/60 p-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              <span className="col-span-8">Notification Type</span>
              <span className="col-span-2 text-center">In-App</span>
              <span className="col-span-2 text-center">Email</span>
            </div>

            {NOTIFICATION_TYPES.map((type) => {
              const label = getNotificationTypeLabel(type);
              const desc = TYPE_DESCRIPTIONS[type] || '';
              const pref = preferences[type] || { inApp: true, email: false };

              return (
                <div
                  key={type}
                  className="grid grid-cols-12 items-center p-3 gap-2 hover:bg-surface-muted/30 transition-colors"
                >
                  <div className="col-span-8 min-w-0 pr-2">
                    <p className="text-sm font-medium text-text">{label}</p>
                    <p className="text-xs text-text-muted line-clamp-1">{desc}</p>
                  </div>

                  <div className="col-span-2 flex justify-center">
                    <input
                      type="checkbox"
                      id={`pref-${type}-inapp`}
                      checked={pref.inApp ?? true}
                      onChange={() => toggleChannel(type, 'inApp')}
                      aria-label={`${label} In-App`}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer"
                    />
                  </div>

                  <div className="col-span-2 flex justify-center">
                    <input
                      type="checkbox"
                      id={`pref-${type}-email`}
                      checked={pref.email ?? false}
                      onChange={() => toggleChannel(type, 'email')}
                      aria-label={`${label} Email`}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              Save Preferences
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

NotificationPreferencesModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  initialPreferences: PropTypes.object,
  onSave: PropTypes.func.isRequired,
};
