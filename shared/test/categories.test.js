import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_TYPES,
  DEFAULT_CATEGORIES,
} from '../src/categories.js';

describe('Category shared constants', () => {
  test('defines expense and income category types', () => {
    expect(CATEGORY_TYPES).toEqual(['expense', 'income']);
  });

  test('provides valid hex colors', () => {
    expect(CATEGORY_COLORS.length).toBeGreaterThanOrEqual(10);
    for (const color of CATEGORY_COLORS) {
      expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  test('provides standard category icons', () => {
    expect(CATEGORY_ICONS.length).toBeGreaterThanOrEqual(15);
    expect(CATEGORY_ICONS).toContain('utensils');
    expect(CATEGORY_ICONS).toContain('car');
    expect(CATEGORY_ICONS).toContain('home');
    expect(CATEGORY_ICONS).toContain('briefcase');
  });

  test('provides default categories per specification', () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(15);
    const expenseDefaults = DEFAULT_CATEGORIES.filter((c) => c.type === 'expense');
    const incomeDefaults = DEFAULT_CATEGORIES.filter((c) => c.type === 'income');
    expect(expenseDefaults).toHaveLength(9);
    expect(incomeDefaults).toHaveLength(6);
    expect(expenseDefaults.map((c) => c.name)).toEqual([
      'Food',
      'Transport',
      'Rent',
      'Utilities',
      'Shopping',
      'Health',
      'Education',
      'Entertainment',
      'Other',
    ]);
    expect(incomeDefaults.map((c) => c.name)).toEqual([
      'Salary',
      'Freelance',
      'Business',
      'Gift',
      'Interest',
      'Other',
    ]);
  });
});
