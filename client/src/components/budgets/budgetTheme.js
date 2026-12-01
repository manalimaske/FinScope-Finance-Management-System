export function getUtilizationColor(utilization) {
  if (utilization > 100) return 'bg-rose-500 text-rose-600 dark:text-rose-400';
  if (utilization >= 90) return 'bg-orange-500 text-orange-600 dark:text-orange-400';
  if (utilization >= 75) return 'bg-amber-500 text-amber-600 dark:text-amber-400';
  return 'bg-emerald-500 text-emerald-600 dark:text-emerald-400';
}

export function getUtilizationBadgeClass(utilization) {
  if (utilization > 100) {
    return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
  }
  if (utilization >= 90) {
    return 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800';
  }
  if (utilization >= 75) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }
  return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
}
