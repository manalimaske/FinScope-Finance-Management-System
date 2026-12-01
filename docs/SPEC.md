# FinScope – Specification

Personal Finance Management web app. Users: students, professionals, freelancers.
Three areas: Public Website, User App, Admin Panel. No bank integration in v1. One currency per user.

---

## Module 0 – Foundation
- Monorepo /client, /server, /docs with ESLint, Prettier, scripts: dev, lint, test, build.
- Express app: helmet, cors (env allowlist), cookie-parser, JSON limit 1 MB, central error handler, 404 handler, `/api/health`.
- Mongoose connection with retry and graceful shutdown. `sanitizeFilter` on.
- Shared utilities: money (paise ⇄ display), timezone date helpers, Zod validate middleware, async handler, response helpers.
- Client: Vite + Tailwind + Router, Axios instance (withCredentials, CSRF header, 401 → refresh → retry once), layout shells for Public, App, Admin, theme provider.
- Test setup on both sides with one passing test each.
- Done when: `npm run dev` runs both apps and `/api/health` reports DB connected.

## Module 1 – Authentication
- Register (name, email, password ≥ 8 chars with letter and number). Email unique, case-insensitive.
- Email verification link (token hashed, 24 h expiry). Unverified users cannot log in. Resend link.
- Login, logout, refresh with rotation. Reuse of an old refresh token revokes all sessions.
- Forgot password (same response whether email exists or not), reset (token hashed, 1 h expiry, revokes all sessions).
- Change password (requires current password).
- Logout from all sessions.
- Roles: user, admin. Middleware: requireAuth, requireRole.
- Rate limit: login 5 per 15 min per IP + email; forgot password 3 per hour.
- Self-deactivation (reversible on next login with confirmation). Admin deactivation blocks login.
- Permanent deletion (password required) removes all of the user's data in one transaction.
- Client pages: Register, Login, Verify Email, Forgot Password, Reset Password. Protected and role routes.
- Data: Users, Sessions, ActivityLogs (login, logout, failed login, password change).

## Module 2 – Profile, Preferences and Initial Setup
- Setup wizard after first login (skippable, resumable): currency, timezone, monthly income, budget start day (1–28), reporting period, notification preferences, first account with opening balance.
- Default categories copied to the user on setup.
- Profile: view and edit name, profile picture upload, view created date.
- Change email: verification sent to the new address; switch only after confirmation.
- Currency change allowed only when the user has no transactions.
- Theme: light, dark, system.
- Data export: JSON of all user data.
- Data: extend Users with preferences and setupCompleted.

## Module 3 – Financial Accounts
- Create account: name (unique per user), type (Bank, Cash, Wallet, Credit Card, Other), opening balance (credit card may be negative).
- Edit name and type. Opening balance editable only if the account has no transactions.
- List with derived balances. Account detail with its transaction history.
- Archive and unarchive. Archived accounts cannot receive new transactions.
- Delete only when the account has no transactions; otherwise archive.
- Data: Accounts.

## Module 4 – Categories
- Types: income, expense.
- Seeded defaults (expense: Food, Transport, Rent, Utilities, Shopping, Health, Education, Entertainment, Other; income: Salary, Freelance, Business, Gift, Interest, Other).
- Create, edit with name, icon, colour. Unique (userId, type, lowercase name).
- Archive instead of delete when used; delete allowed if unused.
- Category totals for a date range.
- Data: Categories.

## Module 5 – Transactions
- Types: income, expense, transfer, refund.
- Fields: type, amount (integer paise > 0), accountId, toAccountId (transfer only, different from accountId), categoryId (income/expense/refund; refund uses an expense category), date, description (≤ 200), notes (≤ 1000), attachments (≤ 3), optional refundOf.
- Create, edit, delete. Edit and delete immediately reflect in balances, totals and budgets.
- Idempotency-Key header required on create; repeated key returns the original result.
- Transfers: no category; excluded from income and expense totals; combined balance unchanged.
- Refunds: inflow to account; reduce spending in their category; excluded from income totals.
- Future-dated entries are not allowed here (scheduled entries belong to Module 10).
- Receipt upload, view, delete (authorized route).
- Client: add/edit modal from anywhere, transaction list page.
- Data: Transactions, Attachments. Indexes: (userId, date), (userId, accountId), (userId, categoryId).

## Module 6 – Search, Filters and History
- Search description (case-insensitive, escaped regex).
- Filters: type, account, category, amount min/max, date range. Combinable.
- Sort: date or amount, ascending or descending.
- Pagination (page, limit ≤ 100) with total count.
- Filters stored in the URL query string. Clear filters. Empty-result state.

