import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatPaise, toPaise } from '@finscope/shared/money';
import { listAccounts } from '../../api/accounts.js';
import { listCategories } from '../../api/categories.js';
import { deleteTransaction, listTransactions } from '../../api/transactions.js';
import { useAuth } from '../../auth/authContext.js';
import CategoryIcon from '../../components/categories/CategoryIcon.jsx';
import TransactionFilters from '../../components/transactions/TransactionFilters.jsx';
import TransactionModal from '../../components/transactions/TransactionModal.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

function getDatePresetRange(preset) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  if (preset === 'current-month') {
    const start = new Date(Date.UTC(year, month, 1));
    const end = new Date(Date.UTC(year, month + 1, 0));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }
  if (preset === 'last-month') {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }
  if (preset === 'year-to-date') {
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, month, now.getDate()));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }
  return { startDate: '', endDate: '' };
}

export default function TransactionsPage() {
  const { user } = useAuth();
  const currency = user?.preferences?.currency || 'INR';

  const [searchParams, setSearchParams] = useSearchParams();

  // URL-driven search & filter state
  const q = searchParams.get('q') || '';
  const type = searchParams.get('type') || '';
  const accountId = searchParams.get('accountId') || '';
  const categoryId = searchParams.get('categoryId') || '';
  const minAmount = searchParams.get('minAmount') || '';
  const maxAmount = searchParams.get('maxAmount') || '';
  const datePreset = searchParams.get('datePreset') || 'current-month';
  const customStartDate = searchParams.get('startDate') || '';
  const customEndDate = searchParams.get('endDate') || '';
  const sortBy = searchParams.get('sortBy') || 'date';
  const sortOrder = searchParams.get('sortOrder') || 'desc';
  const page = parseInt(searchParams.get('page'), 10) || 1;

  let effectiveStartDate = customStartDate;
  let effectiveEndDate = customEndDate;
  if (datePreset !== 'custom') {
    const range = getDatePresetRange(datePreset);
    effectiveStartDate = range.startDate;
    effectiveEndDate = range.endDate;
  }

  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    transactions: [],
    pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
    error: null,
  });
  const { status, transactions, pagination, error } = state;

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load account and category list for filters
  useEffect(() => {
    let active = true;
    Promise.all([listAccounts({ archived: 'all' }), listCategories({ archived: 'all' })])
      .then(([accData, catData]) => {
        if (active) {
          setAccounts(accData.accounts || []);
          setCategories(catData.categories || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load transactions based on URL query parameters
  useEffect(() => {
    let active = true;

    const query = {
      page,
      limit: 20,
      sortBy,
      sortOrder,
      ...(q ? { q } : {}),
      ...(type ? { type } : {}),
      ...(accountId ? { accountId } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(effectiveStartDate ? { startDate: effectiveStartDate } : {}),
      ...(effectiveEndDate ? { endDate: effectiveEndDate } : {}),
    };

    if (minAmount && !Number.isNaN(parseFloat(minAmount))) {
      query.minAmount = toPaise(parseFloat(minAmount));
    }
    if (maxAmount && !Number.isNaN(parseFloat(maxAmount))) {
      query.maxAmount = toPaise(parseFloat(maxAmount));
    }

    listTransactions(query)
      .then((data) => {
        if (active) {
          setState({
            status: 'idle',
            transactions: data.transactions || [],
            pagination: data.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 },
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active) {
          setState((prev) => ({
            ...prev,
            status: 'error',
            error: err?.response?.data?.error?.message || 'Failed to load transactions.',
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [
    q,
    type,
    accountId,
    categoryId,
    minAmount,
    maxAmount,
    effectiveStartDate,
    effectiveEndDate,
    sortBy,
    sortOrder,
    page,
    reloadKey,
  ]);

  function handleFilterChange(key, value) {
    const next = new URLSearchParams(searchParams);

    if (key === 'sort') {
      if (value.sortBy && value.sortBy !== 'date') {
        next.set('sortBy', value.sortBy);
      } else {
        next.delete('sortBy');
      }
      if (value.sortOrder && value.sortOrder !== 'desc') {
        next.set('sortOrder', value.sortOrder);
      } else {
        next.delete('sortOrder');
      }
    } else if (key === 'datePreset') {
      if (value === 'current-month') {
        next.delete('datePreset');
      } else {
        next.set('datePreset', value);
      }
      next.delete('startDate');
      next.delete('endDate');
    } else {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        next.set(key, String(value).trim());
      } else {
        next.delete(key);
      }
    }

    // Reset pagination to page 1 whenever any filter changes
    next.delete('page');

    setSearchParams(next, { replace: true });
  }

  function handlePageChange(newPage) {
    const next = new URLSearchParams(searchParams);
    if (newPage > 1) {
      next.set('page', String(newPage));
    } else {
      next.delete('page');
    }
    setSearchParams(next, { replace: true });
  }

  function handleClearFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  const hasActiveFilters = Boolean(
    q ||
    type ||
    accountId ||
    categoryId ||
    minAmount ||
    maxAmount ||
    (datePreset && datePreset !== 'current-month') ||
    customStartDate ||
    customEndDate ||
    (sortBy && sortBy !== 'date') ||
    (sortOrder && sortOrder !== 'desc'),
  );

  function handleOpenCreate() {
    setEditingTransaction(null);
    setIsModalOpen(true);
  }

  function handleOpenEdit(tx) {
    setEditingTransaction(tx);
    setIsModalOpen(true);
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      alert(err?.response?.data?.error?.message || 'Failed to delete transaction.');
    } finally {
      setIsDeleting(false);
    }
  }

  // Calculate quick cash flow metrics for the current filtered view
  let totalInflows = 0;
  let totalOutflows = 0;
  for (const tx of transactions) {
    if (tx.type === 'income' || tx.type === 'refund') {
      totalInflows += tx.amount;
    } else if (tx.type === 'expense') {
      totalOutflows += tx.amount;
    }
  }
  const netCashFlow = totalInflows - totalOutflows;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Transactions</h1>
          <p className="text-sm text-text-muted">
            Search, filter, track and manage your expenses, income, transfers, and refunds.
          </p>
        </div>
        <Button onClick={handleOpenCreate} data-testid="add-transaction-btn">
          + Add Transaction
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Total Inflow
          </span>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            +{formatPaise(totalInflows, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Total Outflow
          </span>
          <p className="mt-1 text-xl font-bold text-red-600 dark:text-red-400">
            -{formatPaise(totalOutflows, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Net Cash Flow
          </span>
          <p
            className={`mt-1 text-xl font-bold ${
              netCashFlow >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {netCashFlow >= 0 ? '+' : ''}
            {formatPaise(netCashFlow, currency)}
          </p>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <TransactionFilters
        filters={{
          q,
          type,
          accountId,
          categoryId,
          minAmount,
          maxAmount,
          datePreset,
          startDate: customStartDate,
          endDate: customEndDate,
          sortBy,
          sortOrder,
        }}
        accounts={accounts}
        categories={categories}
        currency={currency}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {/* Content Area */}
      {status === 'loading' ? (
        <LoadingState message="Loading transactions..." />
      ) : status === 'error' ? (
        <ErrorState
          title="Could not load transactions"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : transactions.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            title="No transactions found"
            description="No transactions match your search and filter criteria. Try adjusting or clearing your filters."
            action={
              <Button
                variant="secondary"
                onClick={handleClearFilters}
                data-testid="empty-clear-filters-btn"
              >
                Clear all filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No transactions yet"
            description="Record your first expense, income, or transfer to track your spending and balances."
            action={
              <Button onClick={handleOpenCreate} data-testid="empty-add-tx-btn">
                + Add Transaction
              </Button>
            }
          />
        )
      ) : (
        <div className="rounded-xl border border-border bg-surface shadow-sm">
          <div className="divide-y divide-border/60">
            {transactions.map((tx) => {
              const isIncomeOrRefund = tx.type === 'income' || tx.type === 'refund';
              const isExpense = tx.type === 'expense';
              const isTransfer = tx.type === 'transfer';

              return (
                <div
                  key={tx.id}
                  className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface-muted/40 sm:flex-row sm:items-center sm:justify-between"
                  data-testid={`tx-row-${tx.id}`}
                >
                  {/* Left: Category Icon & Details */}
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted">
                      {tx.category ? (
                        <CategoryIcon
                          name={tx.category.icon}
                          className="h-5 w-5"
                          style={{ color: tx.category.color }}
                        />
                      ) : (
                        <span className="text-base">⇄</span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-text">{tx.description}</p>
                        {tx.attachments && tx.attachments.length > 0 ? (
                          <span
                            className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                            title={`${tx.attachments.length} attached receipt(s)`}
                          >
                            📎 {tx.attachments.length}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                        <span>{new Date(tx.date).toLocaleDateString()}</span>
                        <span>•</span>
                        {isTransfer ? (
                          <span>
                            {tx.account?.name || 'Account'} → {tx.toAccount?.name || 'Account'}
                          </span>
                        ) : (
                          <>
                            <span>{tx.account?.name || 'Account'}</span>
                            <span>•</span>
                            <span className="capitalize">{tx.category?.name || tx.type}</span>
                          </>
                        )}
                        {tx.type === 'refund' ? (
                          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            Refund
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Right: Amount & Actions */}
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-right">
                      <p
                        className={`text-base font-bold ${
                          isIncomeOrRefund
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isExpense
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-text'
                        }`}
                      >
                        {isIncomeOrRefund ? '+' : isExpense ? '-' : ''}
                        {formatPaise(tx.amount, currency)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(tx)}
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
                        data-testid={`edit-tx-${tx.id}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(tx)}
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                        data-testid={`delete-tx-${tx.id}`}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-text-muted">
              <span>
                Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => handlePageChange(Math.max(1, pagination.page - 1))}
                  data-testid="prev-page-btn"
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => handlePageChange(pagination.page + 1)}
                  data-testid="next-page-btn"
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen ? (
        <TransactionModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingTransaction(null);
          }}
          onSuccess={() => setReloadKey((k) => k + 1)}
          transaction={editingTransaction}
        />
      ) : null}

      {/* Delete Confirmation Modal */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <h2 className="text-xl font-bold text-text">Delete Transaction</h2>
            <p className="mt-2 text-sm text-text-muted">
              Are you sure you want to delete this transaction (
              <strong>{deleteTarget.description}</strong> for{' '}
              <strong>{formatPaise(deleteTarget.amount, currency)}</strong>)? This will also remove
              any attached receipts.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                data-testid="confirm-delete-tx-btn"
              >
                {isDeleting ? 'Deleting...' : 'Delete Transaction'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
