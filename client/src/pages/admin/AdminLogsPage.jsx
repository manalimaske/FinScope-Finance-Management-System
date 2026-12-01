import { useEffect, useState } from 'react';
import { getLogs } from '../../api/admin.js';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

const COMMON_EVENTS = [
  { value: 'all', label: 'All Events' },
  { value: 'auth_login', label: 'Login Success' },
  { value: 'auth_login_failed', label: 'Login Failed' },
  { value: 'auth_logout', label: 'Logout' },
  { value: 'auth_password_changed', label: 'Password Changed' },
  { value: 'admin_user_deactivated', label: 'User Deactivated' },
  { value: 'admin_user_reactivated', label: 'User Reactivated' },
  { value: 'admin_category_created', label: 'Category Created' },
  { value: 'admin_announcement_published', label: 'Announcement Published' },
  { value: 'admin_ticket_replied', label: 'Ticket Replied' },
];

export default function AdminLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, pages: 1 });
  const [eventFilter, setEventFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Inspector state
  const [inspectedLog, setInspectedLog] = useState(null);

  useEffect(() => {
    document.title = 'Audit Logs · FinScope Admin';
  }, []);

  useEffect(() => {
    let active = true;

    const params = {
      event: eventFilter,
      page: pagination.page,
      limit: pagination.limit,
    };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    getLogs(params)
      .then((data) => {
        if (!active) return;
        setLogs(data.logs || []);
        if (data.pagination) setPagination(data.pagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load activity logs.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [eventFilter, startDate, endDate, pagination.page, pagination.limit, reloadKey]);

  const getEventBadgeClass = (event) => {
    if (event?.includes('failed') || event?.includes('deactivated')) {
      return 'bg-expense/10 text-expense border border-expense/20';
    }
    if (event?.includes('login') || event?.includes('reactivated') || event?.includes('created')) {
      return 'bg-income/10 text-income border border-income/20';
    }
    if (event?.includes('admin')) {
      return 'bg-accent/15 text-accent border border-accent/20';
    }
    return 'bg-surface-muted text-text-muted border border-border';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">
            Activity &amp; Audit Logs
          </h1>
          <p className="text-sm text-text-muted">
            Platform security events, administrative audit trail, and authentication telemetry.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            aria-label="Filter by event type"
            className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs font-medium text-text focus:border-primary focus:outline-none"
          >
            {COMMON_EVENTS.map((ev) => (
              <option key={ev.value} value={ev.value}>
                {ev.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <span>From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className="rounded-lg border border-border bg-surface-muted px-2 py-1.5 text-xs text-text focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <span>To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className="rounded-lg border border-border bg-surface-muted px-2 py-1.5 text-xs text-text focus:border-primary focus:outline-none"
            />
          </div>
          {(startDate || endDate || eventFilter !== 'all') && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setEventFilter('all');
                setPagination((p) => ({ ...p, page: 1 }));
              }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingState message="Loading audit logs..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Logs"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No Logs Recorded"
          message="No activity logs match your selected filter criteria."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Timestamp
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Event
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Actor
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    IP Address
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="px-5 py-3.5 text-text-muted whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${getEventBadgeClass(
                          log.event,
                        )}`}
                      >
                        {log.event}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-sans">
                      {log.user ? (
                        <div>
                          <div className="font-semibold text-heading">{log.user.name}</div>
                          <div className="text-[11px] text-text-muted">{log.user.email}</div>
                        </div>
                      ) : (
                        <span className="text-text-muted italic">System / Anonymous</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-text-muted">{log.ip || '—'}</td>
                    <td className="px-5 py-3.5 text-right font-sans">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setInspectedLog(log)}
                        aria-label={`Inspect log ${log.id}`}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-5 py-3">
              <span className="text-xs text-text-muted">
                Page {pagination.page} of {pagination.pages} ({pagination.total} entries)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Inspection Modal */}
      {inspectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-log-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <span
                  className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${getEventBadgeClass(
                    inspectedLog.event,
                  )}`}
                >
                  {inspectedLog.event}
                </span>
                <h2 id="inspect-log-title" className="mt-1 text-base font-bold text-heading">
                  Audit Log Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedLog(null)}
                className="text-text-muted hover:text-text"
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-text-muted">Timestamp:</span>
                <span className="font-mono text-text">
                  {new Date(inspectedLog.createdAt).toISOString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-text-muted">Actor:</span>
                <span className="text-text">
                  {inspectedLog.user
                    ? `${inspectedLog.user.name} (${inspectedLog.user.email})`
                    : 'System / Anonymous'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-text-muted">IP Address:</span>
                <span className="font-mono text-text">{inspectedLog.ip || '—'}</span>
              </div>
              <div>
                <span className="font-semibold text-text-muted block mb-1">User Agent:</span>
                <div className="rounded-lg bg-surface-muted p-2 font-mono text-[11px] text-text break-all">
                  {inspectedLog.userAgent || '—'}
                </div>
              </div>
              <div>
                <span className="font-semibold text-text-muted block mb-1">Payload Metadata:</span>
                <pre className="max-h-48 overflow-y-auto rounded-lg bg-surface-muted p-3 font-mono text-[11px] text-text">
                  {JSON.stringify(inspectedLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setInspectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
