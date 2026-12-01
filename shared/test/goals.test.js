import {
  GOAL_STATUS_ACTIVE,
  GOAL_STATUS_ARCHIVED,
  GOAL_STATUS_COMPLETED,
  GOAL_STATUS_PAUSED,
  GOAL_STATUSES,
  calculateGoalProgress,
  calculateGoalRemaining,
  calculateMonthsLeft,
  calculateRequiredMonthly,
} from '../src/goals.js';

describe('goals calculation module', () => {
  describe('constants', () => {
    it('defines expected goal statuses', () => {
      expect(GOAL_STATUSES).toEqual([
        GOAL_STATUS_ACTIVE,
        GOAL_STATUS_PAUSED,
        GOAL_STATUS_COMPLETED,
        GOAL_STATUS_ARCHIVED,
      ]);
    });
  });

  describe('calculateGoalProgress', () => {
    it('returns 0 when target is zero or negative', () => {
      expect(calculateGoalProgress(1000, 0)).toBe(0);
      expect(calculateGoalProgress(1000, -500)).toBe(0);
    });

    it('returns 0 when saved is 0 or negative', () => {
      expect(calculateGoalProgress(0, 50000)).toBe(0);
      expect(calculateGoalProgress(-100, 50000)).toBe(0);
    });

    it('calculates progress percentage correctly rounded to 1 decimal place', () => {
      // 25,000 / 100,000 = 25%
      expect(calculateGoalProgress(25000, 100000)).toBe(25);
      // 1 / 3 = 33.3333% -> 33.3%
      expect(calculateGoalProgress(10000, 30000)).toBe(33.3);
      // 2 / 3 = 66.6666% -> 66.7%
      expect(calculateGoalProgress(20000, 30000)).toBe(66.7);
    });

    it('handles 100% and overflow >100%', () => {
      expect(calculateGoalProgress(100000, 100000)).toBe(100);
      expect(calculateGoalProgress(150000, 100000)).toBe(150);
    });
  });

  describe('calculateGoalRemaining', () => {
    it('calculates remaining amount correctly', () => {
      expect(calculateGoalRemaining(100000, 40000)).toBe(60000);
      expect(calculateGoalRemaining(100000, 0)).toBe(100000);
    });

    it('floors at 0 when saved equals or exceeds target', () => {
      expect(calculateGoalRemaining(100000, 100000)).toBe(0);
      expect(calculateGoalRemaining(100000, 150000)).toBe(0);
    });
  });

  describe('calculateMonthsLeft', () => {
    it('calculates difference in months within same year', () => {
      const from = new Date('2026-03-15T00:00:00Z');
      const target = new Date('2026-08-01T00:00:00Z');
      expect(calculateMonthsLeft(target, from, 'UTC')).toBe(5);
    });

    it('calculates difference across year boundary', () => {
      const from = new Date('2026-11-15T00:00:00Z');
      const target = new Date('2027-02-15T00:00:00Z');
      expect(calculateMonthsLeft(target, from, 'UTC')).toBe(3);
    });

    it('enforces minimum of 1 month even if target is in the same month or past', () => {
      const from = new Date('2026-11-15T00:00:00Z');
      const sameMonth = new Date('2026-11-28T00:00:00Z');
      expect(calculateMonthsLeft(sameMonth, from, 'UTC')).toBe(1);

      const past = new Date('2026-09-01T00:00:00Z');
      expect(calculateMonthsLeft(past, from, 'UTC')).toBe(1);
    });
  });

  describe('calculateRequiredMonthly', () => {
    it('returns 0 when remaining amount is 0 or negative', () => {
      expect(calculateRequiredMonthly(0, 5)).toBe(0);
      expect(calculateRequiredMonthly(-500, 5)).toBe(0);
    });

    it('divides remaining by months left using ceil for whole paise', () => {
      // 100,000 / 4 = 25,000
      expect(calculateRequiredMonthly(100000, 4)).toBe(25000);
      // 100,000 / 3 = 33333.33 -> 33334
      expect(calculateRequiredMonthly(100000, 3)).toBe(33334);
    });

    it('handles 1 month left', () => {
      expect(calculateRequiredMonthly(50000, 1)).toBe(50000);
      expect(calculateRequiredMonthly(50000, 0)).toBe(50000);
    });
  });
});
