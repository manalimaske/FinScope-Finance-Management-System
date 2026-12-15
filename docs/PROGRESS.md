# FinScope – Progress

| #   | Module                         | Status | Known issues |
| --- | ------------------------------ | ------ | ------------ |
| 0   | Foundation                     | Done   | None         |
| 1   | Authentication                 | Done   | None         |
| 2   | Profile, Preferences, Setup    | Done   | None         |
| 3   | Financial Accounts             | Done   | None         |
| 4   | Categories                     | Done   | None         |
| 5   | Transactions                   | Done   | None         |
| 6   | Search, Filters, History       | Done   | None         |
| 7   | Dashboard                      | Done   | None         |
| 8   | Budgets                        | Done   | None         |
| 9   | Savings Goals                  | Done   | None         |
| 10  | Recurring Transactions         | Done   | None         |
| 11  | Notifications                  | Done   | None         |
| 12  | Reports and Exports            | Done   | None         |
| 13  | Admin Panel                    | Done   | None         |
| 14  | Public Website                 | Done   | None         |
| 15  | Security Audit and E2E Testing | Done   | None         |
| 16  | Deployment and Documentation   | Done   | None         |

## Module 0 – Foundation (2026-11-14)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings (shared, server, client).
- `npm test`: shared 86/86, server 54/54, client 106/106.
- `npm run build`: shared and server module-graph checks pass; client Vite build passes.
- `npm run dev` starts both apps; `/api/health` through the Vite proxy returned
  `db: "connected"` (verified against a local in-memory replica set), and 503 `DB_UNAVAILABLE`
  after the database was stopped, which the Status page displayed.
- Browser: 360px and desktop, day and night themes; no horizontal scroll at 360px; toggle is the
  right-most header item with no overlap; saved theme applied on reload before React loads.

**Decisions agreed in the plan**

- Node 24 LTS (Node 20 is end-of-life). `/shared` workspace for money and date helpers.
- Income/expense colours adjusted for WCAG AA: day income #227158, day expense #B83232,
  night expense #FFA3A3. `client/src/styles/contrast.test.js` enforces AA on every token pair.
- Production: Vercel rewrites `/api/*` to Render so cookies stay first-party (Module 16).

**Notes for review**

- `react/prop-types` is turned off in `client/eslint.config.js` (the project uses no PropTypes
  package). Approved by the product owner on 2026-11-14.
- `npm audit`: 0 production vulnerabilities. 19 low/moderate advisories in Jest's dev-only
  dependencies (glob, minimatch, deepmerge); npm's only fix downgrades Jest to v25, so not applied.
- `server/.env` holds the example values; set `MONGODB_URI` to your Atlas dev database.

## Module 1 – Authentication (2026-11-14)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings.
- `npm test`: shared 96/96, server 154/154, client 158/158 (408 total).
- `npm run build`: all workspaces pass.
- Browser (local dev, in-memory replica set, console email): register → sign-in blocked until
  verified → verify via emailed link (token removed from the address bar) → sign in lands on
  `/app/settings/security` → reload keeps the session → change password → sign out → protected
  page redirects to `/login?next=…` → forgot/reset password → old password refused, new accepted.
  360px and desktop, day and night themes; all auth cookies httpOnly (`document.cookie` empty).

**Decisions agreed in the plan**

- Registration never reveals whether an email exists (owner gets an email instead).
- Refresh-token reuse within 10 s (second tab) gets an access token only; later reuse revokes
  every session. Sessions slide 7 days, capped at 30 days.
- Changing the password signs out other devices. Account deletion leaves one anonymous log entry.
  Activity logs expire after 365 days. Email tokens travel in the URL fragment (`#token=`).
- Every model with `userId` must be listed in `server/src/models/userDataRegistry.js`
  (enforced by a test) so permanent deletion removes all of a user's data in one transaction.

**Changes to Module 0 (re-tested)**

- `createApp` builds the service layer and accepts an optional mailer; CSRF controller exposes
  `setCsrfCookie` so sign-in/out rotate the CSRF token.
- API client picks up rotated CSRF tokens; `getApiErrorMessage` now reports connection failures
  separately (its Module 0 test was updated to the new behaviour).
- `scripts/dev.mjs` now stops each app's whole process tree (on Windows only the npm shell was
  stopped, leaving Vite or the API running).
- Form fields use the `text-muted` outline (3:1 non-text contrast); the decorative `border` token
  was too faint. `contrast.test.js` now checks field outlines.
- Test helpers: `buildTestConfig` includes the new required env vars; `renderRoutes` accepts an
  auth state.

**Notes for review**

- Rate limits are kept in memory (correct for a single Render instance; reset on restart).
- Admin accounts can sign in and reach `/admin/security`; they are created by the Module 13 seed.

## Module 2 – Profile, Preferences and Initial Setup (2026-11-15)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 98/98, server 165/165, client 160/160 (423 total passing).
- `npm run build`: all workspaces pass build and check-modules scripts.
- Dev environment verified: live connection to MongoDB Atlas replica set (`atlas-7ycwx8-shard-0`); API health endpoint returns `status: ok, db: connected`.
- Browser: Setup wizard at `/setup` (skippable & resumable); profile & preferences page at `/app/settings/profile` (name update, avatar upload/delete with file-type magic byte check and 5 MB cap, preferences form with 6 supported currencies, timezone selector, budget cycle start day 1–28, reporting period, theme, and notification toggles); change-email flow with verification token; GDPR full data export JSON download (`/api/profile/export`).

