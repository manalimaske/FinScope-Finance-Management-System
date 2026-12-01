export const NOTIFICATION_TYPES = [
  'budget_threshold',
  'budget_exceeded',
  'upcoming_income',
  'upcoming_expense',
  'goal_completed',
  'unusual_spending',
  'monthly_summary',
  'announcement',
];

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  budget_threshold: { inApp: true, email: false },
  budget_exceeded: { inApp: true, email: true },
  upcoming_income: { inApp: true, email: false },
  upcoming_expense: { inApp: true, email: true },
  goal_completed: { inApp: true, email: true },
  unusual_spending: { inApp: true, email: true },
  monthly_summary: { inApp: true, email: true },
  announcement: { inApp: true, email: false },
};

/**
 * Checks whether an expense amount is unusually high for a category.
 * SPEC Invariant: expense > 2x the user's 90-day average in that category,
 * with at least 5 prior expenses there.
 */
export function isUnusualSpending({
  amount,
  priorExpenseAmounts = [],
  minCount = 5,
  multiplier = 2,
}) {
  if (typeof amount !== 'number' || amount <= 0) {
    return { isUnusual: false, average: 0, threshold: 0, priorCount: 0 };
  }

  const validPriors = priorExpenseAmounts.filter((a) => typeof a === 'number' && a > 0);
  if (validPriors.length < minCount) {
    return {
      isUnusual: false,
      average: 0,
      threshold: 0,
      priorCount: validPriors.length,
    };
  }

  const total = validPriors.reduce((acc, curr) => acc + curr, 0);
  const average = Math.round(total / validPriors.length);
  const threshold = average * multiplier;

  return {
    isUnusual: amount > threshold,
    average,
    threshold,
    priorCount: validPriors.length,
  };
}

export function getNotificationTypeLabel(type) {
  switch (type) {
    case 'budget_threshold':
      return 'Budget Warning';
    case 'budget_exceeded':
      return 'Budget Exceeded';
    case 'upcoming_income':
      return 'Upcoming Income';
    case 'upcoming_expense':
      return 'Upcoming Expense';
    case 'goal_completed':
      return 'Goal Completed';
    case 'unusual_spending':
      return 'Unusual Spending Alert';
    case 'monthly_summary':
      return 'Monthly Summary';
    case 'announcement':
      return 'Announcement';
    default:
      return 'Notification';
  }
}

export function getNotificationTone(type) {
  switch (type) {
    case 'budget_exceeded':
      return 'danger';
    case 'budget_threshold':
    case 'unusual_spending':
      return 'warning';
    case 'goal_completed':
    case 'upcoming_income':
      return 'success';
    case 'monthly_summary':
    case 'announcement':
    case 'upcoming_expense':
    default:
      return 'info';
  }
}

export function getNotificationIcon(type) {
  switch (type) {
    case 'budget_exceeded':
      return 'alert-octagon';
    case 'budget_threshold':
      return 'alert-triangle';
    case 'unusual_spending':
      return 'trending-up';
    case 'goal_completed':
      return 'award';
    case 'upcoming_income':
      return 'arrow-down-left';
    case 'upcoming_expense':
      return 'calendar';
    case 'monthly_summary':
      return 'file-text';
    case 'announcement':
    default:
      return 'bell';
  }
}
