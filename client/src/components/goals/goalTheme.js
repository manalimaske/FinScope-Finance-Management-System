export const GOAL_ICONS = [
  { value: 'target', label: 'Target' },
  { value: 'car', label: 'Car' },
  { value: 'home', label: 'Home' },
  { value: 'plane', label: 'Travel' },
  { value: 'piggy-bank', label: 'Savings' },
  { value: 'heart', label: 'Health' },
  { value: 'graduation-cap', label: 'Education' },
  { value: 'gift', label: 'Gift' },
  { value: 'briefcase', label: 'Business' },
  { value: 'smartphone', label: 'Gadget' },
];

export const GOAL_COLORS = [
  '#10B981', // Emerald
  '#0EA5E9', // Sky
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#14B8A6', // Teal
  '#6366F1', // Indigo
];

export function getGoalStatusBadgeClass(status) {
  switch (status) {
    case 'completed':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
    case 'paused':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    case 'archived':
      return 'bg-surface-muted text-text-muted border-border';
    case 'active':
    default:
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  }
}

export function getGoalProgressColor(progress) {
  if (progress >= 100) return 'bg-emerald-500';
  if (progress >= 75) return 'bg-teal-500';
  if (progress >= 50) return 'bg-sky-500';
  if (progress >= 25) return 'bg-indigo-500';
  return 'bg-amber-500';
}