**Decisions agreed in the plan**

- Currency locked once transactions exist: `/api/profile/preferences` checks for user transactions before allowing currency changes.
- Default categories seeded on setup: 15 standard categories (9 expense, 6 income) with icons, colours, and system flags.
- Avatar storage: validated by magic bytes (`file-type`), stored as compressed base64 data URI for portability.
- Email verification toggle: `REQUIRE_EMAIL_VERIFICATION` toggle supported in `server/.env` for fast local onboarding when SMTP is not configured.

**Changes to earlier modules**

- Extended `User` model with `preferences`, `avatar`, and `setupCompleted` fields.
- Registered new models (`Account`, `Category`) in `userDataRegistry.js` for cascade user data deletion.
- Added `setup_completed`, `setup_skipped`, `email_change_requested`, and `email_changed` to `ActivityLog` event enum.
- Added `/setup` and `/app/settings/profile` routes and UserMenu avatar preview with fallback initials.

## Module 3 – Financial Accounts (2026-11-15)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 98/98, server 196/196, client 168/168 (462 total passing).
- `npm run build`: all workspaces pass build and check-modules scripts.
- Browser: Accounts page at `/app/accounts` with summary cards (Net Worth, Total Assets, Total Liabilities), active/archived/all tabs, accessible create/edit modal with integer paise validation, delete confirmation dialog enforcing archive rules; Account detail page at `/app/accounts/:id` with balance hero card, transaction history table, pagination, and account lifecycle actions.

**Decisions agreed in the plan**

- Derived balance aggregation: Derived strictly via MongoDB aggregation from opening balance and transaction inflows/outflows without stored running balance.
- Non-negative balance check: Credit cards allow negative, zero, or positive integer paise; Bank, Cash, Wallet, Other require opening balance $\ge 0$.
- Transaction-aware protections: Opening balance cannot be changed once transactions exist for the account (`OPENING_BALANCE_LOCKED`); accounts with transactions cannot be deleted and must be archived instead (`ACCOUNT_HAS_TRANSACTIONS`).
- Case-insensitive unique name: Enforced per user via regex check and unique index.

**Changes to earlier modules**

- Added financial account events (`financial_account_created`, `financial_account_updated`, `financial_account_archived`, `financial_account_unarchived`, `financial_account_deleted`) to `ActivityLog`.
- Added `/app/accounts` and `/app/accounts/:id` routes and exposed "Accounts" in `appNavItems`.

## Module 4 – Categories (2026-11-15)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 102/102, server 229/229, client 177/177 (508 total passing).
- `npm run build`: all workspaces pass build and check-modules scripts.
- Browser: Categories management at `/app/categories` with Expenses/Income tabs, active/archived/all filter, date-range spending overview card with proportional distribution bar and percentage breakdown, responsive category cards grid with colored icon badges, Add/Edit modal with visual 24-icon grid and color swatches, and delete modal enforcing archive rule when transactions exist.

**Decisions agreed in the plan**

- Default categories seeded: 15 standard defaults (9 expense, 6 income) automatically seeded if user has no categories.
- Compound unique index: `{ userId: 1, type: 1, name: 1 }` enables categories with the same name across different types (e.g. "Other" for expense and "Other" for income) while enforcing strict case-insensitive uniqueness within each type.
- Usage-aware deletion: Deletion is rejected with 400 `CATEGORY_IN_USE` when transactions exist; users are prompted to archive instead. Archived categories cannot receive new transactions.
- Spending totals: Date-range totals aggregation (`GET /api/categories/totals`) calculates net expense ($\text{Expenses} - \text{Refunds}$) and gross income with proportional percentage of period total.

**Changes to earlier modules**

- Added category audit events (`category_created`, `category_updated`, `category_archived`, `category_unarchived`, `category_deleted`) to `ActivityLog`.
- Added `/app/categories` route and exposed "Categories" in `appNavItems`.

## Module 5 – Transactions (2026-11-15)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 106/106, server 257/257, client 182/182 (545 total passing across repository).
- `npm run build`: all workspaces pass build and check-modules scripts.
- Client UI: Full transactions management at `/app/transactions` with cash flow metrics (Total Inflow, Total Outflow, Net Cash Flow), type filters (Expense, Income, Transfer, Refund), account filter, date preset filters (This Month, Last Month, This Year, All), transaction records list with status badges and signed amounts, accessible TransactionModal supporting dynamic type switching, decimal-to-paise conversion, receipt attachments with dropzone and size/MIME validation, and delete confirmation modal.

**Decisions agreed in the plan**

