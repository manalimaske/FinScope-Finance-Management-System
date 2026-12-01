import { isCancel } from 'axios';
import { useEffect, useState } from 'react';
import { fetchHealth } from '../api/health.js';
import Button from '../components/ui/Button.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import { formatUptime } from '../lib/format.js';

function describeHealthError(error) {
  const apiError = error?.response?.data?.error;
  if (apiError?.code === 'DB_UNAVAILABLE') {
    return { title: 'Database unavailable', message: apiError.message };
  }
  if (apiError) {
    return { title: 'API error', message: apiError.message };
  }
  return {
    title: 'API unreachable',
    message: 'Could not reach the FinScope API. Check your connection and try again.',
  };
}

function StatusRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="text-right text-sm font-medium">{children}</dd>
    </div>
  );
}

function OkBadge({ children }) {
  return (
    <span className="inline-flex items-center gap-2 text-income">
      <span className="h-2 w-2 rounded-full bg-income" aria-hidden="true" />
      {children}
    </span>
  );
}

export default function StatusPage() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth({ signal: controller.signal })
      .then((data) => setState({ status: 'success', data }))
      .catch((error) => {
        if (!isCancel(error)) {
          setState({ status: 'error', error: describeHealthError(error) });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  const recheck = () => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-bold sm:text-3xl">System status</h1>
      <p className="mt-2 text-sm text-text-muted">Live health of the FinScope API and database.</p>

      <div className="mt-8">
        {state.status === 'loading' ? <LoadingState label="Checking system status…" /> : null}

        {state.status === 'error' ? (
          <ErrorState title={state.error.title} message={state.error.message} onRetry={recheck} />
        ) : null}

        {state.status === 'success' ? (
          <section
            aria-labelledby="status-summary"
            className="rounded-xl border border-border bg-surface p-5"
          >
            <h2 id="status-summary" className="text-lg font-semibold">
              All systems operational
            </h2>
            <dl className="mt-2 divide-y divide-border">
              <StatusRow label="API">
                <OkBadge>Online</OkBadge>
              </StatusRow>
              <StatusRow label="Database">
                <OkBadge>Connected</OkBadge>
              </StatusRow>
              <StatusRow label="Uptime">
                <span className="font-mono">{formatUptime(state.data.uptimeSeconds)}</span>
              </StatusRow>
              <StatusRow label="Last checked">
                <time dateTime={state.data.timestamp} className="font-mono">
                  {new Date(state.data.timestamp).toLocaleTimeString()}
                </time>
              </StatusRow>
            </dl>
            <Button variant="secondary" size="sm" className="mt-4" onClick={recheck}>
              Check again
            </Button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
