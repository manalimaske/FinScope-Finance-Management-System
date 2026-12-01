export const CATEGORY_TYPES = ['expense', 'income'];

export const CATEGORY_ICONS = [
  'utensils',
  'car',
  'home',
  'zap',
  'shopping-bag',
  'heart-pulse',
  'graduation-cap',
  'film',
  'briefcase',
  'laptop',
  'building-2',
  'gift',
  'trending-up',
  'dollar-sign',
  'tag',
  'coffee',
  'plane',
  'smartphone',
  'wifi',
  'book',
  'music',
  'tv',
  'shield',
  'tool',
];

export const CATEGORY_COLORS = [
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#10B981',
  '#14B8A6',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#84CC16',
  '#6B7280',
];

export const DEFAULT_CATEGORIES = [
  // Expenses
  { name: 'Food', type: 'expense', icon: 'utensils', color: '#F97316' },
  { name: 'Transport', type: 'expense', icon: 'car', color: '#3B82F6' },
  { name: 'Rent', type: 'expense', icon: 'home', color: '#8B5CF6' },
  { name: 'Utilities', type: 'expense', icon: 'zap', color: '#F59E0B' },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#EC4899' },
  { name: 'Health', type: 'expense', icon: 'heart-pulse', color: '#EF4444' },
  { name: 'Education', type: 'expense', icon: 'graduation-cap', color: '#14B8A6' },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#6366F1' },
  { name: 'Other', type: 'expense', icon: 'tag', color: '#6B7280' },
  // Income
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#10B981' },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#06B6D4' },
  { name: 'Business', type: 'income', icon: 'building-2', color: '#3B82F6' },
  { name: 'Gift', type: 'income', icon: 'gift', color: '#EC4899' },
  { name: 'Interest', type: 'income', icon: 'trending-up', color: '#84CC16' },
  { name: 'Other', type: 'income', icon: 'dollar-sign', color: '#6B7280' },
];
