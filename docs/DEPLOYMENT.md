# FinScope – Production Deployment Guide

This guide covers deploying FinScope across **MongoDB Atlas** (database), **Render** (Express API + recurring cron worker), and **Vercel** (React + Vite SPA).

---

## Architecture Overview

- **Recommended Cookie Topology (First-Party Proxy)**:
  - **Vercel** serves the React SPA from `https://<your-app>.vercel.app` and rewrites `/api/:path*` via [`vercel.json`](../vercel.json) to your Render API (`https://<your-api>.onrender.com/api/:path*`).
  - Because the browser talks only to `<your-app>.vercel.app`, `fs_at`, `fs_rt`, and `fs_csrf` cookies remain **first-party** (`COOKIE_SAMESITE=lax`, `COOKIE_SECURE=true`), and `helmet`'s `Cross-Origin-Resource-Policy: same-origin` works seamlessly for uploaded avatars and receipt images.
- **Alternative Cross-Site Topology**:
  - If you point `VITE_API_BASE_URL` directly to `https://<your-api>.onrender.com/api` without the Vercel rewrite, you **must** set `COOKIE_SAMESITE=none`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, and add `https://<your-app>.vercel.app` to `CORS_ORIGINS`.

---

## 1. Database: MongoDB Atlas

FinScope requires a **MongoDB Replica Set** for multi-document ACID transactions (account transfers, cascade account deletion, setup seeding, and idempotent recurring generation). Every MongoDB Atlas cluster (`M0` free tier or dedicated tiers) runs as a replica set.

1. Create a production cluster and database (e.g., `finscope_prod`) in MongoDB Atlas.
2. Create a least-privilege database user (`readWrite` on `finscope_prod`).
3. **Backups**:
   - On **M10+** dedicated clusters, enable **Continuous Cloud Backup** with daily snapshots and point-in-time recovery.
   - On **M0** sandbox clusters, schedule periodic automated exports using `mongodump` or users' GDPR export (`/api/profile/export`).
4. **Network Access**: Add your Render outbound static IPs (or `0.0.0.0/0` if using dynamic Render egress with TLS + strong SCRAM-SHA-256 credentials).
5. Copy your SRV connection string (`mongodb+srv://<user>:<password>@<cluster-host>/finscope_prod?retryWrites=true&w=majority`).

---

## 2. Backend API: Render

Use the repository's [`render.yaml`](../render.yaml) Blueprint (or configure a Web Service manually):

1. **Service Settings**:
   - **Runtime**: Node (`24.x` via [`.nvmrc`](../.nvmrc))
   - **Build Command**: `npm ci`
   - **Start Command**: `npm run start --workspace=@finscope/server`
   - **Health Check Path**: `/api/health`
   - **Persistent Disk**: Mount a Render Disk at `/opt/render/project/src/server/uploads` (`1 GB+`) so uploaded avatars and receipt attachments survive redeploys and restarts.
2. **Required Production Environment Variables**:

   | Variable                                          | Value / Example                      | Notes                                                                                          |
   | :------------------------------------------------ | :----------------------------------- | :--------------------------------------------------------------------------------------------- |
   | `NODE_ENV`                                        | `production`                         | Enforces strict security checks                                                                |
   | `PORT`                                            | `10000`                              | Assigned by Render                                                                             |
   | `TRUST_PROXY`                                     | `1`                                  | Required behind Render's reverse proxy for rate limiting & `Secure` cookies                    |
   | `MONGODB_URI`                                     | `mongodb+srv://...`                  | Production Atlas replica set URI                                                               |
   | `JWT_ACCESS_SECRET`                               | `48-byte random base64url`           | Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
   | `BCRYPT_COST`                                     | `12`                                 | Minimum enforced in production                                                                 |
   | `CORS_ORIGINS`                                    | `https://your-app.vercel.app`        | Comma-separated, no trailing slash                                                             |
   | `APP_URL`                                         | `https://your-app.vercel.app`        | Used in verification & reset email links                                                       |
   | `COOKIE_SECURE`                                   | `true`                               | Mandatory in production                                                                        |
   | `COOKIE_SAMESITE`                                 | `lax` (`none` if cross-site)         | `lax` with Vercel `/api` rewrite; `none` for direct cross-origin API calls                     |
   | `REQUIRE_EMAIL_VERIFICATION`                      | `true`                               | Requires SMTP delivery                                                                         |
   | `MAIL_TRANSPORT`                                  | `smtp`                               | `console` is rejected in production                                                            |
   | `MAIL_FROM`                                       | `FinScope <no-reply@yourdomain.com>` | Verified sender identity                                                                       |
   | `SMTP_HOST` / `PORT` / `SECURE` / `USER` / `PASS` | Your SMTP credentials                | e.g., Resend, Postmark, SendGrid, SES                                                          |

3. **Seed the Initial Administrator Account**:
   Open a **Render Shell** for the API service (after setting `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` temporarily in env or inline) and run:
   ```bash
   ADMIN_EMAIL="admin@yourdomain.com" ADMIN_PASSWORD="StrongUniquePassword!2026" npm run seed:admin --workspace=@finscope/server
   ```

---

## 3. Frontend Client: Vercel

1. Update [`vercel.json`](../vercel.json) (repo root) so the `/api/:path*` rewrite points to your actual Render service hostname:
   ```json
   {
     "source": "/api/:path*",
     "destination": "https://<your-render-service>.onrender.com/api/:path*"
   }
   ```
2. Import the repository into **Vercel** and keep the **Root Directory** as the repo root
   (`./`). The npm workspaces need the whole repo, and `vercel.json` already sets the
   build command (`npm run build --workspace=@finscope/client`) and output directory
   (`client/dist`), so leave those fields on their defaults.
3. Set Vercel Environment Variables:
   - `VITE_API_BASE_URL=/api`
4. Deploy and confirm HTTPS is active on your custom domain or `*.vercel.app` domain.

---

## 4. Post-Deployment Verification

### Automated Smoke Check

Run the post-deploy verification script from any machine with Node 24+:

```bash
npm run verify:deploy https://your-app.vercel.app
```

This validates `/api/health` (`db: "connected"`), `/api/csrf-token` cookie issuance, `/api/announcements/active`, `/api/accounts` (`401 UNAUTHENTICATED`), and HTTP `200` across all public SPA routes.

### Manual Main-Flow Checklist

- [ ] **System Status**: Visit `/status` and confirm `Database connected`.
- [ ] **Registration & Email Verification**: Register a new account, verify the emailed `#token=` link arrives via SMTP, and confirm redirect to `/login`.
- [ ] **Auth Cookies & Refresh**: Sign in; verify `document.cookie` is empty (`HttpOnly` cookies active), reload the page to confirm session persistence, and sign out.
- [ ] **Initial Setup & Ledger**: Complete `/setup` wizard, create a second account, record income/expense/transfer transactions, and upload a receipt attachment.
- [ ] **Budgets, Goals & Recurring**: Create a budget (verify threshold alert notification), contribute to a savings goal, and create a recurring rule.
- [ ] **Reports & Exports**: Download CSV, Statement PDF, Summary PDF, and GDPR JSON export (`/api/profile/export`).
- [ ] **Public Contact Form**: Submit a test support inquiry on `/contact` and confirm ticket ID generation (`TCK-...`).
- [ ] **Admin Panel**: Sign in as seeded admin at `/admin/dashboard`, inspect the submitted ticket, test an announcement, and confirm financial endpoints remain isolated.
- [ ] **Account Deletion**: Test permanent deletion on a disposable test user and verify login is rejected afterward.
