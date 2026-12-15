# FinScope

**See your money clearly.** FinScope is a full-stack Personal Finance Management web application built for individuals, students, professionals, and freelancers to manage accounts, track cash flow in exact integer paise, enforce budgets, forecast recurring transactions, and export audit-safe financial reports.

---

## Overview

FinScope separates responsibilities across three dedicated surfaces in one monorepo:

- **Public Website (`/`, `/about`, `/features`, `/contact`, `/status`)**: Marketing landing pages, feature comparisons, live system health status, and a rate-limited support ticket form.
- **User Application (`/app/*`, `/setup`)**: Multi-account personal ledger, budgets with multi-threshold alerts, savings goals, recurring rule automation, notifications, and CSV/PDF analytics.
- **Admin Panel (`/admin/*`)**: User moderation, starter categories, system announcements, support helpdesk, audit logs, and runtime diagnostics — strictly isolated from user financial data.

### Architecture

```mermaid
flowchart LR
  Browser["Browser (React 18 + Vite + Tailwind)"] -->|"/api/* (HTTPS + HttpOnly Cookies + CSRF)"| Vercel["Vercel CDN / Proxy Rewrite"]
  Vercel -->|"/api/*"| Render["Render Web Service (Express 4 + Node 24)"]
  Render -->|"Mongoose ODM (sanitizeFilter + ACID Tx)"| Atlas["MongoDB Atlas (Replica Set)"]
  Render -->|"SMTP (Nodemailer)"| Mail["Email Provider"]
  Render -->|"Hourly Cron"| Cron["Recurring & Reminder Jobs"]
```

---

## Features

- **Exact Integer Accounting**: All money amounts are stored and calculated in integer paise (never floating-point), formatted cleanly for `INR`, `USD`, `EUR`, `GBP`, `AED`, and `SGD`.
- **Financial Accounts (`/app/accounts`)**: Support for `Bank`, `Cash`, `Wallet`, `Credit Card`, and `Other` accounts with server-derived balances, transaction histories, and archive protection.
- **Transactions & Receipts (`/app/transactions`)**: `income`, `expense`, `transfer`, and `refund` ledger entries with `Idempotency-Key` duplicate defense, magic-byte validated receipt uploads (JPG/PNG/PDF up to 5 MB), and URL-synced search/filter/sort/pagination.
- **Dashboard (`/app/dashboard`)**: Server-aggregated KPI metrics, previous-period deltas, income vs. expense bar charts, category donut breakdown, spending trend chart, and quick-add modals.
- **Budgets & Alerts (`/app/budgets`)**: Period limits aligned to the user's `budgetStartDay` (1–28), category sub-limits, optional carry-forward, and once-per-threshold alerts (`50%`, `75%`, `90%`, `100%`, exceeded).
- **Savings Goals (`/app/goals`)**: Target tracking, non-expense goal contributions, monthly savings rate projections, and automatic completion notifications.
- **Recurring Transactions (`/app/recurring`)**: Daily, weekly, monthly, and yearly rules (month-end clamping for days 29–31), hourly cron execution with unique `(ruleId, occurrenceDate)` idempotency, and 1-day advance reminders.
- **Notifications (`/app/notifications`)**: In-app and email alerts across 8 event types including unusual spending detection ($> 2\times$ 90-day category average with $\ge 5$ prior expenses) and monthly summaries.
- **Reports & Exports (`/app/reports`)**: Period comparison summaries, print stylesheets, OWASP CSV formula-injection-safe exports, and `pdfkit` PDF statements and executive reports.
- **Security & Privacy**: `bcrypt` cost 12, short-lived `HttpOnly` JWT access cookies (15 min), rotating hashed refresh tokens (7 days idle / 30 days max) with theft reuse revocation, double-submit CSRF protection, `helmet`, `CORS` allowlist, `mongoose.set('sanitizeFilter', true)`, and atomic GDPR full export & account deletion.

---

