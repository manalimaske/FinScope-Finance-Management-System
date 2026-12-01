import { useEffect, useState } from 'react';
import { deactivateUser, listUsers, reactivateUser } from '../../api/admin.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AdminUsersPage() {
  const { user: currentAuthUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Modal states
  const [deactivateModal, setDeactivateModal] = useState({
    open: false,
    user: null,
    reason: '',
    error: null,
    submitting: false,
  });
  const [reactivateModal, setReactivateModal] = useState({
    open: false,
    user: null,
    error: null,
    submitting: false,
  });

  useEffect(() => {
    document.title = 'Users Management · FinScope Admin';
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPagination((p) => ({ ...p, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let active = true;

    listUsers({
      search: debouncedSearch,
      status: statusFilter,
      page: pagination.page,
      limit: pagination.limit,
    })
      .then((data) => {
        if (!active) return;
        setUsers(data.users || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load user directory.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch, statusFilter, pagination.page, pagination.limit, reloadKey]);

  const handleDeactivateSubmit = async (e) => {
    e.preventDefault();
    if (!deactivateModal.reason.trim()) {
      setDeactivateModal((m) => ({ ...m, error: 'A deactivation reason is required.' }));
      return;
    }

    setDeactivateModal((m) => ({ ...m, submitting: true, error: null }));
    try {
      await deactivateUser(
        deactivateModal.user._id || deactivateModal.user.id,
        deactivateModal.reason.trim(),
      );
      setDeactivateModal({ open: false, user: null, reason: '', error: null, submitting: false });
      setActionNotice(`User "${deactivateModal.user.name}" has been deactivated.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setDeactivateModal((m) => ({
        ...m,
        submitting: false,
        error: err?.response?.data?.error?.message || 'Failed to deactivate user.',
      }));
    }
  };

  const handleReactivateSubmit = async () => {
    setReactivateModal((m) => ({ ...m, submitting: true, error: null }));
    try {
      await reactivateUser(reactivateModal.user._id || reactivateModal.user.id);
      setReactivateModal({ open: false, user: null, error: null, submitting: false });
      setActionNotice(`User "${reactivateModal.user.name}" has been reactivated.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setReactivateModal((m) => ({
        ...m,
        submitting: false,
        error: err?.response?.data?.error?.message || 'Failed to reactivate user.',
      }));
    }
  };

  const currentAdminId = currentAuthUser?._id || currentAuthUser?.id;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Users Management</h1>
          <p className="text-sm text-text-muted">
            Manage user accounts, review access status, and enforce account deactivations.
          </p>
        </div>
      </div>

      {actionNotice && (
        <div className="flex items-center justify-between rounded-lg border border-income/30 bg-income/10 px-4 py-3 text-sm text-income">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-income hover:opacity-80"
            aria-label="Dismiss message"
          >
            &times;
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'active', 'deactivated'].map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => {
                setStatusFilter(statusKey);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                statusFilter === statusKey
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-muted text-text hover:bg-surface-muted/80'
              }`}
            >
              {statusKey}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="search"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-text placeholder-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            aria-label="Search users"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingState message="Loading users directory..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Users"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : users.length === 0 ? (
        <EmptyState
          title="No Users Found"
          message={
            searchTerm || statusFilter !== 'all'
              ? 'No users match your active search or filter criteria.'
              : 'There are no registered users on the platform yet.'
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    User
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Role
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Joined
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Last Login
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((item) => {
                  const itemId = item._id || item.id;
                  const isCurrentAdmin = itemId === currentAdminId;
                  const isDeactivated = item.status === 'deactivated';

                  return (
                    <tr key={itemId} className="hover:bg-surface-muted/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                            {(item.name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-heading">{item.name}</div>
                            <div className="text-xs text-text-muted">{item.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                            item.role === 'admin'
                              ? 'bg-accent/15 text-accent'
                              : 'bg-surface-muted text-text-muted'
                          }`}
                        >
                          {item.role}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            isDeactivated
                              ? 'bg-expense/10 text-expense'
                              : 'bg-income/10 text-income'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isDeactivated ? 'bg-expense' : 'bg-income'
                            }`}
                          />
                          {item.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-text-muted">
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-5 py-4 text-xs text-text-muted">
                        {item.lastLoginAt ? new Date(item.lastLoginAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isCurrentAdmin ? (
                          <span
                            className="text-xs italic text-text-muted"
                            title="You cannot deactivate your own account"
                          >
                            Current Admin
                          </span>
                        ) : isDeactivated ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setReactivateModal({
                                open: true,
                                user: item,
                                error: null,
                                submitting: false,
                              })
                            }
                          >
                            Reactivate
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="text-expense border-expense/30 hover:bg-expense/10"
                            onClick={() =>
                              setDeactivateModal({
                                open: true,
                                user: item,
                                reason: '',
                                error: null,
                                submitting: false,
                              })
                            }
                          >
                            Deactivate
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-5 py-3">
              <span className="text-xs text-text-muted">
                Showing Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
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
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Deactivate User Modal */}
      {deactivateModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="deactivate-modal-title" className="text-lg font-bold text-heading">
              Deactivate User
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Are you sure you want to deactivate{' '}
              <strong className="text-text">{deactivateModal.user?.name}</strong> (
              {deactivateModal.user?.email})? The user will immediately be logged out and prevented
              from accessing their account.
            </p>

            {deactivateModal.error && (
              <div className="mt-4">
                <FormAlert message={deactivateModal.error} />
              </div>
            )}

            <form onSubmit={handleDeactivateSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="deactivation-reason"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                >
                  Reason for Deactivation *
                </label>
                <textarea
                  id="deactivation-reason"
                  rows={3}
                  required
                  placeholder="e.g. Violation of Terms of Service, suspected abuse, or requested suspension..."
                  value={deactivateModal.reason}
                  onChange={(e) =>
                    setDeactivateModal((m) => ({ ...m, reason: e.target.value, error: null }))
                  }
                  className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text placeholder-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={deactivateModal.submitting}
                  onClick={() =>
                    setDeactivateModal({
                      open: false,
                      user: null,
                      reason: '',
                      error: null,
                      submitting: false,
                    })
                  }
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={deactivateModal.submitting}
                  className="bg-expense text-on-primary hover:bg-expense/90"
                >
                  Deactivate User
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reactivate User Modal */}
      {reactivateModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reactivate-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="reactivate-modal-title" className="text-lg font-bold text-heading">
              Reactivate Account
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Restore account access for{' '}
              <strong className="text-text">{reactivateModal.user?.name}</strong> (
              {reactivateModal.user?.email})? The user will be able to log in normally again.
            </p>

            {reactivateModal.error && (
              <div className="mt-4">
                <FormAlert message={reactivateModal.error} />
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={reactivateModal.submitting}
                onClick={() =>
                  setReactivateModal({ open: false, user: null, error: null, submitting: false })
                }
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={reactivateModal.submitting}
                onClick={handleReactivateSubmit}
                className="bg-income text-on-primary hover:bg-income/90"
              >
                Reactivate Account
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
