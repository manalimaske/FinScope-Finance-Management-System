import {
  NOTIFICATION_TYPES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  isUnusualSpending,
  getNotificationTypeLabel,
  getNotificationTone,
  getNotificationIcon,
} from '../src/notifications.js';

describe('shared/notifications', () => {
  describe('constants', () => {
    it('defines all 8 required notification types', () => {
      expect(NOTIFICATION_TYPES).toEqual([
        'budget_threshold',
        'budget_exceeded',
        'upcoming_income',
        'upcoming_expense',
        'goal_completed',
        'unusual_spending',
        'monthly_summary',
        'announcement',
      ]);
    });

    it('has default preferences for every notification type', () => {
      for (const type of NOTIFICATION_TYPES) {
        expect(DEFAULT_NOTIFICATION_PREFERENCES[type]).toBeDefined();
        expect(typeof DEFAULT_NOTIFICATION_PREFERENCES[type].inApp).toBe('boolean');
        expect(typeof DEFAULT_NOTIFICATION_PREFERENCES[type].email).toBe('boolean');
      }
    });
  });

  describe('isUnusualSpending', () => {
    it('returns isUnusual: false if prior count is less than 5', () => {
      const prior = [1000, 1500, 2000, 1200]; // 4 expenses
      const result = isUnusualSpending({ amount: 100000, priorExpenseAmounts: prior });
      expect(result.isUnusual).toBe(false);
      expect(result.priorCount).toBe(4);
    });

    it('returns isUnusual: false if amount is less than or equal to 2x average', () => {
      // 5 expenses of 1000 -> average is 1000, threshold is 2000
      const prior = [1000, 1000, 1000, 1000, 1000];
      const resultEqual = isUnusualSpending({ amount: 2000, priorExpenseAmounts: prior });
      expect(resultEqual.isUnusual).toBe(false);
      expect(resultEqual.average).toBe(1000);
      expect(resultEqual.threshold).toBe(2000);

      const resultLower = isUnusualSpending({ amount: 1999, priorExpenseAmounts: prior });
      expect(resultLower.isUnusual).toBe(false);
    });

    it('returns isUnusual: true if amount exceeds 2x 90-day average with at least 5 priors', () => {
      // 5 expenses of 1000 -> average is 1000, threshold is 2000
      const prior = [1000, 1000, 1000, 1000, 1000];
      const result = isUnusualSpending({ amount: 2001, priorExpenseAmounts: prior });
      expect(result.isUnusual).toBe(true);
      expect(result.average).toBe(1000);
      expect(result.threshold).toBe(2000);
      expect(result.priorCount).toBe(5);
    });

    it('handles varied prior amounts correctly', () => {
      // priors: 2000, 4000, 3000, 5000, 6000 -> sum = 20000, avg = 4000, threshold = 8000
      const prior = [2000, 4000, 3000, 5000, 6000];
      const normal = isUnusualSpending({ amount: 7500, priorExpenseAmounts: prior });
      expect(normal.isUnusual).toBe(false);
      expect(normal.average).toBe(4000);
      expect(normal.threshold).toBe(8000);

      const unusual = isUnusualSpending({ amount: 8001, priorExpenseAmounts: prior });
      expect(unusual.isUnusual).toBe(true);
    });

    it('returns isUnusual: false for invalid or non-positive amount', () => {
      const prior = [1000, 1000, 1000, 1000, 1000];
      expect(isUnusualSpending({ amount: 0, priorExpenseAmounts: prior }).isUnusual).toBe(false);
      expect(isUnusualSpending({ amount: -500, priorExpenseAmounts: prior }).isUnusual).toBe(false);
      expect(isUnusualSpending({ amount: null, priorExpenseAmounts: prior }).isUnusual).toBe(false);
    });
  });

  describe('formatting and helpers', () => {
    it('returns human-friendly label for each type', () => {
      expect(getNotificationTypeLabel('budget_threshold')).toBe('Budget Warning');
      expect(getNotificationTypeLabel('budget_exceeded')).toBe('Budget Exceeded');
      expect(getNotificationTypeLabel('unusual_spending')).toBe('Unusual Spending Alert');
      expect(getNotificationTypeLabel('goal_completed')).toBe('Goal Completed');
      expect(getNotificationTypeLabel('unknown')).toBe('Notification');
    });

    it('returns appropriate tones and icons', () => {
      expect(getNotificationTone('budget_exceeded')).toBe('danger');
      expect(getNotificationTone('budget_threshold')).toBe('warning');
      expect(getNotificationTone('goal_completed')).toBe('success');
      expect(getNotificationTone('monthly_summary')).toBe('info');

      expect(getNotificationIcon('budget_exceeded')).toBe('alert-octagon');
      expect(getNotificationIcon('goal_completed')).toBe('award');
      expect(getNotificationIcon('announcement')).toBe('bell');
    });
  });
});