## Tech Stack

| Workspace             | Technologies                                                                                                                                                          |
| :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`client/`**         | React 18, Vite 8, Tailwind CSS 3, React Router 7, Axios, React Hook Form, Zod, Recharts                                                                               |
| **`server/`**         | Node 24 LTS, Express 4, Mongoose 9, `bcrypt`, `jsonwebtoken`, `cookie-parser`, Multer, `file-type`, Nodemailer, `pdfkit`, `helmet`, `cors`, `express-rate-limit`, Zod |
| **`shared/`**         | Pure ES modules for money, timezone dates (`date-fns`, `date-fns-tz`), budgets, goals, recurring schedules, notifications, reports, and admin constants               |
| **Testing & Tooling** | Jest, Supertest, `mongodb-memory-server` (replica set), Vitest, React Testing Library, ESLint 9, Prettier 3                                                           |

---

## Local Setup

### Prerequisites

- **Node.js `>= 24`** (`.nvmrc` specifies `24`)
- **MongoDB Atlas** cluster (or any MongoDB replica set URI — required for ACID transactions)

### Installation & Configuration

1. **Install dependencies** across all workspaces from the repository root:

   ```bash
   npm install
   ```

2. **Configure environment files**:
   - Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `JWT_ACCESS_SECRET` (generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`).
   - Copy `client/.env.example` to `client/.env` (defaults work out of the box with Vite's `/api` proxy).

3. **Seed an admin user** (optional, for `/admin` testing):

   ```bash
   npm run seed:admin --workspace=@finscope/server
   ```

4. **Start development servers**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173/`
   - Backend API: `http://localhost:5000` (proxied at `http://localhost:5173/api`)

---

## Environment Variables

### Server (`server/.env`)

| Variable                                          |  Required   | Default       | Description                                                           |
| :------------------------------------------------ | :---------: | :------------ | :-------------------------------------------------------------------- |
| `NODE_ENV`                                        |     Yes     | `development` | `development`, `test`, or `production`                                |
| `PORT`                                            |     No      | `5000`        | HTTP listen port                                                      |
| `MONGODB_URI`                                     |     Yes     | –             | MongoDB replica set connection URI (`mongodb://` or `mongodb+srv://`) |
| `CORS_ORIGINS`                                    |     Yes     | –             | Comma-separated allowed browser origins (no trailing slash)           |
| `TRUST_PROXY`                                     |     No      | `0`           | Reverse proxy hops (`1` on Render)                                    |
| `LOG_LEVEL`                                       |     No      | `info`        | `debug`, `info`, `warn`, `error`, `silent`                            |
| `DB_MAX_RETRIES`                                  |     No      | `5`           | Initial DB retry attempts                                             |
| `DB_RETRY_BASE_MS`                                |     No      | `1000`        | Exponential backoff base delay (ms)                                   |
| `RATE_LIMIT_WINDOW_MS`                            |     No      | `900000`      | Global `/api` rate limit window (15 min)                              |
| `RATE_LIMIT_MAX`                                  |     No      | `300`         | Max requests per IP per window                                        |
| `COOKIE_SECURE`                                   |     Yes     | `true`        | `false` for local HTTP, must be `true` in production                  |
| `COOKIE_SAMESITE`                                 |     No      | `lax`         | `strict`, `lax`, or `none` (`none` requires `COOKIE_SECURE=true`)     |
| `APP_URL`                                         |     Yes     | –             | Public frontend origin used in email links                            |
| `JWT_ACCESS_SECRET`                               |     Yes     | –             | Signing secret ($\ge 32$ chars)                                       |
| `BCRYPT_COST`                                     |     No      | `12`          | Password hash work factor ($\ge 12$ outside tests)                    |
| `REQUIRE_EMAIL_VERIFICATION`                      |     No      | `true`        | Require email token confirmation before login                         |
| `MAIL_TRANSPORT`                                  |     No      | `smtp`        | `smtp` or `console` (`console` forbidden in production)               |
| `MAIL_FROM`                                       |     Yes     | –             | Email sender header                                                   |
| `SMTP_HOST` / `PORT` / `SECURE` / `USER` / `PASS` | When `smtp` | –             | SMTP server credentials                                               |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME`   |  Seed only  | –             | Used by `seed:admin` (required in production)                         |

### Client (`client/.env`)

| Variable               | Required | Default                 | Description                                 |
| :--------------------- | :------: | :---------------------- | :------------------------------------------ |
| `VITE_API_BASE_URL`    |   Yes    | `/api`                  | API base path used by Axios                 |
| `DEV_API_PROXY_TARGET` | Dev only | `http://localhost:5000` | Vite proxy target for `/api` in development |

---

## NPM Scripts

| Command                                           | Scope          | Description                                                                    |
| :------------------------------------------------ | :------------- | :----------------------------------------------------------------------------- |
| `npm run dev`                                     | Root           | Runs API server and Vite dev client concurrently                               |
| `npm test`                                        | All workspaces | Runs Jest (`shared`, `server`) and Vitest (`client`) suites                    |
| `npm run lint`                                    | All workspaces | Checks Prettier formatting + ESLint (`--max-warnings 0`)                       |
| `npm run format`                                  | Root           | Formats all matching files with Prettier                                       |
| `npm run build`                                   | All workspaces | Validates module graphs (`shared`, `server`) and builds Vite bundle (`client`) |
| `npm run seed:admin --workspace=@finscope/server` | Server         | Creates or updates the administrator user                                      |
| `npm run verify:deploy <url>`                     | Root           | Runs post-deployment HTTP & SPA smoke checks against a live URL                |

---

## API Reference

All endpoints are mounted under `/api` and return `{ success: true, data }` or `{ success: false, error: { code, message } }`. Mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) require an `X-CSRF-Token` header paired with the `fs_csrf` cookie.

