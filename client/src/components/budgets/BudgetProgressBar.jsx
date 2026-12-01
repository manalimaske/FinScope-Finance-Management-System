import PropTypes from 'prop-types';
import { getUtilizationColor } from './budgetTheme.js';

export default function BudgetProgressBar({
  utilization = 0,
  showMarkers = true,
  height = 'h-3',
  className = '',
}) {
  const clampedWidth = Math.min(Math.max(utilization, 0), 100);
  const colorClass = getUtilizationColor(utilization).split(' ')[0];

  return (
    <div className={`w-full ${className}`}>
      <div
        className={`relative w-full ${height} overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700`}
        role="progressbar"
        aria-valuenow={Math.round(utilization)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Budget utilization"
      >
        <div
          className={`${height} rounded-full transition-all duration-500 ease-out ${colorClass}`}
          style={{ width: `${clampedWidth}%` }}
        />

        {showMarkers && (
          <>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/70 dark:bg-slate-900/70"
              style={{ left: '50%' }}
              title="50% threshold"
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/70 dark:bg-slate-900/70"
              style={{ left: '75%' }}
              title="75% threshold"
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/70 dark:bg-slate-900/70"
              style={{ left: '90%' }}
              title="90% threshold"
            />
          </>
        )}
      </div>
    </div>
  );
}

BudgetProgressBar.propTypes = {
  utilization: PropTypes.number,
  showMarkers: PropTypes.bool,
  height: PropTypes.string,
  className: PropTypes.string,
};
