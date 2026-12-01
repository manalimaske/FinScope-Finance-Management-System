import { useState } from 'react';

export default function PeriodSelector({
  period = 'this-month',
  startDate = '',
  endDate = '',
  onChange,
}) {
  const [customStart, setCustomStart] = useState(startDate);
  const [customEnd, setCustomEnd] = useState(endDate);

  function handlePeriodSelect(newPeriod) {
    if (newPeriod === 'custom') {
      const today = new Date().toISOString().slice(0, 10);
      const firstOfMonth = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), 1))
        .toISOString()
        .slice(0, 10);
      const s = customStart || firstOfMonth;
      const e = customEnd || today;
      setCustomStart(s);
      setCustomEnd(e);
      onChange({ period: 'custom', startDate: s, endDate: e });
    } else {
      onChange({ period: newPeriod });
    }
  }

  function handleApplyCustom(e) {
    e.preventDefault();
    if (customStart && customEnd) {
      onChange({ period: 'custom', startDate: customStart, endDate: customEnd });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border border-border bg-surface p-1 shadow-sm">
        <button
          type="button"
          onClick={() => handlePeriodSelect('this-month')}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            period === 'this-month'
              ? 'bg-primary text-white shadow-sm'
              : 'text-text-muted hover:text-text'
          }`}
          data-testid="period-this-month-btn"
        >
          This Month
        </button>
        <button
          type="button"
          onClick={() => handlePeriodSelect('last-month')}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            period === 'last-month'
              ? 'bg-primary text-white shadow-sm'
              : 'text-text-muted hover:text-text'
          }`}
          data-testid="period-last-month-btn"
        >
          Last Month
        </button>
        <button
          type="button"
          onClick={() => handlePeriodSelect('custom')}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            period === 'custom'
              ? 'bg-primary text-white shadow-sm'
              : 'text-text-muted hover:text-text'
          }`}
          data-testid="period-custom-btn"
        >
          Custom
        </button>
      </div>

      {period === 'custom' ? (
        <form
          onSubmit={handleApplyCustom}
          className="flex items-center gap-2"
          data-testid="custom-date-form"
        >
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text focus:border-primary focus:outline-none"
            aria-label="Start date"
            data-testid="custom-start-input"
            required
          />
          <span className="text-xs text-text-muted">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text focus:border-primary focus:outline-none"
            aria-label="End date"
            data-testid="custom-end-input"
            required
          />
          <button
            type="submit"
            className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-semibold text-text hover:bg-border transition-colors"
            data-testid="apply-custom-btn"
          >
            Apply
          </button>
        </form>
      ) : null}
    </div>
  );
}