- Precision: Amounts stored strictly as positive integer paise (`amount > 0`). Zero or negative amounts rejected.
- Date constraints: UTC timestamps; future dates strictly rejected.
- Transfer rules: `accountId` (source) and `toAccountId` (destination) required and must be distinct. Category must be null/empty.
- Refund rules: Category must be an `expense` category; reduces net category spending.
- Idempotency: `Idempotency-Key` supported on creation; duplicate requests return the existing transaction without creating duplicate records. Compound partial filter unique index `{ userId: 1, idempotencyKey: 1 }` with `{ idempotencyKey: { $type: 'string' } }`.
- Attachments: Max 3 attachments per transaction; max 5 MB per file; allowed MIME types `image/jpeg`, `image/png`, `application/pdf`; magic bytes verified via `file-type`; stored with UUID filenames in private directory; authenticated streaming and deletion endpoints.
- Derived balance: Account balances derived via aggregation directly from opening balances and transaction inflows/outflows without stored cached counters.

**Changes to earlier modules**

- Added transaction events (`transaction_created`, `transaction_updated`, `transaction_deleted`, `attachment_uploaded`, `attachment_deleted`) to `ActivityLog`.
- Registered `Transaction` and `Attachment` models in `userDataRegistry` for cascade delete and account export.
- Added `/app/transactions` route and exposed "Transactions" navigation link in `appNavItems`.

## Module 6 – Search, Filters, History (2026-11-15)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 110/110, server 267/267, client 187/187 (564 total passing across repository).
- `npm run build`: all workspaces pass build and check-modules scripts.
- Client UI: Enhanced `/app/transactions` with instant description search, type filter, account filter, category filter, min/max amount filter, date presets & custom date range picker, multi-field sorting (Date: Newest/Oldest, Amount: Highest/Lowest), URL search parameters sync (`useSearchParams`), active filter removable chips, and empty search results state with quick reset action.

**Decisions agreed in the plan**

- Safe regex search: Special characters `[.*+?^${}()|[\]\\]` escaped via shared utility `escapeRegex` preventing ReDoS and query crashes.
- Range filters: Amount ranges validated in integer paise with `minAmount <= maxAmount` constraint; date ranges validated with `startDate <= endDate`.
- URL Query State: All search terms, filters, sort orders, and pagination are mirrored in URL search params, allowing bookmarking and browser history back/forward navigation.
- Empty states: Distinct messaging between clean empty state ("No transactions yet") vs zero-matching filter state ("No transactions found" with "Clear all filters" button).

**Changes to earlier modules**

- Added `./search` export to `@finscope/shared` with `escapeRegex`.
- Extended `listTransactionsQuerySchema` and `transactionService.getTransactions` with `q`, `minAmount`, `maxAmount`, `sortBy`, `sortOrder`.

## Module 7 – Dashboard (2026-11-16)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 110/110, server 274/274, client 191/191 (575 total passing across repository).
- `npm run build`: all workspaces pass build and check-modules scripts.
- Client UI: Executive Dashboard at `/app/dashboard` with Period Selector (This Month, Last Month, Custom Date Range), 4 primary metrics cards (Total Net Worth, Period Inflow, Period Outflow, Net Cash Flow with comparative delta % vs prior period), interactive pure SVG charts (Income vs Expense 6-Month Grouped Bar Chart, Expenses by Category Proportional Breakdown with swatches, and Cumulative Spending Trend Area Chart), Savings Progress & Budget Utilization placeholder cards, Recent 5 Transactions list with direct link to transaction history, and Quick Add action buttons (`+ Expense`, `+ Income`, `+ Transfer`) with instant modal integration.

**Decisions agreed in the plan**

- Server-Side Aggregations: All financial metrics, historical bars, category distributions, spending curves, and prior-period comparisons are strictly derived server-side via MongoDB aggregation pipelines without client-side aggregate math.
- Period comparison: Dynamically computes prior period of equivalent duration (e.g. previous calendar month or identical custom date window), calculating delta percentages $\Delta\%$ with 0-division edge case handling.
- Pure SVG charts: Fully responsive, theme-aware, lightweight SVG visualizations without external charting library dependencies.
- Modular quick add: Dashboard quick-add buttons seamlessly open the global `TransactionModal` with preselected types and automatically refetch dashboard metrics on successful submission.

**Changes to earlier modules**

- Added `/dashboard` route to API and `dashboardService` to backend service layer.
- Added `/app/dashboard` route and exposed "Dashboard" as the primary navigation link in `appNavItems`.

## Module 8 – Budgets (2026-11-16)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 130/130, server 296/296, client 196/196 (622 total passing across repository).
- `npm run build`: all workspaces pass build and check-modules scripts (Vite bundle generated in 3.02s).
- Client UI: Budgets management at `/app/budgets` with Current Period Overview Card (Total Budget, Spent so far, Remaining balance, utilization progress bar with color thresholds, and active alert badges), Planned vs. Actual category breakdown table (base limit, rollover carry-forward addition, effective limit, net spent, remaining, and utilization badge), Create / Edit Budget Modal with live category limits allocation tracker and sum invariant enforcement, and Budget Performance History list with expandable past-period details.

**Decisions agreed in the plan**