<details>
<summary><strong>System, Auth & Setup</strong></summary>

| Method   | Endpoint                        | Auth       | Description                                                         |
| :------- | :------------------------------ | :--------- | :------------------------------------------------------------------ |
| `GET`    | `/api/health`                   | Public     | Server & MongoDB connection health check (`503` if disconnected)    |
| `GET`    | `/api/csrf-token`               | Public     | Issues `fs_csrf` cookie and returns `{ csrfToken }`                 |
| `POST`   | `/api/auth/register`            | Public     | Registers unverified account (rate-limited)                         |
| `POST`   | `/api/auth/verify-email`        | Public     | Verifies account with email token                                   |
| `POST`   | `/api/auth/resend-verification` | Public     | Resends verification email (rate-limited)                           |
| `POST`   | `/api/auth/login`               | Public     | Signs in & sets `HttpOnly` `fs_at` and `fs_rt` cookies              |
| `POST`   | `/api/auth/refresh`             | Cookie     | Rotates refresh token & issues fresh access cookie                  |
| `POST`   | `/api/auth/logout`              | Cookie     | Revokes current session & clears auth cookies                       |
| `POST`   | `/api/auth/forgot-password`     | Public     | Sends reset email if account exists (rate-limited)                  |
| `POST`   | `/api/auth/reset-password`      | Public     | Resets password & revokes all sessions                              |
| `GET`    | `/api/auth/me`                  | User/Admin | Returns current authenticated user                                  |
| `POST`   | `/api/auth/logout-all`          | User/Admin | Revokes all active sessions                                         |
| `POST`   | `/api/auth/change-password`     | User/Admin | Updates password & revokes other sessions                           |
| `POST`   | `/api/auth/deactivate`          | User       | Self-deactivates account                                            |
| `DELETE` | `/api/auth/account`             | User       | Permanently deletes user & all owned data in one transaction        |
| `POST`   | `/api/setup`                    | User       | Saves onboarding preferences, default categories, and first account |
| `POST`   | `/api/setup/skip`               | User       | Marks setup wizard skipped                                          |

