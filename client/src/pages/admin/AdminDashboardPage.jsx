import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  REGISTRATION_PERIODS,
  REGISTRATION_PERIOD_LABELS,
  formatUptime,
} from '@finscope/shared/admin';
import { getDashboardMetrics, getSystemHealth } from '../../api/admin.js';
import Button from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState('this_month');
  const [metrics, setMetrics] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.title = 'Admin Dashboard · FinScope';
  }, []);

  useEffect(() => {
    let active = true;

    Promise.allSettled([getDashboardMetrics(), getSystemHealth()])
      .then(([metricsResult, healthResult]) => {
        if (!active) return;

        if (metricsResult.status === 'fulfilled') {
          setMetrics(metricsResult.value);
        }
        if (healthResult.status === 'fulfilled') {
          setHealth(healthResult.value);
        }

        if (metricsResult.status === 'rejected') {
          const err = metricsResult.reason;
          setError(
            err?.response?.data?.error?.message || err?.message || 'Failed to load admin metrics.',
          );
        } else {
          setError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load admin metrics.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (loading && !metrics) {
    return <LoadingState message="Loading platform overview..." />;
  }

  if (error && !metrics) {
    return (
      <ErrorState
        title="Admin Dashboard Error"
        message={error}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  }

  const users = metrics?.users || {};
  const registrationsCount = users.registrations?.[period] ?? 0;
  const tickets = metrics?.tickets || {};
  const announcements = metrics?.announcements || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Admin Dashboard</h1>
          <p className="text-sm text-text-muted">
            Platform performance, user registrations, and system health status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReloadKey((k) => k + 1)}
            aria-label="Refresh metrics"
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
            Refresh
          </Button>
        </div>
      </div>

      {/* Main KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Users */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Users
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                />
              </svg>
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold tracking-tight text-heading">{users.total ?? 0}</div>
            <p className="mt-1 text-xs text-text-muted">Registered platform accounts</p>
          </div>
        </div>

        {/* Active Accounts */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Active Users
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-income/10 text-income">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold tracking-tight text-income">{users.active ?? 0}</div>
            <p className="mt-1 text-xs text-text-muted">In good standing and verified</p>
          </div>
        </div>

        {/* Deactivated Accounts */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Deactivated
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-expense/10 text-expense">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                />
              </svg>
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold tracking-tight text-expense">
              {users.deactivated ?? 0}
            </div>
            <p className="mt-1 text-xs text-text-muted">Self or admin suspended</p>
          </div>
        </div>

        {/* Registrations by Period */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              New Registrations
            </span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="Filter registrations by period"
              className="rounded-md border border-border bg-surface-muted px-2 py-1 text-xs font-medium text-text focus:border-primary focus:outline-none"
            >
              {REGISTRATION_PERIODS.map((key) => (
                <option key={key} value={key}>
                  {REGISTRATION_PERIOD_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold tracking-tight text-accent">
              {registrationsCount}
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Joined in {REGISTRATION_PERIOD_LABELS[period].toLowerCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Secondary Sections Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Support Tickets Overview */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <svg
                className="h-5 w-5 text-text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 010 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 010-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375z"
                />
              </svg>
              <h2 className="text-base font-semibold text-heading">Support Helpdesk</h2>
            </div>
            <Link
              to="/admin/tickets"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all &rarr;
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-surface-muted p-3">
              <span className="text-sm font-medium text-text">Open Tickets</span>
              <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-bold text-warning">
                {tickets.open ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-surface-muted p-3">
              <span className="text-sm font-medium text-text">In Progress</span>
              <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
                {tickets.in_progress ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-surface-muted p-3">
              <span className="text-sm font-medium text-text">Resolved / Closed</span>
              <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-text-muted">
                {tickets.closed ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Broadcasts & Announcements */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <svg
                className="h-5 w-5 text-text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.01 5.395m-1.01-5.395l-.75 4.5m1.76 4.5a23.91 23.91 0 01-1.01 5.395m1.01-5.395l-.75-4.5"
                />
              </svg>
              <h2 className="text-base font-semibold text-heading">Announcements</h2>
            </div>
            <Link
              to="/admin/announcements"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Manage &rarr;
            </Link>
          </div>
          <div className="mt-4 flex flex-col justify-between space-y-4">
            <div className="rounded-lg bg-surface-muted p-4">
              <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
                Active Broadcasts
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-heading">
                  {announcements.published ?? 0}
                </span>
                <span className="text-xs text-text-muted">currently visible to users</span>
              </div>
            </div>
            <p className="text-xs text-text-muted">
              Published announcements appear on the user dashboard and send high-priority banner
              notifications to active sessions.
            </p>
            <div>
              <Link to="/admin/announcements">
                <Button variant="secondary" size="sm" className="w-full">
                  Create Announcement
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* System Diagnostics Card */}
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <svg
                className="h-5 w-5 text-text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z"
                />
              </svg>
              <h2 className="text-base font-semibold text-heading">System Diagnostics</h2>
            </div>
            <Link to="/admin/system" className="text-xs font-semibold text-primary hover:underline">
              Details &rarr;
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">API Status</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-income/10 px-2.5 py-0.5 text-xs font-medium text-income">
                <span className="h-1.5 w-1.5 rounded-full bg-income animate-pulse" />
                Operational
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">MongoDB Replica Set</span>
              <span className="text-xs font-medium text-text">
                {health?.database?.status === 'connected' ? (
                  <span className="text-income font-semibold">
                    Connected ({health?.database?.latencyMs ?? 1}ms)
                  </span>
                ) : (
                  <span className="text-expense font-semibold">Unavailable</span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">Uptime</span>
              <span className="font-mono text-xs text-text">
                {formatUptime(health?.uptimeSeconds || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-muted">Recurring Scheduler</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-text">
                <span className="h-1.5 w-1.5 rounded-full bg-income" />
                {health?.crons?.hourly_recurring?.status || 'Active'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
