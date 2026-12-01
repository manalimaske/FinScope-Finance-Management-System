import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPaise, fromPaise, toPaise } from '@finscope/shared/money';
import { ACCOUNT_TYPES } from '@finscope/shared/preferences';
import {
  archiveAccount,
  createAccount,
  deleteAccount,
  listAccounts,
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

function AccountTypeIcon({ type, className = 'h-6 w-6' }) {
  switch (type) {
    case 'Bank':
      return (
        <svg
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.5m-15 10.5V10.5M1.5 21h21"
          />
        </svg>
      );
    case 'Credit Card':
      return (
        <svg
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-6 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"
          />
        </svg>
      );
    case 'Cash':
      return (
        <svg
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6H2.25m0 0v8.25m0-8.25h.75a.75.75 0 01.75.75v.75m0 0H21m-18 0v8.25m18-8.25v8.25m0-8.25a.75.75 0 01.75-.75h.75m0 0v8.25m0-8.25H21m0 8.25h.75a.75.75 0 01.75.75v.75m0 0H3m18 0v.75a.75.75 0 01-.75.75H3"
          />
        </svg>
      );
    case 'Wallet':
      return (
        <svg
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3"
          />
        </svg>
      );
    default:
      return (
        <svg
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      );
  }
}

export default function AccountsPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    accounts: [],
    summary: null,
    error: null,
  });
  const { status, accounts, summary, error } = state;
  const [filter, setFilter] = useState('false'); // 'false' = active, 'true' = archived, 'all' = all

  // Modal states
  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | null
  const [targetAccount, setTargetAccount] = useState(null);
  const [formData, setFormData] = useState({ name: '', type: 'Bank', openingBalance: '0' });
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    listAccounts({ archived: filter })
      .then((data) => {
        if (active) {
          setState({
            status: 'idle',
            accounts: data.accounts,
            summary: data.summary,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active) {
          setState((prev) => ({
            ...prev,
            status: 'error',
            error: err?.response?.data?.error?.message || 'Failed to load accounts.',
          }));
        }
      });
    return () => {
      active = false;
    };
  }, [filter, reloadKey]);

  const reloadData = () => {
    setState((prev) => ({ ...prev, status: 'loading' }));
    setReloadKey((k) => k + 1);
  };

  function openCreateModal() {
    setModalMode('create');
    setTargetAccount(null);
    setFormData({ name: '', type: 'Bank', openingBalance: '0' });
    setFormError(null);
  }

  function openEditModal(account) {
    setModalMode('edit');
    setTargetAccount(account);
    setFormData({
      name: account.name,
      type: account.type,
      openingBalance: fromPaise(account.openingBalance),
    });
    setFormError(null);
  }

  function closeModal() {
    setModalMode(null);
    setTargetAccount(null);
    setFormError(null);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormError('Account name is required.');
      return;
    }

    let paiseAmount;
    try {
      paiseAmount = toPaise(formData.openingBalance, {
        allowNegative: formData.type === 'Credit Card',
      });
    } catch (err) {
      setFormError(err.message);
      return;
    }

    if (formData.type !== 'Credit Card' && paiseAmount < 0) {
      setFormError('Opening balance cannot be negative for this account type.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (modalMode === 'create') {
        await createAccount({
          name: trimmedName,
          type: formData.type,
          openingBalance: paiseAmount,
        });
      } else {
        const payload = {
          name: trimmedName,
          type: formData.type,
        };
        // Only include openingBalance if 0 transactions
        if (targetAccount?.transactionCount === 0) {
          payload.openingBalance = paiseAmount;
        }
        await updateAccount(targetAccount._id, payload);
      }
      closeModal();
      reloadData();
    } catch (err) {
      setFormError(err?.response?.data?.error?.message || 'Failed to save account.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleArchive(account) {
    try {
      if (account.isArchived) {
        await unarchiveAccount(account._id);
      } else {
        await archiveAccount(account._id);
      }
      reloadData();
    } catch (err) {
      alert(err?.response?.data?.error?.message || 'Failed to update archive status.');
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(deleteTarget._id);
      setDeleteTarget(null);
      reloadData();
    } catch (err) {
      setDeleteError(err?.response?.data?.error?.message || 'Failed to delete account.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Financial Accounts</h1>
          <p className="text-sm text-text-muted">
            Track bank accounts, cards, wallets, and cash balances in one place.
          </p>
        </div>
        <Button onClick={openCreateModal} variant="primary">
          <svg
            className="-ml-1 mr-1 h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Add Account
        </Button>
      </div>

      {/* Summary Cards */}
      {summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Net Worth
            </p>
            <p
              className={`mt-2 text-2xl font-bold ${
                summary.netWorth >= 0 ? 'text-income' : 'text-expense'
              }`}
            >
              {formatPaise(summary.netWorth, { currency })}
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Combined balance across {summary.activeCount} active account(s)
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Assets
            </p>
            <p className="mt-2 text-2xl font-bold text-income">
              {formatPaise(summary.totalAssets, { currency })}
            </p>
            <p className="mt-1 text-xs text-text-muted">Bank, Cash, Wallets & Investments</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Liabilities
            </p>
            <p className="mt-2 text-2xl font-bold text-expense">
              {formatPaise(summary.totalLiabilities, { currency })}
            </p>
            <p className="mt-1 text-xs text-text-muted">Credit Cards & Outstanding Debt</p>
          </div>
        </div>
      ) : null}

      {/* Filter Tabs */}
      <div className="flex border-b border-border">
        <button
          type="button"
          onClick={() => setFilter('false')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            filter === 'false'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:border-border hover:text-text'
          }`}
        >
          Active Accounts ({summary?.activeCount ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setFilter('true')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            filter === 'true'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:border-border hover:text-text'
          }`}
        >
          Archived ({summary?.archivedCount ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            filter === 'all'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:border-border hover:text-text'
          }`}
        >
          All Accounts
        </button>
      </div>

      {/* Main Content Area */}
      {status === 'loading' ? (
        <LoadingState message="Loading your financial accounts..." />
      ) : status === 'error' ? (
        <ErrorState message={error} retry={reloadData} />
      ) : accounts.length === 0 ? (
        <EmptyState
          title={
            filter === 'true'
              ? 'No archived accounts'
              : filter === 'false'
                ? 'No active accounts'
                : 'No accounts created yet'
          }
          description="Accounts allow you to organize income, expenses, and track your overall net worth."
          action={
            <Button onClick={openCreateModal} variant="primary">
              Add Your First Account
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => (
            <div
              key={acc._id}
              className={`flex flex-col justify-between rounded-xl border bg-surface p-5 shadow-sm transition-all hover:border-text-muted/40 ${
                acc.isArchived ? 'border-border/60 opacity-80' : 'border-border'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                        acc.type === 'Credit Card'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          : 'bg-primary/10 text-primary'
                      }`}
                    >
                      <AccountTypeIcon type={acc.type} />
                    </div>
                    <div>
                      <Link
                        to={`/app/accounts/${acc._id}`}
                        className="font-semibold text-text hover:text-primary focus-visible:outline-none focus-visible:underline"
                      >
                        {acc.name}
                      </Link>
                      <p className="text-xs text-text-muted">{acc.type}</p>
                    </div>
                  </div>
                  {acc.isArchived ? (
                    <span className="rounded bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-muted">
                      Archived
                    </span>
                  ) : null}
                </div>

                <div className="mt-4">
                  <p className="text-xs text-text-muted">Current Balance</p>
                  <p
                    className={`text-2xl font-bold tracking-tight ${
                      acc.currentBalance < 0 ? 'text-expense' : 'text-text'
                    }`}
                  >
                    {formatPaise(acc.currentBalance, { currency })}
                  </p>
                </div>

                <div className="mt-2 flex items-center justify-between text-xs text-text-muted">
                  <span>Opening: {formatPaise(acc.openingBalance, { currency })}</span>
                  <span>{acc.transactionCount} transaction(s)</span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                <Link
                  to={`/app/accounts/${acc._id}`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View Details →
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(acc)}
                    className="text-xs text-text-muted hover:text-text"
                  >
                    Edit
                  </button>
                  <span className="text-border">|</span>
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(acc)}
                    className="text-xs text-text-muted hover:text-text"
                  >
                    {acc.isArchived ? 'Unarchive' : 'Archive'}
                  </button>
                  <span className="text-border">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget(acc);
                      setDeleteError(null);
                    }}
                    className="text-xs text-expense hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Account Modal */}
      {modalMode ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="account-modal-title" className="text-xl font-bold text-text">
              {modalMode === 'create' ? 'Add Financial Account' : `Edit ${targetAccount?.name}`}
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              {modalMode === 'create'
                ? 'Create a new account to record balances and transactions.'
                : 'Update your account name or classification.'}
            </p>

            <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
              {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

              <TextField
                label="Account Name"
                placeholder="e.g. HDFC Salary, Cash, Chase Freedom"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                maxLength={100}
              />

              <SelectField
                label="Account Type"
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                options={ACCOUNT_TYPES.map((t) => ({ value: t, label: t }))}
              />

              <TextField
                label="Opening Balance"
                type="text"
                placeholder="0.00"
                value={formData.openingBalance}
                onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                disabled={modalMode === 'edit' && targetAccount?.transactionCount > 0}
                hint={
                  modalMode === 'edit' && targetAccount?.transactionCount > 0
                    ? 'Opening balance cannot be modified because this account already has transactions.'
                    : formData.type === 'Credit Card'
                      ? 'Credit cards may have a negative opening balance (e.g. -500.00).'
                      : 'Initial balance when opening this account.'
                }
              />

              <div className="mt-6 flex justify-end gap-3">
                <Button variant="secondary" onClick={closeModal} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isSubmitting}>
                  {modalMode === 'create' ? 'Create Account' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="delete-modal-title" className="text-xl font-bold text-expense">
              Delete Account
            </h2>
            <p className="mt-2 text-sm text-text">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold">{deleteTarget.name}</span>?
            </p>

            {deleteTarget.transactionCount > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
                This account has <strong>{deleteTarget.transactionCount}</strong> recorded
                transaction(s). Accounts with transactions cannot be deleted. Please archive this
                account instead to preserve your transaction history.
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
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              {deleteTarget.transactionCount > 0 ? (
                <Button
                  variant="primary"
                  onClick={async () => {
                    await handleToggleArchive(deleteTarget);
                    setDeleteTarget(null);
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
