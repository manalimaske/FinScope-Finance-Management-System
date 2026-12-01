# FinScope – Agent Rules

Project: FinScope, a Personal Finance Management web app (MERN).
Source of truth: @docs/SPEC.md. Progress tracker: @docs/PROGRESS.md.

## Process
1. Build ONE module per task, in SPEC order. Never start the next module until I reply "approved".
2. Before writing code, create an Implementation Plan artifact: files, schemas, indexes, endpoints, pages, tests. Wait for my approval.
3. If a requirement is unclear or conflicts, ask. Never assume or silently skip.
4. Do not change completed modules unless required. If you must, list the changes and rerun their tests.
5. After coding, verify against the Definition of Done, then create a Walkthrough artifact with test output and browser screenshots.
6. Update docs/PROGRESS.md, then stop.

## Fixed Stack (no substitutions, no extra libraries without asking)
- Monorepo: /client, /server, /docs
- Client: React 18 + Vite, JavaScript, Tailwind CSS, React Router, Axios, React Hook Form, Zod, Recharts
- Server: Node 20 LTS, Express 4, Mongoose, bcrypt, jsonwebtoken, cookie-parser, Multer, file-type, Nodemailer, node-cron, helmet, cors, express-rate-limit, zod, date-fns, date-fns-tz, pdfkit
- Database: MongoDB Atlas (replica set; required for transactions)
- Tests: Jest + Supertest + mongodb-memory-server (replica set mode) on server; Vitest + React Testing Library on client
- ESLint + Prettier on both

## Code Standards
- Server layers: routes → validators → controllers → services → models. Business logic only in services.
- Validate every request server-side with strict Zod schemas (unknown keys rejected). Mirror validation on the client.
- One central error handler. Response shape: `{ success: true, data }` or `{ success: false, error: { code, message } }`. No stack traces in production.
- Forbidden: TODOs, placeholders, mock/fake data in app code, commented-out code, hardcoded secrets or URLs, disabled lint rules, skipped or deleted tests, empty catch blocks.
- All config in .env. Keep .env.example complete.

## Money and Data
- Money is stored and computed as integer paise. Never floats. Convert only for display.
- Store dates in UTC. Compute days, months and periods in the user's timezone (date-fns-tz).
- Every user-owned document has an indexed userId. Every query filters by the authenticated user's id. Never accept userId from the client.
- Account balances are derived by aggregation from opening balance and transactions. No stored running balance.
- Any write touching more than one document uses a MongoDB transaction.

## Security
- bcrypt cost 12. Access JWT (15 min) + refresh token (7 days, rotated, stored hashed in Sessions), both in httpOnly, secure cookies.
- CSRF double-submit token on all state-changing requests.
- Rate limit auth routes. helmet on. CORS allowlist from env. `mongoose.set('sanitizeFilter', true)`.
- Uploads: jpg, png, pdf only, verified by magic bytes, max 5 MB, random filenames, stored outside public folders, served only through an authorized route.
- Admins can never read users' transactions, balances, budgets or goals.
- Never collect bank passwords, card PINs or OTPs.
- Log security events to ActivityLogs without passwords, tokens or financial values.

## UI
- Responsive from 360px. Light and dark theme.
- Every page has loading, empty and error states. Inline form errors. Accessible labels. Disable submit while pending.

## Definition of Done (all required)
1. Every SPEC requirement for the module is implemented.
2. Lint: 0 errors, 0 warnings. Client and server build successfully.
3. Tests pass: unit tests for services and calculations; integration tests for every endpoint covering success, unauthenticated (401), another user's record (404), invalid input (400) and edge cases.
4. Flow verified in the browser.
5. docs/PROGRESS.md updated with "Known issues: none".
