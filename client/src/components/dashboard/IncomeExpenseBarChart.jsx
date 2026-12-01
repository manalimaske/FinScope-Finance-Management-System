import { formatPaise } from '@finscope/shared/money';

export default function IncomeExpenseBarChart({ data = [], currency = 'INR' }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-border bg-surface p-6 text-sm text-text-muted">
        No historical data available.
      </div>
    );
  }

  // Find max value to scale heights
  const maxVal = Math.max(1000, ...data.map((d) => Math.max(d.income || 0, d.expenses || 0)));

  const chartHeight = 160;
  const chartWidth = 500;
  const paddingBottom = 28;
  const paddingTop = 20;
  const usableHeight = chartHeight - paddingBottom - paddingTop;
  const slotWidth = chartWidth / data.length;
  const barWidth = Math.min(22, slotWidth * 0.32);

  return (
    <div
      className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm"
      data-testid="income-expense-chart"
    >
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <h3 className="text-sm font-semibold text-text">Income vs. Expenses (Last 6 Months)</h3>
        <div className="flex items-center gap-3 text-xs text-text-muted">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            <span>Income</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            <span>Expenses</span>
          </div>
        </div>
      </div>

      <div className="relative mt-3 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-48 select-none"
          preserveAspectRatio="none"
          role="img"
          aria-label="Monthly income and expenses bar chart"
        >
          {/* Subtle grid lines */}
          <line
            x1="0"
            y1={chartHeight - paddingBottom}
            x2={chartWidth}
            y2={chartHeight - paddingBottom}
            stroke="currentColor"
            className="text-border"
            strokeWidth="1"
          />
          <line
            x1="0"
            y1={paddingTop + usableHeight / 2}
            x2={chartWidth}
            y2={paddingTop + usableHeight / 2}
            stroke="currentColor"
            className="text-border/40"
            strokeDasharray="4 4"
            strokeWidth="1"
          />

          {data.map((item, index) => {
            const centerX = index * slotWidth + slotWidth / 2;
            const incomeHeight = Math.max(2, (item.income / maxVal) * usableHeight);
            const expenseHeight = Math.max(2, (item.expenses / maxVal) * usableHeight);

            const incomeX = centerX - barWidth - 2;
            const expenseX = centerX + 2;

            const incomeY = chartHeight - paddingBottom - incomeHeight;
            const expenseY = chartHeight - paddingBottom - expenseHeight;

            return (
              <g key={item.month} className="group">
                {/* Income bar */}
                <rect
                  x={incomeX}
                  y={incomeY}
                  width={barWidth}
                  height={incomeHeight}
                  rx="3"
                  className="fill-emerald-500 transition-opacity hover:opacity-85"
                >
                  <title>{`${item.label} Income: ${formatPaise(item.income, currency)}`}</title>
                </rect>

                {/* Expense bar */}
                <rect
                  x={expenseX}
                  y={expenseY}
                  width={barWidth}
                  height={expenseHeight}
                  rx="3"
                  className="fill-rose-500 transition-opacity hover:opacity-85"
                >
                  <title>{`${item.label} Expenses: ${formatPaise(item.expenses, currency)}`}</title>
                </rect>

                {/* Month label */}
                <text
                  x={centerX}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  className="fill-current text-[11px] text-text-muted font-medium"
                >
                  {item.label ? item.label.split(' ')[0] : item.month}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