</details>

<details>
<summary><strong>Profile, Accounts, Categories & Transactions</strong></summary>

| Method                     | Endpoint                                      | Auth | Description                                                          |
| :------------------------- | :-------------------------------------------- | :--- | :------------------------------------------------------------------- |
| `GET` / `PATCH`            | `/api/profile`                                | User | View or update user profile & preferences                            |
| `POST` / `DELETE`          | `/api/profile/avatar`                         | User | Upload (JPG/PNG $\le$ 5 MB) or delete avatar                         |
| `GET`                      | `/api/profile/avatar/:filename`               | User | Stream authorized avatar file                                        |
| `POST`                     | `/api/profile/change-email`                   | User | Initiate email address change                                        |
| `POST`                     | `/api/profile/confirm-email`                  | User | Confirm email address change token                                   |
| `GET`                      | `/api/profile/export`                         | User | Download complete GDPR user data export (JSON)                       |
| `GET` / `POST`             | `/api/accounts`                               | User | List accounts (with derived balances) or create account              |
| `GET` / `PATCH` / `DELETE` | `/api/accounts/:id`                           | User | Account details/history, edit, or delete (unused only)               |
| `PATCH`                    | `/api/accounts/:id/archive` \| `/unarchive`   | User | Archive or restore account                                           |
| `GET` / `POST`             | `/api/categories`                             | User | List or create income/expense categories                             |
| `GET`                      | `/api/categories/totals`                      | User | Aggregated spending/income per category                              |
| `GET` / `PATCH` / `DELETE` | `/api/categories/:id`                         | User | Category details, edit, or delete (unused only)                      |
| `PATCH`                    | `/api/categories/:id/archive` \| `/unarchive` | User | Archive or restore category                                          |
| `GET` / `POST`             | `/api/transactions`                           | User | Filter/search/paginate ledger or create (`Idempotency-Key` required) |
| `GET` / `PATCH` / `DELETE` | `/api/transactions/:id`                       | User | Get, update, or delete transaction                                   |
| `POST`                     | `/api/transactions/attachments`               | User | Upload receipt (`JPG`/`PNG`/`PDF` $\le$ 5 MB)                        |
| `GET` / `DELETE`           | `/api/transactions/attachments/:id`           | User | Stream or delete receipt attachment                                  |

</details>

<details>
<summary><strong>Dashboard, Budgets, Goals, Recurring, Notifications & Reports</strong></summary>

