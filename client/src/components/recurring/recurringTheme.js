export const FREQUENCY_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export function getFrequencyLabel(frequency) {
  switch (frequency) {
    case 'daily':
      return 'Daily';
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    case 'yearly':
      return 'Yearly';
    default:
      return frequency || 'Monthly';
  }
}

export function getRecurringStatusBadgeClass(status) {
  switch (status) {
    case 'active':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    case 'paused':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    case 'cancelled':
      return 'bg-surface-muted text-text-muted border-border';
    default:
      return 'bg-surface-muted text-text-muted border-border';
  }
}

export function getTypeBadgeClass(type) {
  switch (type) {
    case 'income':
      return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800';
    case 'expense':
      return 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800';
    default:
      return 'text-text-muted bg-surface-muted border-border';
  }
}

/**
 * Normalizes rule amount into an estimated monthly paise amount.
 */
export function computeMonthlyNormalizedPaise(rule) {
  const amount = Number(rule.amount) || 0;
  switch (rule.frequency) {
    case 'daily':
      return Math.round((amount * 365) / 12);
    case 'weekly':
      return Math.round((amount * 52) / 12);
    case 'monthly':
      return amount;
    case 'yearly':
      return Math.round(amount / 12);
    default:
      return amount;
  }
}