- Budget Periods & Overlaps: Periods are computed via `periodRange(value, timeZone, budgetStartDay)` from `@finscope/shared/dates` using the user's configured `budgetStartDay` (1–28). Overlapping budget periods for the same user are strictly rejected with 409 `BUDGET_PERIOD_CONFLICT`.
- Limit Invariant: All limits stored in integer paise (`amount > 0`). The sum of category limits is strictly enforced to be $\le$ overall budget limit ($\sum \text{categoryLimits} \le \text{overallLimit}$) both on server Zod validation, service logic, and in the client modal.
- Spending Calculations: $\text{Spent} = \text{expenses} - \text{refunds}$ in the period range $[\text{periodStart}, \text{periodEnd})$; $\text{Remaining} = \text{limit} - \text{spent}$; $\text{Utilization} = \frac{\text{spent}}{\text{limit}} \times 100$.
- Threshold Alerts: Alerts at 50%, 75%, 90%, 100%, and exceeded (>100%). Each threshold fires at most once per category and once for the overall budget, recorded in `triggeredAlerts` and logged to `ActivityLog`.
- Carry-Forward Rollover: Unused amount ($\max(0, \text{limit} - \text{spent})$) from the immediately preceding budget period is added to the next period's category limit when `carryForward: true`.
- Transaction Hook: Immediate budget recalculation and alert trigger check executed whenever a transaction is created, updated, or deleted.

**Changes to earlier modules**

- Exported `./budgets` from `@finscope/shared` with calculation and threshold detection utilities.
- Added `Budget` model with compound unique index `{ userId: 1, periodStart: 1 }`, and registered in `userDataRegistry` for user cascade deletion.
- Added budget security activity events to `ActivityLog` (`budget_created`, `budget_updated`, `budget_deleted`, `budget_alert_triggered`).
- Added budget routes mounted at `/api/budgets` and added `/app/budgets` to `routes.jsx` and `appNavItems`.

## Module 9 – Savings Goals (2026-11-17)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces.
- `npm test`: shared 143/143, server 308/308, client 204/204 (655 total passing repository-wide).
- `npm run build`: all workspaces pass build and check-modules scripts (Vite bundle built in 4.19s).
- Client UI: Savings Goals at `/app/goals` with Summary Metrics Cards (Total Saved, Total Target, Overall Progress %, Active Goals count), status filter tabs (All, Active, Paused, Completed, Archived), visual Goal Cards grid (with color swatches, status badges, progress bars, deadline countdown, and monthly requirement pills), Create / Edit Goal Modal, Quick "+ Add Contribution" modal, and Goal Detail view at `/app/goals/:id` with complete Contribution History Table (with edit/delete actions) and full lifecycle controls (Pause, Resume, Archive, Delete).
- Interactive Ambient UI: Integrated React Bits `<GhostFibers />` WebGL2 canvas effect across public and authenticated application layouts.

**Decisions agreed in the plan**

- Tracking Independence Invariant: Contributions are strictly tracking records stored in `GoalContributions`, never treated as expenses, and never alter financial account balances.
- Target Math:
  - $\text{Saved} = \text{initialSavedAmount} + \sum \text{contributions}.\text{amount}$.
  - $\text{Progress} = (\text{saved} \div \text{target}) \times 100$ (rounded to 1 decimal place).
  - $\text{Remaining} = \max(0, \text{target} - \text{saved})$.
  - $\text{Months Left} = \max(1, (\text{targetYear} - \text{currentYear}) \times 12 + (\text{targetMonth} - \text{currentMonth}))$.
  - $\text{Required Monthly} = \lceil \text{remaining} \div \text{monthsLeft} \rceil$.
- Lifecycle & Auto-Completion: Goals automatically transition to `completed` when $\text{saved} \ge \text{target}$. Fires `savings_goal_completed` activity event exactly once per goal (`completionNotificationSent: true`). If contributions are removed or reduced below target, status reverts back to `active`.
- User Cascade Deletion: Both `SavingsGoal` and `GoalContribution` models registered in `USER_OWNED_MODELS` to ensure full cascade removal when user deletes their account. Goal deletion also cascades to all associated contributions.

**Changes to earlier modules**

- Exported `./goals` from `@finscope/shared` with progress, remaining, months left, and required monthly calculation utilities.
- Added `SavingsGoal` and `GoalContribution` models, registered in `userDataRegistry` and `ActivityLog`.
- Added goal and contribution endpoints mounted at `/api/goals`.
- Added `/app/goals` and `/app/goals/:id` to `routes.jsx` and exposed "Goals" in `appNavItems`.

## Module 10 – Recurring Transactions (2026-11-18)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 154/154, server 319/319, client 210/210 (**683 total passing tests repository-wide**).
- `npm run build`: all packages pass build scripts; Vite production build bundled cleanly in 7.95s.
- Dev Server & Live Cluster: Dev server running outside sandbox, verified connected to MongoDB Atlas (`cluster0.bztvjx9.mongodb.net/finscope_dev`) with active health and auth proxy.
- Client UI: Recurring Transactions page at `/app/recurring` with Summary Metrics (Active Rules count, Estimated Monthly Outflow, Estimated Monthly Inflow), status filter tabs (All, Active, Paused, Cancelled), responsive Recurring Rule Cards grid, Create & Edit Recurring Rule Modal, accessible Delete Confirmation dialog with invariant warning, 30-Day Upcoming Occurrences Forecast list, and on-demand "Process Due Now" execution.

