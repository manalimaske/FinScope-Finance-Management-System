import { useState } from 'react';
import PropTypes from 'prop-types';
import { REPORT_PRESETS, REPORT_PRESET_LABELS } from '@finscope/shared/reports';
import Button from '../ui/Button.jsx';

export default function ReportPresetSelector({
  preset,
  startDate,
  endDate,
  onPresetChange,
  onCustomRangeApply,
}) {
  const [customStart, setCustomStart] = useState(startDate || '');
  const [customEnd, setCustomEnd] = useState(endDate || '');
  const [customError, setCustomError] = useState(null);

  function handleCustomSubmit(e) {
    e.preventDefault();
    if (!customStart || !customEnd) {
      setCustomError('Both start date and end date are required');
      return;
    }
    if (customStart > customEnd) {
      setCustomError('Start date must be before or equal to end date');
      return;
    }
    setCustomError(null);
    onCustomRangeApply(customStart, customEnd);
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="report-preset-select" className="text-sm font-semibold text-text">
          Period:
        </label>
        <select
          id="report-preset-select"
          value={preset}
          onChange={(e) => onPresetChange(e.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          {REPORT_PRESETS.map((p) => (
            <option key={p} value={p}>
              {REPORT_PRESET_LABELS[p] || p}
            </option>
          ))}
        </select>

        {startDate && endDate ? (
          <span className="inline-flex items-center rounded-md bg-surface-muted px-2.5 py-1 text-xs font-semibold text-text-muted">
            {startDate} to {endDate}
          </span>
        ) : null}
      </div>

      {preset === 'custom' ? (
        <form onSubmit={handleCustomSubmit} className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text shadow-sm focus:border-primary focus:outline-none"
            required
          />
          <span className="text-xs text-text-muted">to</span>
          <input
            type="date"
            aria-label="End date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text shadow-sm focus:border-primary focus:outline-none"
            required
          />
          <Button type="submit" size="sm">
            Apply
          </Button>
          {customError ? <span className="text-xs text-danger">{customError}</span> : null}
        </form>
      ) : null}
    </div>
  );
}

ReportPresetSelector.propTypes = {
  preset: PropTypes.string.isRequired,
  startDate: PropTypes.string,
  endDate: PropTypes.string,
  onPresetChange: PropTypes.func.isRequired,
  onCustomRangeApply: PropTypes.func.isRequired,
};