| Method                             | Endpoint                            | Auth | Description                                                      |
| :--------------------------------- | :---------------------------------- | :--- | :--------------------------------------------------------------- |
| `GET`                              | `/api/dashboard`                    | User | Aggregated KPIs, period comparisons, charts, and recent activity |
| `GET`                              | `/api/budgets/current`              | User | Active budget & real-time utilization metrics                    |
| `GET` / `POST`                     | `/api/budgets`                      | User | Budget history list or create period budget                      |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/budgets/:id`                  | User | View, update, or delete budget                                   |
| `GET`                              | `/api/goals/summary`                | User | Overall savings summary across goals                             |
| `GET` / `POST`                     | `/api/goals`                        | User | List or create savings goals                                     |
| `GET` / `PUT` / `DELETE`           | `/api/goals/:id`                    | User | Goal details, update, or delete                                  |
| `PATCH`                            | `/api/goals/:id/status`             | User | Change goal status (`active`, `paused`, `completed`, `archived`) |
| `GET` / `POST`                     | `/api/goals/:id/contributions`      | User | List or add goal contributions                                   |
| `PUT` / `DELETE`                   | `/api/goals/:id/contributions/:cid` | User | Update or delete goal contribution                               |
| `GET`                              | `/api/recurring/upcoming`           | User | Computed upcoming occurrences forecast                           |
| `GET` / `POST`                     | `/api/recurring`                    | User | List or create recurring rules                                   |
| `GET` / `PUT` / `DELETE`           | `/api/recurring/:id`                | User | Get, edit future occurrences, or delete rule                     |
| `PATCH`                            | `/api/recurring/:id/status`         | User | Pause, resume, or cancel rule                                    |
| `POST`                             | `/api/recurring/process`            | User | Manually trigger due recurring rule processing                   |
| `GET`                              | `/api/notifications`                | User | Paginated notification feed                                      |
| `GET`                              | `/api/notifications/unread-count`   | User | Unread counter for header bell                                   |
| `GET` / `PUT`                      | `/api/notifications/preferences`    | User | Read or update in-app/email channel preferences                  |
| `POST`                             | `/api/notifications/read-all`       | User | Mark all notifications read                                      |
| `DELETE`                           | `/api/notifications/read`           | User | Delete all read notifications                                    |
| `PATCH` / `DELETE`                 | `/api/notifications/:id(/read)`     | User | Mark single notification read or delete                          |
| `GET`                              | `/api/reports`                      | User | Comprehensive financial analytics for date range/preset          |
| `GET`                              | `/api/reports/export/csv`           | User | OWASP-sanitized CSV transaction download                         |
| `GET`                              | `/api/reports/export/pdf`           | User | Statement PDF download                                           |
| `GET`                              | `/api/reports/export/summary-pdf`   | User | Executive summary report PDF download                            |

</details>

<details>
<summary><strong>Public Announcements, Support Tickets & Admin Endpoints</strong></summary>

| Method           | Endpoint                                               | Auth     | Description                                                   |
| :--------------- | :----------------------------------------------------- | :------- | :------------------------------------------------------------ |
| `GET`            | `/api/announcements/active`                            | Public   | Active published system announcements                         |
| `POST`           | `/api/tickets`                                         | Optional | Submit support/contact ticket (rate-limited: 5 / 15 min / IP) |
| `GET`            | `/api/admin/dashboard`                                 | Admin    | Platform user registration velocity, tickets, & status KPIs   |
| `GET`            | `/api/admin/users`                                     | Admin    | Paginated user directory search & filter                      |
| `POST`           | `/api/admin/users/:id/deactivate` \| `/reactivate`     | Admin    | Deactivate (non-self) or reactivate user account              |
| `GET` / `POST`   | `/api/admin/categories`                                | Admin    | List or create default starter categories                     |
| `PUT` / `PATCH`  | `/api/admin/categories/:id(/archive)`                  | Admin    | Update or archive default category                            |
| `GET` / `POST`   | `/api/admin/announcements`                             | Admin    | List or create system announcements                           |
| `PUT` / `DELETE` | `/api/admin/announcements/:id`                         | Admin    | Update or delete announcement                                 |
| `POST`           | `/api/admin/announcements/:id/publish` \| `/unpublish` | Admin    | Publish or unpublish announcement                             |
| `GET`            | `/api/admin/tickets` & `/api/admin/tickets/:id`        | Admin    | Support helpdesk list & conversation thread                   |
| `POST` / `PATCH` | `/api/admin/tickets/:id/reply` \| `/status`            | Admin    | Reply to ticket (sends email) or update ticket status         |
| `GET`            | `/api/admin/logs`                                      | Admin    | Filterable security & audit log explorer                      |
| `GET`            | `/api/admin/system/health`                             | Admin    | Uptime, memory, MongoDB connectivity, & cron run status       |

</details>

---

## Visual Design & Deployment

- **Color Palette & Theme System**: WCAG AA compliant day/night themes defined in [`docs/design/palette.jpg`](docs/design/palette.jpg) (Deep Teal `#114C5A`, Gold `#FFC801`, Warm Amber `#FF9932`, plus theme-aware semantic surfaces).
- **Production Deployment**: See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for full MongoDB Atlas, Render, and Vercel deployment instructions and post-deploy verification checklists.
