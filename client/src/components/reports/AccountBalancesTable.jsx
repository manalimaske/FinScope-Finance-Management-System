import PropTypes from 'prop-types';
import { formatPaise } from '@finscope/shared/money';

export default function AccountBalancesTable({ accountBalances = [], currency = 'INR' }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div>
        <h3 className="text-base font-bold text-text">Account Balances & Activity</h3>
        <p className="text-xs text-text-muted">
          Current balance and net movement per account during this period
        </p>
      </div>

      <div className="mt-4 overflow-x-auto">
        {accountBalances.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">No accounts available.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-text-muted">
                <th className="pb-3 font-semibold">Account</th>
                <th className="pb-3 font-semibold">Type</th>
                <th className="pb-3 text-right font-semibold">Current Balance</th>
                <th className="pb-3 text-right font-semibold">Period Inflow</th>
                <th className="pb-3 text-right font-semibold">Period Outflow</th>
                <th className="pb-3 text-right font-semibold">Net Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {accountBalances.map((acc) => {
                const isPositive = acc.netChange > 0;
                const isZero = acc.netChange === 0;
                const changeColor = isZero
                  ? 'text-text-muted'
                  : isPositive
                    ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'text-rose-600 dark:text-rose-400 font-bold';

                return (
                  <tr key={acc.accountId} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="py-3 font-medium text-text">{acc.name}</td>
                    <td className="py-3 text-text-muted">{acc.type}</td>
                    <td className="py-3 text-right font-semibold text-text">
                      {formatPaise(acc.currentBalance, { currency })}
                    </td>
                    <td className="py-3 text-right text-emerald-600 dark:text-emerald-400 font-medium">
                      +{formatPaise(acc.inflow, { currency })}
                    </td>
                    <td className="py-3 text-right text-rose-600 dark:text-rose-400 font-medium">
                      -{formatPaise(acc.outflow, { currency })}
                    </td>
                    <td className={`py-3 text-right ${changeColor}`}>
                      {acc.netChange > 0 ? '+' : ''}
                      {formatPaise(acc.netChange, { currency })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

AccountBalancesTable.propTypes = {
  accountBalances: PropTypes.array,
  currency: PropTypes.string,
};
