import { useState } from 'react';

export default function TransactionFilters({
  filters,
  accounts = [],
  categories = [],
  currency = 'INR',
  onFilterChange,
  onClearFilters,
  hasActiveFilters,
}) {
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(filters.minAmount || filters.maxAmount || filters.datePreset === 'custom'),
  );

  const selectedAccount = accounts.find((a) => (a._id || a.id) === filters.accountId);
  const selectedCategory = categories.find((c) => (c._id || c.id) === filters.categoryId);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search input */}
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <label htmlFor="tx-search-input" className="sr-only">
            Search description
          </label>
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-muted">
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 1114 0z"
              />
            </svg>
          </div>
          <input
            id="tx-search-input"
            type="search"
            value={filters.q || ''}
            onChange={(e) => onFilterChange('q', e.target.value)}
            placeholder="Search description..."
            className="w-full rounded-lg border border-border bg-surface py-1.5 pl-9 pr-3 text-xs text-text placeholder-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            data-testid="search-input"
          />
        </div>

        {/* Type selector */}
        <div>
          <label htmlFor="tx-type-filter" className="sr-only">
            Type
          </label>
          <select
            id="tx-type-filter"
            value={filters.type || ''}
            onChange={(e) => onFilterChange('type', e.target.value)}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text focus:border-primary focus:outline-none"
            data-testid="filter-type-select"
          >
            <option value="">All Types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer">Transfer</option>
            <option value="refund">Refund</option>
          </select>
        </div>

        {/* Account selector */}
        <div>
          <label htmlFor="tx-account-filter" className="sr-only">
            Account
          </label>
          <select
            id="tx-account-filter"
            value={filters.accountId || ''}
            onChange={(e) => onFilterChange('accountId', e.target.value)}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text focus:border-primary focus:outline-none"
            data-testid="filter-account-select"
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc._id || acc.id} value={acc._id || acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        </div>

        {/* Category selector */}
        <div>
          <label htmlFor="tx-category-filter" className="sr-only">
            Category
          </label>
          <select
            id="tx-category-filter"
            value={filters.categoryId || ''}
            onChange={(e) => onFilterChange('categoryId', e.target.value)}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text focus:border-primary focus:outline-none"
            data-testid="filter-category-select"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id || cat.id} value={cat._id || cat.id}>
                {cat.name} ({cat.type})
              </option>
            ))}
          </select>
        </div>

        {/* Sort selector */}
        <div>
          <label htmlFor="tx-sort-select" className="sr-only">
            Sort by
          </label>
          <select
            id="tx-sort-select"
            value={`${filters.sortBy || 'date'}:${filters.sortOrder || 'desc'}`}
            onChange={(e) => {
              const [by, order] = e.target.value.split(':');
              onFilterChange('sort', { sortBy: by, sortOrder: order });
            }}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text focus:border-primary focus:outline-none"
            data-testid="sort-select"
          >
            <option value="date:desc">Date: Newest</option>
            <option value="date:asc">Date: Oldest</option>
            <option value="amount:desc">Amount: Highest</option>
            <option value="amount:asc">Amount: Lowest</option>
          </select>
        </div>

        {/* Toggle more filters */}
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            showAdvanced || filters.minAmount || filters.maxAmount
              ? 'border-primary/50 bg-primary/10 text-primary'
              : 'border-border text-text-muted hover:bg-surface-muted hover:text-text'
          }`}
          data-testid="toggle-more-filters-btn"
        >
          <span>More Filters</span>
          <svg
            className={`h-3 w-3 transform transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Clear all filters shortcut if active */}
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-xs font-semibold text-primary hover:underline"
            data-testid="clear-all-filters-btn"
          >
            Reset
          </button>
        ) : null}
      </div>

      {/* Advanced / Secondary Filters */}
      {showAdvanced ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-3">
          {/* Min amount */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="tx-min-amount" className="text-xs font-medium text-text-muted">
              Min ({currency}):
            </label>
            <input
              id="tx-min-amount"
              type="number"
              min="0"
              step="any"
              value={filters.minAmount || ''}
              onChange={(e) => onFilterChange('minAmount', e.target.value)}
              placeholder="0.00"
              className="w-24 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
              data-testid="filter-min-amount-input"
            />
          </div>

          {/* Max amount */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="tx-max-amount" className="text-xs font-medium text-text-muted">
              Max ({currency}):
            </label>
            <input
              id="tx-max-amount"
              type="number"
              min="0"
              step="any"
              value={filters.maxAmount || ''}
              onChange={(e) => onFilterChange('maxAmount', e.target.value)}
              placeholder="9999.00"
              className="w-24 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
              data-testid="filter-max-amount-input"
            />
          </div>

          {/* Date Presets */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="tx-date-preset" className="text-xs font-medium text-text-muted">
              Period:
            </label>
            <select
              id="tx-date-preset"
              value={filters.datePreset || 'current-month'}
              onChange={(e) => onFilterChange('datePreset', e.target.value)}
              className="rounded-lg border border-border bg-surface px-2 py-1 text-xs font-medium text-text focus:border-primary focus:outline-none"
              data-testid="filter-date-preset-select"
            >
              <option value="current-month">This Month</option>
              <option value="last-month">Last Month</option>
              <option value="year-to-date">This Year</option>
              <option value="all">All Time</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {/* Custom Date Inputs if preset is custom */}
          {filters.datePreset === 'custom' ? (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.startDate || ''}
                onChange={(e) => onFilterChange('startDate', e.target.value)}
                className="rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
                data-testid="filter-start-date"
                aria-label="Start date"
              />
              <span className="text-xs text-text-muted">to</span>
              <input
                type="date"
                value={filters.endDate || ''}
                onChange={(e) => onFilterChange('endDate', e.target.value)}
                className="rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
                data-testid="filter-end-date"
                aria-label="End date"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Active Filter Badges/Chips */}
      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
            Active Filters:
          </span>

          {filters.q ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-q"
            >
              Search: &quot;{filters.q}&quot;
              <button
                type="button"
                onClick={() => onFilterChange('q', '')}
                className="hover:text-primary-hover"
                aria-label="Remove search filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {filters.type ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary capitalize"
              data-testid="filter-chip-type"
            >
              Type: {filters.type}
              <button
                type="button"
                onClick={() => onFilterChange('type', '')}
                className="hover:text-primary-hover"
                aria-label="Remove type filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {selectedAccount ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-account"
            >
              Account: {selectedAccount.name}
              <button
                type="button"
                onClick={() => onFilterChange('accountId', '')}
                className="hover:text-primary-hover"
                aria-label="Remove account filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {selectedCategory ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-category"
            >
              Category: {selectedCategory.name}
              <button
                type="button"
                onClick={() => onFilterChange('categoryId', '')}
                className="hover:text-primary-hover"
                aria-label="Remove category filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {filters.minAmount ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-minAmount"
            >
              Min: {currency} {filters.minAmount}
              <button
                type="button"
                onClick={() => onFilterChange('minAmount', '')}
                className="hover:text-primary-hover"
                aria-label="Remove min amount filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {filters.maxAmount ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-maxAmount"
            >
              Max: {currency} {filters.maxAmount}
              <button
                type="button"
                onClick={() => onFilterChange('maxAmount', '')}
                className="hover:text-primary-hover"
                aria-label="Remove max amount filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {filters.datePreset !== 'current-month' ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-date"
            >
              Period:{' '}
              {filters.datePreset === 'custom'
                ? `${filters.startDate || 'start'} to ${filters.endDate || 'end'}`
                : filters.datePreset}
              <button
                type="button"
                onClick={() => onFilterChange('datePreset', 'current-month')}
                className="hover:text-primary-hover"
                aria-label="Reset date filter"
              >
                ✕
              </button>
            </span>
          ) : null}

          {(filters.sortBy && filters.sortBy !== 'date') ||
          (filters.sortOrder && filters.sortOrder !== 'desc') ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
              data-testid="filter-chip-sort"
            >
              Sort: {filters.sortBy} ({filters.sortOrder})
              <button
                type="button"
                onClick={() => onFilterChange('sort', { sortBy: 'date', sortOrder: 'desc' })}
                className="hover:text-primary-hover"
                aria-label="Reset sort"
              >
                ✕
              </button>
            </span>
          ) : null}

          <button
            type="button"
            onClick={onClearFilters}
            className="text-xs font-semibold text-text-muted hover:text-red-600 dark:hover:text-red-400"
            data-testid="clear-filters-btn"
          >
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  );
}
