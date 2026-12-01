import { formatPaise } from '@finscope/shared/money';

export default function SpendingTrendChart({ data = [], currency = 'INR' }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-border bg-surface p-6 text-sm text-text-muted">
        No spending data for this period.
      </div>
    );
  }

  const maxVal = Math.max(100, ...data.map((d) => d.cumulative || 0));
  const chartHeight = 160;
  const chartWidth = 500;
  const paddingBottom = 24;
  const paddingTop = 16;
  const paddingLeft = 10;
  const paddingRight = 10;
  const usableHeight = chartHeight - paddingBottom - paddingTop;
  const usableWidth = chartWidth - paddingLeft - paddingRight;

  const points = data.map((d, i) => {
    const x =
      paddingLeft + (data.length > 1 ? (i / (data.length - 1)) * usableWidth : usableWidth / 2);
    const y = chartHeight - paddingBottom - (d.cumulative / maxVal) * usableHeight;
    return { x, y, ...d };
  });

  const pathD = points.reduce((acc, pt, i) => {
    return i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
  }, '');

  const areaD =
    points.length > 0
      ? `${pathD} L ${points[points.length - 1].x} ${chartHeight - paddingBottom} L ${points[0].x} ${
          chartHeight - paddingBottom
        } Z`
      : '';

  const totalSpent = data[data.length - 1]?.cumulative || 0;

  return (
    <div
      className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm"
      data-testid="spending-trend-chart"
    >
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <div>
          <h3 className="text-sm font-semibold text-text">Cumulative Spending Trend</h3>
          <p className="text-xs text-text-muted">Total: {formatPaise(totalSpent, currency)}</p>
        </div>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
          {data.length} days
        </span>
      </div>

      <div className="relative mt-3 w-full">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-44 select-none"
          preserveAspectRatio="none"
          role="img"
          aria-label="Cumulative daily spending trend line chart"
        >
          <defs>
            <linearGradient id="spendingGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Baseline */}
          <line
            x1={paddingLeft}
            y1={chartHeight - paddingBottom}
            x2={chartWidth - paddingRight}
            y2={chartHeight - paddingBottom}
            stroke="currentColor"
            className="text-border"
            strokeWidth="1"
          />

          {/* Area fill */}
          {areaD ? <path d={areaD} fill="url(#spendingGradient)" /> : null}

          {/* Trend line */}
          {pathD ? (
            <path
              d={pathD}
              fill="none"
              stroke="#3B82F6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Points */}
          {points.map((pt, idx) => (
            <circle
              key={pt.date || idx}
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              className="fill-primary stroke-surface stroke-2 hover:r-5 transition-all cursor-pointer"
            >
              <title>{`${pt.date}: ${formatPaise(pt.cumulative, currency)} (${formatPaise(
                pt.amount,
                currency,
              )} today)`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  );
}
