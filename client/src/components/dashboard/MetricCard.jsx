export default function MetricCard({
  title,
  value,
  subtitle,
  delta = null,
  deltaType = 'positiveIsGood', // 'positiveIsGood' | 'negativeIsGood' | 'neutral'
  badge = null,
  icon = null,
  testId,
}) {
  let deltaColor = 'text-text-muted';
  let deltaSign = '';

  if (delta !== null && delta !== undefined) {
    if (delta > 0) {
      deltaSign = '+';
      deltaColor =
        deltaType === 'negativeIsGood'
          ? 'text-red-600 dark:text-red-400'
          : 'text-emerald-600 dark:text-emerald-400';
    } else if (delta < 0) {
      deltaColor =
        deltaType === 'negativeIsGood'
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-red-600 dark:text-red-400';
    }
  }

  return (
    <div
      className="flex flex-col justify-between rounded-xl border border-border bg-surface p-4 shadow-sm"
      data-testid={testId}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          {title}
        </span>
        {icon ? <span className="text-base text-text-muted">{icon}</span> : null}
      </div>

      <div className="mt-2">
        <p className="text-2xl font-bold tracking-tight text-text" data-testid={`${testId}-value`}>
          {value}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-2">
          {delta !== null && delta !== undefined ? (
            <span
              className={`inline-flex items-center text-xs font-semibold ${deltaColor}`}
              data-testid={`${testId}-delta`}
            >
              {deltaSign}
              {delta}% vs last period
            </span>
          ) : null}

          {badge ? (
            <span
              className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary"
              data-testid={`${testId}-badge`}
            >
              {badge}
            </span>
          ) : null}

          {subtitle ? (
            <span className="text-xs text-text-muted" data-testid={`${testId}-subtitle`}>
              {subtitle}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
