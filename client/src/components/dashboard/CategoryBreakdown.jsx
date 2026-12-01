import { formatPaise } from '@finscope/shared/money';
import CategoryIcon from '../categories/CategoryIcon.jsx';

export default function CategoryBreakdown({ categories = [], currency = 'INR' }) {
  const total = categories.reduce((acc, c) => acc + (c.total || 0), 0);

  if (!categories || categories.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-border bg-surface p-6 text-sm text-text-muted">
        No category expenses recorded for this period.
      </div>
    );
  }

  return (
    <div
      className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm"
      data-testid="category-breakdown"
    >
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <h3 className="text-sm font-semibold text-text">Expenses by Category</h3>
        <span className="text-xs font-semibold text-text-muted">
          Total: {formatPaise(total, currency)}
        </span>
      </div>

      {/* Proportional distribution bar */}
      <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
        {categories.map((c) => (
          <div
            key={c.id}
            style={{ width: `${c.percentage}%`, backgroundColor: c.color || '#3B82F6' }}
            title={`${c.name}: ${c.percentage}% (${formatPaise(c.total, currency)})`}
            className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
          />
        ))}
      </div>

      {/* Category List */}
      <div className="mt-4 divide-y divide-border/40 max-h-56 overflow-y-auto">
        {categories.map((c) => (
          <div key={c.id} className="flex items-center justify-between py-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                style={{
                  backgroundColor: `${c.color || '#3B82F6'}20`,
                  color: c.color || '#3B82F6',
                }}
              >
                <CategoryIcon name={c.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="font-medium text-text">{c.name}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-semibold text-text">{formatPaise(c.total, currency)}</span>
              <span className="w-10 text-right text-[11px] text-text-muted">{c.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