**Decisions agreed in the plan**

- Day-of-Month Clamping Invariant: Start dates on days 29, 30, or 31 clamp to the final valid day of shorter months (e.g., Feb 28 or 29, Apr 30), and restore automatically to the original start day in subsequent longer months (e.g., Mar 31), preserving `originalStartDay`.
- Occurrence Idempotency: Unique compound partial index on Transaction `{ recurringRuleId: 1, date: 1 }` guaranteeing zero duplicate occurrences generated even on server retries or race conditions.
- Future-Only Rule Edits: Updates to existing recurring rules apply strictly to future occurrences; past transactions generated by the rule are immutable historical records.
- Deletion Invariant: Deleting a recurring rule halts all future processing but preserves all previously generated occurrences as standard normal transactions linked by `recurringRuleId`.
- Automatic & On-Demand Engine: Hourly background scheduling engine runs `processDueRecurringRules()`, generating due transactions and updating `lastProcessedDate` and `nextOccurrenceDate`, with a manual trigger endpoint at `POST /api/recurring/process`.
- User Cascade Deletion: `RecurringRule` registered in `userDataRegistry` for complete cascade removal when user deletes their account.

**Changes to earlier modules**

- Exported `./recurring` from `@finscope/shared` with `computeNextOccurrence`, `projectUpcomingOccurrences`, and frequency constants.
- Updated `Transaction` model with `recurringRuleId` reference and unique partial index.
- Added `RecurringRule` model, registered in `userDataRegistry` and `ActivityLog` (`recurring_rule_created`, `recurring_rule_updated`, `recurring_rule_status_changed`, `recurring_rule_deleted`, `recurring_transaction_generated`).
- Added recurring routes mounted at `/api/recurring` and added `/app/recurring` to `routes.jsx` and `appNavItems`.

## Module 11 – Notifications (2026-11-18)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 163/163, server 333/333, client 217/217 (**713 total passing tests repository-wide**).
- `npm run build`: all packages pass build scripts; Vite production build bundled cleanly in 4.23s.
- Dev Server & Live Cluster: Dev server running outside sandbox, verified connected to MongoDB Atlas (`cluster0.bztvjx9.mongodb.net/finscope_dev`) with active health and auth proxy.
- Client UI: Header Notification Bell with unread counter badge, Notifications page at `/app/notifications` with filter tabs (All, Unread), Notification items with relative timestamps, unread indicator dot, type badges, contextual action links, single item mark-as-read and delete, bulk actions (Mark all as read, Clear read notifications), and full Notification Preferences Modal matrix (In-App and Email toggles across all 8 SPEC notification types).

**Decisions agreed in the plan**

- Eight Canonical Notification Types: `budget_threshold`, `budget_exceeded`, `upcoming_income`, `upcoming_expense`, `goal_completed`, `unusual_spending`, `monthly_summary`, and `announcement`.
- Dual Channel Preferences: Each user configures In-App and Email channels per notification type with sensible defaults (financial alerts on by default, monthly recap email on, etc.).
- Unusual Spending SPEC Formula: Defined strictly as an expense $> 2 \times$ the user's 90-day category average, with at least 5 prior expenses in that category. If $< 5$ prior expenses, it is not flagged as unusual.
- Event Trigger Wiring: Integrated directly with budget alerts (threshold & exceeded), savings goal completion, new transaction creation (unusual spending check), recurring transactions (1-day advance reminders for income & expense), and monthly recap summaries generated on the 1st of the month.
- Reminder & Summary Idempotency: Duplicate notifications prevented via unique check on rule ID + occurrence date string and user ID + year-month.
- User Cascade Deletion: `Notification` model registered in `userDataRegistry` for complete cascade removal when a user deletes their account.

**Changes to earlier modules**

- Exported `./notifications` from `@finscope/shared` with `NOTIFICATION_TYPES`, `DEFAULT_NOTIFICATION_PREFERENCES`, `isUnusualSpending`, `getNotificationTypeLabel`, `getNotificationTone`, and `getNotificationIcon`.
- Added `Notification` model with compound indexes `{ userId: 1, createdAt: -1 }` and `{ userId: 1, read: 1, createdAt: -1 }`.
- Registered `Notification` in `userDataRegistry` and `ActivityLog` (`notification_created`, `notification_marked_read`, `notification_deleted`, `notification_preferences_updated`).
- Added notification preference fields to `User` schema.
- Injected `notificationService` into `budgetService`, `goalService`, and `transactionService`.
- Added notification endpoints mounted at `/api/notifications`.
- Added header `NotificationBell` to `AppLayout.jsx`, added `/app/notifications` to `routes.jsx` and `appNavItems`.

