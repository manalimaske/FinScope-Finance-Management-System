import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';

const PILLARS = [
  {
    badge: 'Accounts',
    title: 'Multi-Account Unified Balance Hub',
    description:
      'Manage multiple financial repositories in one view. FinScope computes your real-time net worth strictly from immutable transaction histories rather than unverified user overrides.',
    points: [
      'Support for Bank Accounts, Cash on Hand, Digital Wallets, and Credit Cards.',
      'Positive and negative credit card balances handled with mathematical rigor.',
      'Archive inactive accounts without breaking past ledger transaction integrity.',
      'Individual account statement breakdown and audit history.',
    ],
    icon: (
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
        />
      </svg>
    ),
  },
  {
    badge: 'Transactions',
    title: 'Smart Categorization & Inflow Tracking',
    description:
      'Log expenses and income in seconds. Organize every transaction into intuitive categories, attach receipts or invoices, and filter across any combination of criteria.',
    points: [
      'Comprehensive default categories plus personal custom categories with color palettes.',
      'Safe attachment upload for receipts with magic-byte file validation.',
      'Real-time filter and instant search across descriptions, categories, and date spans.',
      'Split-second keyboard shortcuts and responsive mobile recording.',
    ],
    icon: (
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M7.5 14.25v2.25m3-4.5v4.5m3-6.75v6.75m3-9v9M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z"
        />
      </svg>
    ),
  },
  {
    badge: 'Budgets',
    title: 'Proactive Multi-Threshold Budgeting',
    description:
      'Set proactive spending caps per category and receive actionable notifications before budgets run dry. No more surprise overdrafts or end-of-month panic.',
    points: [
      'Configurable monthly budget caps with custom cycle start days (1st to 28th).',
      'Progressive warning alerts at 50%, 75%, 90%, and 100% threshold milestones.',
      'Visual progress indicators color-coded from green to warning and critical overages.',
      'Period-over-period budget performance insights to optimize future limits.',
    ],
    icon: (
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
  {
    badge: 'Goals',
    title: 'Milestone-Driven Savings Goals',
    description:
      'Turn abstract aspirations into tangible financial milestones. Track emergency funds, vacation savings, or down payments with real-time target projection.',
    points: [
      'Define target amounts and completion deadlines.',
      'Auto-calculated remaining amount, percent complete, and required monthly contributions.',
      'Allocate funds directly from your accounts with ledger verification.',
      'Milestone celebrations and status notifications upon goal fulfillment.',
    ],
    icon: (
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 3v1.5M3 21v-6m0 0l2.77-.693a9 9 0 016.208.682l.108.054a9 9 0 006.086.71l3.114-.732a48.524 48.524 0 01-.005-10.499l-3.11.732a9 9 0 01-6.085-.711l-.108-.054a9 9 0 00-6.208-.682L3 4.5M3 15V4.5"
        />
      </svg>
    ),
  },
  {
    badge: 'Recurring',
    title: 'Idempotent Recurring Engine',
    description:
      'Automate your salary deposits, rent payments, cloud subscriptions, and utility bills. FinScope executes recurring rules on an hourly cron schedule with zero duplicate risk.',
    points: [
      'Flexible frequency options: Daily, Weekly, Monthly, and Yearly schedules.',
      'End-of-month calendar handling (days 29–31 automatically map to the month’s final day).',
      'Idempotent transaction generation protected by compound unique database indexes.',
      'Pause, resume, or cancel rules at any time without altering past ledger history.',
    ],
    icon: (
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
        />
      </svg>
    ),
  },
  {
    badge: 'Reports',
    title: 'Audit-Ready Reports & Exports',
    description:
      'Gain deep visual clarity into cash flow dynamics. Export publication-quality PDF statements or formula-escaped CSV files for your accountant or tax filings.',
    points: [
      'Interactive income vs expense bar charts and category distribution breakdowns.',
      'Pre-configured monthly, quarterly, and yearly reporting windows or custom date ranges.',
      'Clean PDF financial statements generated server-side via PDFKit.',
      'Formula injection-safe CSV exports with sanitization for spreadsheet programs.',
    ],
    icon: (
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
        />
      </svg>
    ),
  },
];

export default function FeaturesPage() {
  useEffect(() => {
    document.title = 'Features & Platform Capabilities · FinScope';
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      {/* Hero Header */}
      <div className="max-w-3xl space-y-4">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          Platform Architecture
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-heading sm:text-5xl">
          Everything required to master your personal economy.
        </h1>
        <p className="text-lg text-text-muted leading-relaxed">
          FinScope integrates six interconnected pillars of personal finance into an intuitive,
          distraction-free interface built for speed and clarity.
        </p>
      </div>

      {/* 6 Pillars Detailed Grid */}
      <div className="mt-16 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {PILLARS.map((pillar) => (
          <div
            key={pillar.title}
            className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-sm transition-all hover:border-primary/40 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {pillar.badge}
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted text-primary">
                  {pillar.icon}
                </div>
              </div>
              <h2 className="mt-4 text-xl font-bold text-heading">{pillar.title}</h2>
              <p className="mt-2 text-sm text-text-muted leading-relaxed">{pillar.description}</p>

              <ul className="mt-6 space-y-2 border-t border-border pt-4 text-xs text-text">
                {pillar.points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <svg
                      className="h-4 w-4 shrink-0 text-income"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4.5 12.75l6 6 9-13.5"
                      />
                    </svg>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* Comparison Section */}
      <section
        aria-labelledby="comparison-heading"
        className="mt-20 rounded-2xl border border-border bg-surface p-8 shadow-sm lg:p-12"
      >
        <h2
          id="comparison-heading"
          className="text-2xl font-bold tracking-tight text-heading sm:text-3xl"
        >
          How FinScope Compares
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-text-muted leading-relaxed">
          Traditional finance apps trade your personal telemetry for ad revenues or force you into
          fragile spreadsheets. FinScope offers the gold standard.
        </p>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wider text-text-muted">
              <tr>
                <th className="py-3 px-4">Feature</th>
                <th className="py-3 px-4 text-primary font-bold">FinScope</th>
                <th className="py-3 px-4">Spreadsheets</th>
                <th className="py-3 px-4">Commercial Apps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              <tr>
                <td className="py-3.5 px-4 font-medium">Integer Precision Math</td>
                <td className="py-3.5 px-4 font-semibold text-income">
                  &check; Native Paise/Cents
                </td>
                <td className="py-3.5 px-4 text-text-muted">&cross; Float Rounding Drift</td>
                <td className="py-3.5 px-4 text-text-muted">Varies</td>
              </tr>
              <tr>
                <td className="py-3.5 px-4 font-medium">Privacy & Ad Tracking</td>
                <td className="py-3.5 px-4 font-semibold text-income">&check; Zero Ad Trackers</td>
                <td className="py-3.5 px-4 text-income">&check; Self-Managed</td>
                <td className="py-3.5 px-4 text-expense">&cross; Data Brokering</td>
              </tr>
              <tr>
                <td className="py-3.5 px-4 font-medium">Early Budget Overdraft Alerts</td>
                <td className="py-3.5 px-4 font-semibold text-income">
                  &check; 50/75/90/100% Tiers
                </td>
                <td className="py-3.5 px-4 text-text-muted">&cross; Manual Check Only</td>
                <td className="py-3.5 px-4 text-text-muted">&cross; Post-Facto Warning</td>
              </tr>
              <tr>
                <td className="py-3.5 px-4 font-medium">Automated Recurring Engine</td>
                <td className="py-3.5 px-4 font-semibold text-income">
                  &check; Hourly Idempotent Cron
                </td>
                <td className="py-3.5 px-4 text-text-muted">&cross; None</td>
                <td className="py-3.5 px-4 text-income">&check; Available</td>
              </tr>
              <tr>
                <td className="py-3.5 px-4 font-medium">Data Portability (JSON/PDF/CSV)</td>
                <td className="py-3.5 px-4 font-semibold text-income">
                  &check; Instant 1-Click Export
                </td>
                <td className="py-3.5 px-4 text-income">&check; Native Files</td>
                <td className="py-3.5 px-4 text-expense">&cross; Proprietary Lock-in</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CTA Footer */}
      <div className="mt-16 text-center">
        <h2 className="text-2xl font-bold text-heading sm:text-3xl">
          Ready to experience clarity?
        </h2>
        <p className="mt-2 text-sm text-text-muted">
          Start tracking your income, expenses, and savings goals in minutes.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/register">
            <Button size="lg" variant="primary">
              Create Free Account
            </Button>
          </Link>
          <Link to="/contact">
            <Button size="lg" variant="secondary">
              Contact Support
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
