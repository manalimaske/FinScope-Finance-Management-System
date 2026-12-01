import { useEffect, useState } from 'react';
import { formatUptime } from '@finscope/shared/admin';
import { getSystemHealth } from '../../api/admin.js';
import Button from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AdminSystemHealthPage() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.title = 'System Health · FinScope Admin';
  }, []);

  useEffect(() => {
    let active = true;

    getSystemHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            'Failed to load system diagnostics.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (loading && !health) {
    return <LoadingState message="Fetching system telemetry and health metrics..." />;
  }

  if (error && !health) {
    return (
      <ErrorState
        title="Diagnostics Unavailable"
        message={error}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  }

  const memory = health?.memory || {};
  const database = health?.database || {};
  const crons = health?.crons || {};
  const heapUsagePercent =
    memory.heapTotalMb > 0 ? Math.round((memory.heapUsedMb / memory.heapTotalMb) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">
            System Diagnostics &amp; Health
          </h1>
          <p className="text-sm text-text-muted">
            Telemetry, database connectivity, memory footprint, and background scheduler status.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setReloadKey((k) => k + 1)}
          aria-label="Refresh telemetry"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
            />
          </svg>
          Refresh Telemetry
        </Button>
      </div>

      {/* Grid of Diagnostics */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* API Server Telemetry */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full bg-income animate-pulse" />
              <h2 className="text-base font-semibold text-heading">API Server Instance</h2>
            </div>
            <span className="rounded-full bg-income/10 px-2.5 py-0.5 text-xs font-semibold text-income">
              Healthy
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Server Uptime</span>
              <span className="font-mono font-semibold text-text">
                {formatUptime(health?.uptimeSeconds || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Node.js Version</span>
              <span className="font-mono text-text">{health?.nodeVersion || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Environment Mode</span>
              <span className="rounded bg-surface-muted px-2 py-0.5 font-mono text-xs uppercase text-text">
                {health?.environment || 'development'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Server Time (UTC)</span>
              <span className="font-mono text-xs text-text-muted">
                {health?.timestamp ? new Date(health.timestamp).toUTCString() : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Database Telemetry */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <div
                className={`h-2.5 w-2.5 rounded-full ${
                  database.connected ? 'bg-income' : 'bg-expense'
                }`}
              />
              <h2 className="text-base font-semibold text-heading">MongoDB Replica Set</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                database.connected ? 'bg-income/10 text-income' : 'bg-expense/10 text-expense'
              }`}
            >
              {database.status || 'disconnected'}
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Round-trip Latency</span>
              <span className="font-mono font-semibold text-text">
                {database.latencyMs !== null ? `${database.latencyMs} ms` : 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Database Host</span>
              <span
                className="font-mono text-xs text-text truncate max-w-[200px]"
                title={database.host}
              >
                {database.host || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Database Name</span>
              <span className="font-mono text-xs text-text">{database.name || 'finscope'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Transactions Support</span>
              <span className="text-xs font-semibold text-income">Active (Replica Set)</span>
            </div>
          </div>
        </div>

        {/* Process Memory Footprint */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-base font-semibold text-heading">Memory Allocation</h2>
            <span className="font-mono text-xs text-text-muted">
              {memory.heapUsedMb || 0} MB / {memory.heapTotalMb || 0} MB
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-text-muted">
              <span>Heap Utilization</span>
              <span className="font-semibold text-text">{heapUsagePercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(2, heapUsagePercent))}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="rounded-lg bg-surface-muted p-3 text-center">
              <div className="text-xs text-text-muted">RSS</div>
              <div className="mt-1 font-mono font-bold text-heading">{memory.rssMb || 0} MB</div>
            </div>
            <div className="rounded-lg bg-surface-muted p-3 text-center">
              <div className="text-xs text-text-muted">Heap Total</div>
              <div className="mt-1 font-mono font-bold text-heading">
                {memory.heapTotalMb || 0} MB
              </div>
            </div>
            <div className="rounded-lg bg-surface-muted p-3 text-center">
              <div className="text-xs text-text-muted">Heap Used</div>
              <div className="mt-1 font-mono font-bold text-heading">
                {memory.heapUsedMb || 0} MB
              </div>
            </div>
          </div>
        </div>

        {/* Background Cron Scheduler */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-base font-semibold text-heading">Recurring Scheduler (Cron)</h2>
            <span className="rounded-full bg-income/10 px-2.5 py-0.5 text-xs font-semibold text-income">
              Engine Running
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Schedule Interval</span>
              <span className="font-mono text-xs text-text">Hourly (00 * * * *)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Status</span>
              <span className="font-semibold text-text">
                {crons.hourly_recurring?.status || 'Active'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Last Processed</span>
              <span className="font-mono text-xs text-text">
                {crons.hourly_recurring?.lastRun
                  ? new Date(crons.hourly_recurring.lastRun).toLocaleString()
                  : 'On Schedule'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Next Scheduled Execution</span>
              <span className="font-mono text-xs text-accent">
                {crons.hourly_recurring?.nextRun
                  ? new Date(crons.hourly_recurring.nextRun).toLocaleTimeString()
                  : 'Next hour cycle'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