## Module 12 – Reports and Exports (2026-11-18)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 184/184, server 343/343, client 224/224 (**751 total passing tests repository-wide across 65 suites**).
- `npm run build`: all packages pass build scripts; Vite production build bundled cleanly in 5.00s.
- Client UI: Reports & Analytics page at `/app/reports` featuring Period Preset Selector (This Month, Last Month, Last 3 Months, Last 6 Months, This Year, Last Year, Custom Range), Key Financial Performance KPI Cards with comparative percentage deltas (Income, Expenses, Net Savings, Savings Rate), Highest Spending Category & Peak Month callout cards, Category Expense Breakdown & Income Sources tables with proportional visual distribution bars, Budget Performance table with utilization status badges (On Track, Warning, Over Budget), Account Balances & Flow table with period inflow/outflow/net, Previous Period Comparison matrix, Cash Flow Timeline, Print stylesheet support (`@media print`), and one-click file exports.
- Exports & Formats:
  - CSV Export: Streamed tabular download of all transactions in date range, with RFC 4180 quotes and OWASP CSV formula injection defense (`=`, `+`, `-`, `@`, `\t`, `\r` escaped with leading `'`).
  - Statement PDF: PDF statement with brand header, account info, period date range, transaction ledger table, and running net totals.
  - Financial Report PDF: Executive summary report with brand headers, KPI tiles, period comparison summary, expense category breakdown table, and budget performance table.

**Decisions agreed in the plan**

- Mathematical Invariant: Report totals strictly equal the underlying transactions: `totals.income === sum(income transactions)`, `totals.expense === sum(expense transactions)`, and category breakdown sums strictly equal `totals.expense`.
- RFC 4180 & OWASP CSV Injection Sanitization: Any cell starting with `=, +, -, @, \t, \r` is prefixed with `'` to neutralize executable spreadsheet macros in Excel/LibreOffice, wrapped in quotes if containing commas, quotes, or newlines.
- Server-Side PDF Rendering: Built using `pdfkit` (0.15.0), formatted with standard Helvetica and currency codes (`INR 1,234.50`) to ensure 100% WinAnsi character encoding compatibility without binary font asset dependencies.
- Date Range Presets & Alignment: Pre-computed date presets align to strict calendar start and end days (e.g., `this_month`, `last_month`, `last_3_months`, `last_6_months`, `this_year`, `last_year`), with comparison windows dynamically matching the exact calendar length of the active period.
- Account Service Integration: Leveraged `financialAccountService.getAccounts(userId)` to compute accurate current account balances alongside periodic inflows and outflows.

**Changes to earlier modules**

- Exported `./reports` from `@finscope/shared` with `REPORT_PRESETS`, `REPORT_PRESET_LABELS`, `computeReportDateRange`, `computePreviousComparisonRange`, `sanitizeCsvCell`, `formatCsvRow`, and `calculateReportSummary`.
- Added `pdfkit` dependency to `server`.
- Added `reportService` implementing aggregation logic, CSV formatting, Statement PDF generation, and Financial Report PDF generation.
- Added `report.routes.js` mounted at `/api/reports` with endpoints `GET /api/reports`, `GET /api/reports/export/csv`, `GET /api/reports/export/pdf`, and `GET /api/reports/export/summary-pdf`.
- Added `/app/reports` to client navigation (`appNavItems`) and router (`routes.jsx`).

## Module 13 – Admin Panel (2026-11-26)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 197/197, client 233/233 passing repository-wide.
- `npm run build`: all packages pass build scripts; Vite production build bundled cleanly in 4.10s.
- Client UI: Comprehensive administration panel across 8 tabs mounted under `/admin/*`:
  - `/admin/dashboard`: Platform KPIs (Total Users, Active, Deactivated, New Registrations by period today/week/month/year/all-time), Support Tickets overview, Active Announcements count, and Real-time System Diagnostics status badge.
  - `/admin/users`: User Directory with debounced search, status filter tabs (All, Active, Deactivated), Role badges, Joined/Last login timestamps, Deactivate User Modal with mandatory reason requirement, Reactivate Account confirmation, and Self-deactivation prevention for logged-in administrator.
  - `/admin/categories`: Default Starter Categories management (Expense & Income tabs), Create / Edit Category Modal with 24-preset icon picker and color swatches, and Archive/Restore toggle.
  - `/admin/announcements`: System broadcast center with Create / Edit Modal (Title, Message body, Type `info`/`warning`/`success`, Target `all`/`active`, Expiry date), Publish / Unpublish instant toggles, and Delete confirmation.
  - `/admin/tickets`: Support Helpdesk inbox with status tabs (All, Open, In Progress, Closed), Priority filter, Category filter, Ticket Detail Drawer with full conversation thread, live status updater, and staff reply textarea with email notification trigger.
  - `/admin/logs`: Audit Log explorer with event type dropdown, date range filters, actor search, and expandable inspection modal for structured event metadata.
  - `/admin/system`: System Diagnostics dashboard showing Server Uptime (days/hours/minutes), Node.js version, Memory allocation (RSS, Heap Used, Heap Total with progress gauge), MongoDB replica set connectivity & latency, and Recurring scheduler cron status.
  - `/admin/security`: Admin credential management and session revocation.

**Decisions agreed in the plan**

