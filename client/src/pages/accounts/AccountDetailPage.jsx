import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatPaise, fromPaise, toPaise } from '@finscope/shared/money';
import { ACCOUNT_TYPES } from '@finscope/shared/preferences';
import {
  archiveAccount,
  deleteAccount,
  getAccount,
  unarchiveAccount,
  updateAccount,
} from '../../api/accounts.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import SelectField from '../../components/form/SelectField.jsx';
import TextField from '../../components/form/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AccountDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    account: null,
    transactions: [],
    pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    error: null,
  });
  const { status, account, transactions, pagination, error } = state;
  const [page, setPage] = useState(1);

  // Edit Modal
  const [isEditing, setIsEditing] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: '',
    type: 'Bank',
    openingBalance: '0',
  });
  const [editError, setEditError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete Modal
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    let active = true;
    getAccount(id, { page, limit: 20 })
      .then((data) => {
        if (active) {
          setState({
            status: 'idle',
            account: data.account,
            transactions: data.transactions,
            pagination: data.pagination,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active) {
          setState((prev) => ({
            ...prev,
            status: 'error',
            error: err?.response?.data?.error?.message || 'Failed to load account details.',
          }));
        }
      });
    return () => {
      active = false;
    };
  }, [id, page, reloadKey]);

  const reloadAccountData = () => {
    setState((prev) => ({ ...prev, status: 'loading' }));
    setReloadKey((k) => k + 1);
  };

  function openEditModal() {
    if (!account) return;
    setEditFormData({
      name: account.name,
      type: account.type,
      openingBalance: fromPaise(account.openingBalance),
    });
    setEditError(null);
    setIsEditing(true);
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    setEditError(null);

    const trimmedName = editFormData.name.trim();
    if (!trimmedName) {
      setEditError('Account name is required.');
      return;
    }

    let paiseAmount;
    try {
      paiseAmount = toPaise(editFormData.openingBalance, {
        allowNegative: editFormData.type === 'Credit Card',
      });
    } catch (err) {
      setEditError(err.message);
      return;
    }

    if (editFormData.type !== 'Credit Card' && paiseAmount < 0) {
      setEditError('Opening balance cannot be negative for this account type.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: trimmedName,
        type: editFormData.type,
      };
      if (account.transactionCount === 0) {
        payload.openingBalance = paiseAmount;
      }

      await updateAccount(account._id, payload);
      setIsEditing(false);
      reloadAccountData();
    } catch (err) {
      setEditError(err?.response?.data?.error?.message || 'Failed to update account.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleArchive() {
    if (!account) return;
    try {
      if (account.isArchived) {
        await unarchiveAccount(account._id);
      } else {
        await archiveAccount(account._id);
      }
      reloadAccountData();
    } catch (err) {
      alert(err?.response?.data?.error?.message || 'Failed to update archive status.');
    }
  }

  async function handleDeleteConfirm() {
    if (!account) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(account._id);
      navigate('/app/accounts');
    } catch (err) {
      setDeleteError(err?.response?.data?.error?.message || 'Failed to delete account.');
    } finally {
      setIsDeleting(false);
    }
  }

  if (status === 'loading') {
    return <LoadingState message="Loading account details..." />;
  }

  if (status === 'error' || !account) {
    return <ErrorState message={error || 'Account not found.'} retry={reloadAccountData} />;
  }

  return (
    <div className="space-y-6">
      {/* Navigation & Breadcrumbs */}
      <div>
        <Link
          to="/app/accounts"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted transition-colors hover:text-text"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Back to Financial Accounts
        </Link>
      </div>

      {/* Account Hero Card */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-text">{account.name}</h1>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {account.type}
              </span>
              {account.isArchived ? (
                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-text-muted">
                  Archived
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Created on {new Date(account.createdAt).toLocaleDateString()}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={openEditModal}>
              Edit Account
            </Button>
            <Button variant="secondary" size="sm" onClick={handleToggleArchive}>
              {account.isArchived ? 'Unarchive' : 'Archive'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="text-expense hover:bg-expense/10"
              onClick={() => {
                setShowDeleteConfirm(true);
                setDeleteError(null);
              }}
            >
              Delete
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Current Derived Balance
            </p>
            <p
              className={`mt-1 text-3xl font-extrabold ${
                account.currentBalance < 0 ? 'text-expense' : 'text-income'
              }`}
            >
              {formatPaise(account.currentBalance, { currency })}
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Derived from opening balance and {account.transactionCount} transaction(s)
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Opening Balance
            </p>
            <p className="mt-1 text-xl font-bold text-text">
              {formatPaise(account.openingBalance, { currency })}
            </p>
            <p className="mt-1 text-xs text-text-muted">Initial recorded balance</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Status</p>
            <p className="mt-1 text-base font-semibold text-text">
              {account.isArchived ? 'Archived (Read Only)' : 'Active'}
            </p>
            <p className="mt-1 text-xs text-text-muted">
              {account.isArchived
                ? 'Cannot receive new transactions while archived.'
                : 'Available for transactions and budgeting.'}
            </p>
          </div>
        </div>
      </div>

      {/* Transaction History Section */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-text">Transaction History</h2>
          <span className="text-xs text-text-muted">{pagination.total} total transaction(s)</span>
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            title="No transactions yet"
            description="Transactions recorded under this account will appear here once entered in Module 5."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-text-muted">
                <tr>
                  <th className="pb-3 font-semibold">Date</th>
                  <th className="pb-3 font-semibold">Description</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {transactions.map((tx) => (
                  <tr key={tx._id} className="hover:bg-surface-muted/50">
                    <td className="py-3 text-text-muted">
                      {new Date(tx.date).toLocaleDateString()}
                    </td>
                    <td className="py-3 font-medium text-text">{tx.description || '—'}</td>
                    <td className="py-3">
                      <span className="rounded bg-surface-muted px-2 py-0.5 text-xs font-medium text-text">
                        {tx.type}
                      </span>
                    </td>
                    <td
                      className={`py-3 text-right font-semibold ${
                        tx.type === 'expense'
                          ? 'text-expense'
                          : tx.type === 'income'
                            ? 'text-income'
                            : 'text-text'
                      }`}
                    >
                      {formatPaise(tx.amount, { currency })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {pagination.totalPages > 1 ? (
              <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {isEditing ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-account-modal"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="edit-account-modal" className="text-xl font-bold text-text">
              Edit Account
            </h2>
            <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
              {editError ? <FormAlert tone="error">{editError}</FormAlert> : null}

              <TextField
                label="Account Name"
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                required
                maxLength={100}
              />

              <SelectField
                label="Account Type"
                value={editFormData.type}
                onChange={(e) => setEditFormData({ ...editFormData, type: e.target.value })}
                options={ACCOUNT_TYPES.map((t) => ({ value: t, label: t }))}
              />

              <TextField
                label="Opening Balance"
                type="text"
                value={editFormData.openingBalance}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, openingBalance: e.target.value })
                }
                disabled={account.transactionCount > 0}
                hint={
                  account.transactionCount > 0
                    ? 'Opening balance cannot be modified because this account already has transactions.'
                    : editFormData.type === 'Credit Card'
                      ? 'Credit cards may have a negative opening balance.'
                      : 'Initial balance when opening this account.'
                }
              />

              <div className="mt-6 flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setIsEditing(false)} disabled={isSaving}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isSaving}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="delete-confirm-title" className="text-xl font-bold text-expense">
              Delete Account
            </h2>
            <p className="mt-2 text-sm text-text">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold">{account.name}</span>?
            </p>

            {account.transactionCount > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
                This account has <strong>{account.transactionCount}</strong> recorded
                transaction(s). Accounts with transactions cannot be deleted. Please archive this
                account instead.
              </div>
            ) : (
              <p className="mt-1 text-xs text-text-muted">
                This account has 0 transactions and will be removed permanently. This action cannot
                be undone.
              </p>
            )}

            {deleteError ? (
              <div className="mt-3">
                <FormAlert tone="error">{deleteError}</FormAlert>
              </div>
            ) : null}

            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              {account.transactionCount > 0 ? (
                <Button
                  variant="primary"
                  onClick={async () => {
                    await handleToggleArchive();
                    setShowDeleteConfirm(false);
                  }}
                >
                  Archive Instead
                </Button>
              ) : (
                <Button
                  variant="primary"
                  className="bg-expense hover:bg-expense/90"
                  onClick={handleDeleteConfirm}
                  isLoading={isDeleting}
                >
                  Delete
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
