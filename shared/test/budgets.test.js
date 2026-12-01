import {
  BUDGET_ALERT_THRESHOLDS,
  THRESHOLD_50,
  THRESHOLD_75,
  THRESHOLD_90,
  THRESHOLD_100,
  THRESHOLD_EXCEEDED,
  thresholdLabel,
  calculateSpent,
  calculateRemaining,
  calculateUtilization,
  getCrossedThresholds,
  calculateCarryForward,
  validateCategoryLimitsSum,
} from '../src/budgets.js';

describe('shared/budgets', () => {
  describe('thresholds and labels', () => {
    test('contains expected thresholds in order', () => {
      expect(BUDGET_ALERT_THRESHOLDS).toEqual([50, 75, 90, 100, 101]);
    });

    test('formats threshold labels correctly', () => {
      expect(thresholdLabel(50)).toBe('50%');
      expect(thresholdLabel(75)).toBe('75%');
      expect(thresholdLabel(90)).toBe('90%');
      expect(thresholdLabel(100)).toBe('100%');
      expect(thresholdLabel(THRESHOLD_EXCEEDED)).toBe('Exceeded');
    });
  });

  describe('calculateSpent', () => {
    test('returns net expenses minus refunds in integer paise', () => {
      expect(calculateSpent(50000, 10000)).toBe(40000);
      expect(calculateSpent(10000, 0)).toBe(10000);
    });

    test('floors at 0 when refunds exceed expenses', () => {
      expect(calculateSpent(5000, 15000)).toBe(0);
    });

    test('handles missing or non-number inputs gracefully', () => {
      expect(calculateSpent(undefined, undefined)).toBe(0);
      expect(calculateSpent(null, null)).toBe(0);
      expect(calculateSpent(20000)).toBe(20000);
    });
  });

  describe('calculateRemaining', () => {
    test('computes positive remaining when under budget', () => {
      expect(calculateRemaining(100000, 40000)).toBe(60000);
    });

    test('computes zero when exact budget spent', () => {
      expect(calculateRemaining(50000, 50000)).toBe(0);
    });

    test('computes negative remaining when over budget', () => {
      expect(calculateRemaining(50000, 75000)).toBe(-25000);
    });
  });

  describe('calculateUtilization', () => {
    test('calculates correct percentages rounded to 1 decimal place', () => {
      expect(calculateUtilization(50000, 100000)).toBe(50);
      expect(calculateUtilization(75432, 100000)).toBe(75.4);
      expect(calculateUtilization(120000, 100000)).toBe(120);
    });

    test('handles 0 or negative limits safely', () => {
      expect(calculateUtilization(50000, 0)).toBe(0);
      expect(calculateUtilization(50000, -100)).toBe(0);
    });

    test('returns 0 when 0 spent', () => {
      expect(calculateUtilization(0, 100000)).toBe(0);
    });
  });

  describe('getCrossedThresholds', () => {
    test('returns empty array when below 50%', () => {
      expect(getCrossedThresholds(0)).toEqual([]);
      expect(getCrossedThresholds(49.9)).toEqual([]);
    });

    test('returns [50] when between 50% and 74.9%', () => {
      expect(getCrossedThresholds(50)).toEqual([THRESHOLD_50]);
      expect(getCrossedThresholds(65)).toEqual([THRESHOLD_50]);
    });

    test('returns cumulative thresholds as utilization increases', () => {
      expect(getCrossedThresholds(75)).toEqual([THRESHOLD_50, THRESHOLD_75]);
      expect(getCrossedThresholds(90)).toEqual([THRESHOLD_50, THRESHOLD_75, THRESHOLD_90]);
      expect(getCrossedThresholds(100)).toEqual([
        THRESHOLD_50,
        THRESHOLD_75,
        THRESHOLD_90,
        THRESHOLD_100,
      ]);
      expect(getCrossedThresholds(100.1)).toEqual([
        THRESHOLD_50,
        THRESHOLD_75,
        THRESHOLD_90,
        THRESHOLD_100,
        THRESHOLD_EXCEEDED,
      ]);
    });
  });

  describe('calculateCarryForward', () => {
    test('returns unspent amount from positive limit and spent', () => {
      expect(calculateCarryForward(100000, 60000)).toBe(40000);
    });

    test('returns 0 when budget was exact or overspent', () => {
      expect(calculateCarryForward(50000, 50000)).toBe(0);
      expect(calculateCarryForward(50000, 70000)).toBe(0);
    });

    test('returns 0 for invalid or missing previous limit', () => {
      expect(calculateCarryForward(0, 0)).toBe(0);
      expect(calculateCarryForward(-1000, 500)).toBe(0);
    });
  });

  describe('validateCategoryLimitsSum', () => {
    test('returns true when sum of category limits is less than or equal to overall limit', () => {
      const categoryLimits = [{ limit: 20000 }, { limit: 30000 }];
      expect(validateCategoryLimitsSum(categoryLimits, 50000)).toBe(true);
      expect(validateCategoryLimitsSum(categoryLimits, 60000)).toBe(true);
    });

    test('returns false when sum of category limits exceeds overall limit', () => {
      const categoryLimits = [{ limit: 30000 }, { limit: 25000 }];
      expect(validateCategoryLimitsSum(categoryLimits, 50000)).toBe(false);
    });

    test('handles empty or missing category limits array', () => {
      expect(validateCategoryLimitsSum([], 50000)).toBe(true);
      expect(validateCategoryLimitsSum(null, 50000)).toBe(true);
    });
  });
});