## Module 7 – Dashboard
- Period selector (this month, last month, custom).
- Cards: total balance, income, expenses, net cash flow (income − expenses), savings progress, budget utilization.
- Charts: income vs expense by month, expense by category, monthly spending trend, comparison with previous period.
- Widgets: recent 5 transactions, quick add buttons. Budget, goal and recurring widgets render once those modules exist.
- All figures computed server-side by aggregation.

## Module 8 – Budgets
- One budget per period (period from user's budget start day). Overlaps rejected.
- Overall limit and optional category limits (category limits sum ≤ overall limit).
- Spent = expenses − refunds in the period. Remaining = limit − spent. Utilization = spent ÷ limit × 100.
- Alerts at 50, 75, 90, 100 % and when exceeded; each fires once per budget per category. Recalculated on transaction create, edit and delete.
- Optional carry-forward per category: unused amount added to the next period's limit.
- History list and planned vs actual comparison.
- Data: Budgets.

## Module 9 – Savings Goals
- Create: name, target amount, target date (future), initial saved amount.
- Contributions: add, edit, delete (amount > 0, date). Contributions are tracking records, not transactions, and never count as expenses.
- Progress = saved ÷ target × 100. Remaining = target − saved. Required monthly = remaining ÷ months left (minimum 1).
- Status: active, paused, completed (auto when saved ≥ target), archived.
- Completion notification fires once.
- Data: SavingsGoals, GoalContributions.

## Module 10 – Recurring Transactions
- Rule: transaction template (income or expense), frequency (daily, weekly, monthly, yearly), start date, optional end date.
- Edit (applies to future occurrences only), pause, resume, cancel.
- Cron runs hourly: creates every due occurrence up to now in the user's timezone, inside a transaction.
- Unique index (ruleId, occurrenceDate) guarantees no duplicates, even if cron runs twice or concurrently.
- Day 29–31 in shorter months falls on the last day of the month.
- Upcoming occurrences are computed from the rule (not stored). Generated occurrences are normal transactions linked by recurringRuleId.
- Reminder notification 1 day before each occurrence.
- Data: RecurringRules.

## Module 11 – Notifications
- Types: budget threshold, budget exceeded, upcoming income, upcoming expense, goal completed, unusual spending, monthly summary, announcement.
- Unusual spending: expense > 2× the user's 90-day average in that category, with at least 5 prior expenses there.
- Monthly summary generated on day 1 for the previous period.
- In-app list with unread count, mark one or all read, delete.
- Preferences per type for in-app and email. Email via Nodemailer (SMTP from env).
- Data: Notifications.

## Module 12 – Reports and Exports
- Reports for any date range: income, expense, by category, by income source, account balances, savings, budget performance, cash flow, highest spending category and month, period comparison.
- Monthly and yearly presets.
- PDF export (pdfkit), CSV export of filtered transactions (escape formula characters = + - @), print-friendly view.
- Report totals must equal the sum of the underlying transactions.

## Module 13 – Admin Panel
- Admin accounts created by seed script only (no public admin signup).
- Dashboard: total users, active, deactivated, new registrations by period.
- Users: search, view basic info (name, email, status, created date, last login), deactivate with reason, reactivate. Admin cannot deactivate self.
- Default categories: create, edit, archive.
- Announcements: create, edit, publish, unpublish (shown to users as notifications and banner).
- Support tickets: list, view, reply, change status (open, in progress, closed).
- Activity and error logs: view, filter by date and type.
- System health: API uptime, DB status, cron last run.
- Every admin action logged. No access to any user financial data.
- Data: SupportTickets, Announcements, ActivityLogs.

## Module 14 – Public Website
- Pages: Home, About, Features, Contact & Support, links to Register and Login.
- Contact form (rate limited) creates a support ticket.
- Responsive, SEO title and meta per page.

## Module 15 – Security Audit and E2E Testing
- Re-check every rule in the security section against every endpoint.
- Tests for concurrent requests (duplicate creates, simultaneous transfers), expired sessions, empty datasets, upload errors, DB failure handling.
- Fix all findings. Full test suite green.

## Module 16 – Deployment and Documentation
- Client on Vercel, server on Render, DB on MongoDB Atlas with backups.
- Production env vars, CORS, HTTPS, cookie settings verified for cross-site deployment.
- Post-deploy check of every main flow.
- README: overview, features, setup, env vars, scripts, API reference, screenshots.
