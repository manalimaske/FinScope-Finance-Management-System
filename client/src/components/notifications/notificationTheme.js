import { getNotificationTone, getNotificationTypeLabel } from '@finscope/shared/notifications';

export { getNotificationTone, getNotificationTypeLabel };

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function getNotificationToneClasses(tone) {
  switch (tone) {
    case 'danger':
      return {
        dot: 'bg-rose-500',
        badge:
          'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        border: 'border-l-rose-500',
      };
    case 'warning':
      return {
        dot: 'bg-amber-500',
        badge:
          'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        border: 'border-l-amber-500',
      };
    case 'success':
      return {
        dot: 'bg-emerald-500',
        badge:
          'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        border: 'border-l-emerald-500',
      };
    case 'info':
    default:
      return {
        dot: 'bg-sky-500',
        badge:
          'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
        border: 'border-l-sky-500',
      };
  }
}

export function getActionLink(notification) {
  if (!notification) return null;
  const { type, data } = notification;

  if (data?.goalId || type === 'goal_completed') {
    return data?.goalId ? `/app/goals/${data.goalId}` : '/app/goals';
  }
  if (type === 'budget_threshold' || type === 'budget_exceeded') {
    return '/app/budgets';
  }
  if (type === 'upcoming_income' || type === 'upcoming_expense') {
    return '/app/recurring';
  }
  if (type === 'unusual_spending') {
    return '/app/transactions';
  }
  if (type === 'monthly_summary') {
    return '/app/dashboard';
  }
  return null;
}
