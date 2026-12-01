import { Link } from 'react-router-dom';
import { formatPaise } from '@finscope/shared/money';
import CategoryIcon from '../categories/CategoryIcon.jsx';

export default function RecentTransactionsWidget({ transactions = [], currency = 'INR' }) {
  return (
    <div
      className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm"
      data-testid="recent-transactions-widget"
    >
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <h3 className="text-sm font-semibold text-text">Recent Transactions</h3>
        <Link
          to="/app/transactions"
          className="text-xs font-semibold text-primary hover:text-primary-hover hover:underline"
          data-testid="view-all-tx-link"
        >
          View all →
        </Link>
      </div>

      {transactions.length === 0 ? (
        <div className="py-8 text-center text-xs text-text-muted">
          No transactions yet. Record your first transaction to get started.
        </div>
      ) : (
        <div className="mt-2 divide-y divide-border/40">
          {transactions.map((tx) => {
            const isIncomeOrRefund = tx.type === 'income' || tx.type === 'refund';
            const isExpense = tx.type === 'expense';

            return (
              <div
                key={tx.id}
                className="flex items-center justify-between py-2.5 transition-colors hover:bg-surface-muted/30 px-1 rounded-lg"
                data-testid={`recent-tx-${tx.id}`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted">
                    {tx.category ? (
                      <CategoryIcon
                        name={tx.category.icon}
                        className="h-4 w-4"
                        style={{ color: tx.category.color }}
                      />
                    ) : (
                      <span className="text-xs">⇄</span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-text">{tx.description}</p>
                    <p className="text-[11px] text-text-muted">
                      {new Date(tx.date).toLocaleDateString()} • {tx.account?.name || 'Account'}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span
                    className={`text-xs font-bold ${
                      isIncomeOrRefund
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isExpense
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-text'
                    }`}
                  >
                    {isIncomeOrRefund ? '+' : isExpense ? '-' : ''}
                    {formatPaise(tx.amount, currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