- Strict Financial Privacy Invariant: Administrators are strictly restricted to identity and status metadata. Admins can never read or query users' transactions, account balances, budgets, or savings goals.
- Self-Deactivation Invariant: Administrators cannot deactivate their own account; enforced via disabled UI controls with tooltip and rejected with 400 on the API.
- Seeding Requirement: Administrator accounts cannot be created via public registration and must be provisioned via the seed script (`npm run seed:admin`).
- Audit Trail: All administrative mutations (deactivation, reactivation, category edits, announcements, ticket replies) create an immutable `ActivityLog` entry with zero tokens, passwords, or financial figures.

**Changes to earlier modules**

- Exported `./admin` from `@finscope/shared` with `ADMIN_NAV_ITEMS`, `TICKET_STATUSES`, `TICKET_STATUS_LABELS`, `TICKET_PRIORITIES`, `TICKET_CATEGORIES`, `REGISTRATION_PERIODS`, `formatTicketStatus`, `formatTicketPriority`, and `formatUptime`.
- Added `client/src/api/admin.js` implementing API communication with `/api/admin/*`.
- Added 7 administrative views in `client/src/pages/admin/`.
- Updated `client/src/routes.jsx` to route `/admin` $\rightarrow$ `/admin/dashboard` as default home and mounted all admin views under `<RequireAuth roles={['admin']} />`.
- Updated role redirects in `client/src/auth/auth.test.jsx` and `client/src/pages/auth/authPages.test.jsx` to land on `/admin/dashboard`.
- Added `client/src/pages/admin/adminPages.test.jsx` with 9 passing integration tests.

## Module 14 – Public Website (2026-11-28)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 197/197, client 241/241 passing repository-wide across all 24 suites.
- `npm run build --workspaces`: all packages pass build scripts; Vite production build bundled cleanly in 4.07s.
- Public Web Experience:
  - Landing Page (`/`): High-converting Hero section with immediate CTAs, platform capability metrics, 6 core feature highlights with visual preview pills, Zero-Knowledge privacy commitment badge, and customer testimonials.
  - About Page (`/about`): FinScope engineering story, 6 core engineering principles (Integer arithmetic, Zero-knowledge privacy, Early warning alerts, Data portability, Idempotent recurring engine, High contrast AA compliant), and modern resilient technology stack breakdown.
  - Features Page (`/features`): Deep dive into the 6 pillars (Accounts, Transactions, Budgets, Goals, Recurring, Reports) with comparison matrix against basic spreadsheets and opaque commercial banking apps.
  - Contact & Support Page (`/contact`): Interactive ticket submission form with category and priority selectors, automatic pre-fill for authenticated sessions, rate limit handling with countdown alert, instant reference code confirmation screen (`TCK-xxxxxx-xxx`), and expandable FAQ accordion.
  - Navigation & Responsive Layout: Desktop header with active links, mobile responsive slide-over drawer with backdrop blur and escape dismissal, and comprehensive 4-column footer with accessible System status indicator.

**Decisions agreed in the plan**

- Unified Support Engine: Contact tickets submitted via the public contact form feed directly into the Module 13 admin helpdesk queue with optional authenticated user linking.
- Rate Limiting Defense: Dedicated memory rate limiter (`5 requests per 15 minutes per IP`) on `POST /api/tickets` to prevent contact form abuse and spamming.
- Non-Intrusive Public Auth State: Header dynamically renders Sign In / Register buttons or an "Open App" badge depending on whether an authenticated session exists.
- Design System Cohesion: Full dark/light mode toggle integration, high-contrast accessible typography, zero external UI framework dependencies.

**Changes to earlier modules**

- Added `createOptionalAuth` middleware in `server/src/middleware/auth.js` to safely populate `req.auth` without rejecting unauthenticated visitors.
- Updated `server/src/routes/admin.routes.js` and `server/src/routes/index.js` to apply optional auth and ticket rate limiting to `POST /api/tickets`.
- Added `client/src/api/public.js` with `createContactTicket` and `getActiveAnnouncements`.
- Added public page views (`AboutPage.jsx`, `FeaturesPage.jsx`, `ContactPage.jsx`) in `client/src/pages/public/`.
- Updated `PublicLayout.jsx` with responsive desktop navigation, mobile drawer with escape/backdrop dismiss, and comprehensive 4-column footer.
- Registered `/about`, `/features`, and `/contact` in `client/src/routes.jsx`.
- Added `client/src/pages/public/publicPages.test.jsx` with 8 passing integration tests.

## Module 15 – Security Audit and E2E Testing (2026-12-03)

**Verification**

- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 197/197 (13 suites), server 395/395 (37 suites), client 246/246 (25 suites) (**838 total passing tests across 75 suites**).
- `npm run build`: shared and server module-graph checks pass; client Vite production build bundled cleanly in 3.46s.
- Security Audit & E2E Coverage:
  - `server/test/e2e/security.audit.test.js` (25 tests): Cross-tenant isolation across accounts, categories, transactions, cross-account referencing, budgets, goals, recurring rules, notifications, attachments, and GDPR export; admin privacy boundary & self-deactivation prevention; CSRF token enforcement; ticket rate limiting (5 req/15 min); regex escaping & OWASP CSV formula injection neutralization; NoSQL injection rejection; upload errors (>5 MB limits, missing file, path traversal blocking); expired JWT & `logout-all` immediate session revocation; anonymous 401 sweep across all protected endpoints.
  - `server/test/e2e/concurrency.race.test.js` (4 tests): Concurrent `Idempotency-Key` deduplication race on transaction creation; parallel bidirectional inter-account transfers preserving aggregate balance invariants; atomic budget threshold alert firing without duplicate alerts; refresh token reuse detection revoking all active sessions.
  - `server/test/e2e/userJourney.e2e.test.js` (1 test): Full user lifecycle from registration, email verification, setup wizard, accounts, categories, income/expense/transfer ledger entries, budget alerts, goal contributions, recurring rules, notifications, CSV/PDF/summary-PDF/GDPR exports, through permanent account deletion and full cascade purge verification across `USER_OWNED_MODELS`.
  - `server/test/e2e/db.failure.test.js` (2 tests): `/api/health` 503 reporting and central error classification of MongoDB disconnection errors (`MongoNotConnectedError`, `MongoServerSelectionError`, `MongoNetworkError`) into `503 DB_UNAVAILABLE`.
  - `client/src/pages/resilience.test.jsx` (5 tests): Zero-data empty-state verification across Dashboard, Budgets, Recurring Transactions, Notifications, and Categories.

**Audit findings fixed**

- **Concurrent Idempotency Race (`server/src/services/transaction.service.js`)**: Parallel duplicate `POST /api/transactions` requests sharing the same `Idempotency-Key` could race past the pre-insert lookup and hit MongoDB's unique index (`E11000`). Added `E11000` idempotency fallback recovery so concurrent duplicates return the originally created transaction cleanly with status `200`.
- **Concurrent Budget Alert Duplication (`server/src/services/budget.service.js`)**: Parallel expenses crossing a threshold concurrently could read stale `triggeredAlerts` and fire duplicate notifications. Switched threshold recording to an atomic `Budget.findOneAndUpdate` guarded by `$not: { $elemMatch: ... }` so each threshold fires strictly once.
- **Database Disconnection Error Classification (`server/src/middleware/errorHandler.js`)**: Classified Mongoose/MongoDB connection/selection errors (`MongoServerSelectionError`, `MongoNotConnectedError`, `MongoNetworkError`, `MongooseServerSelectionError`) as `503 DB_UNAVAILABLE` instead of generic `500 INTERNAL_ERROR`.
- **File Upload Error Classification (`server/src/middleware/errorHandler.js`)**: Classified `MulterError` (`LIMIT_FILE_SIZE` $\rightarrow$ `400 FILE_TOO_LARGE`, other Multer errors $\rightarrow$ `400 UPLOAD_ERROR`) so oversized receipt uploads never surface as `500 INTERNAL_ERROR`.

## Module 16 – Deployment and Documentation (2026-12-08)

**Verification**

- `npm audit --omit=dev`: **0 production vulnerabilities** (upgraded `mongoose` to `^9.13.2`, resolving `GHSA-25v4-hrwm-qj9f` and `GHSA-xfcm-rmv3-crmq`).
- `npm run lint`: Prettier clean; ESLint 0 errors, 0 warnings across all workspaces (`shared`, `server`, `client`).
- `npm test`: shared 197/197 (13 suites), server 399/399 (38 suites), client 246/246 (25 suites) (**842 total passing tests across 76 suites**).
- `npm run build`: shared and server module-graph checks pass; client Vite production build succeeds.
- `npm run verify:deploy http://localhost:5173`: All 11 live post-deploy smoke checks passed against local server + Vite proxy (`/api/health`, `/api/csrf-token`, `/api/announcements/active`, `/api/accounts` `401` guard, and 7 SPA routes).

**Deliverables**

- **Deployment Configurations**:
  - `client/vercel.json`: `/api/:path*` rewrite rule for first-party cookies over HTTPS, SPA `index.html` fallback routing, and immutable caching headers for `/assets/*`.
  - `render.yaml`: Render Web Service blueprint for `@finscope/server` (Node 24, `/api/health` check, persistent disk mount for `server/uploads`, and production env declarations).
- **Production Hardening**:
  - `server/src/seeds/admin.seed.js`: Removed `config.mongoUri` from stdout logging and enforced explicit `ADMIN_EMAIL` / `ADMIN_PASSWORD` in production.
  - `server/src/config/db.js`: Scoped custom DNS servers to `win32` so Linux/Render containers preserve native platform DNS resolution.
  - `server/.env.example`: Documented `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` seed variables.
- **Verification & Documentation**:
  - `server/test/integration/deployment.test.js` (4 tests): Verified `NODE_ENV=production` fail-safes, `HttpOnly; Secure; SameSite=None` cross-site cookies behind `TRUST_PROXY=1`, `CORS_ORIGINS` allowlist/preflight headers, and production seed credential checks.
  - `scripts/verify-deploy.mjs` (`npm run verify:deploy`): Automated post-deployment HTTP & SPA verification script.
  - `README.md` & `docs/DEPLOYMENT.md`: Full project overview, architecture diagram, feature breakdown, setup guide, env var reference, npm scripts, complete API reference, MongoDB Atlas backup setup, Render/Vercel runbook, and post-deploy verification checklist.
