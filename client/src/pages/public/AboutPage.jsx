import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';

export default function AboutPage() {
  useEffect(() => {
    document.title = 'About FinScope · Financial Clarity & Privacy';
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      {/* Hero / Mission */}
      <div className="max-w-3xl space-y-4">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          Our Mission
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-heading sm:text-5xl">
          Empowering personal financial sovereignty.
        </h1>
        <p className="text-lg text-text-muted leading-relaxed">
          FinScope was built on a simple conviction: managing your personal wealth should be
          transparent, mathematically exact, and strictly private. We believe that financial peace
          of mind begins when you have complete ownership of your data without invasive ad trackers,
          hidden monetisation, or complicated banking jargon.
        </p>
      </div>

      {/* Core Principles Grid */}
      <section aria-labelledby="principles-heading" className="mt-16">
        <h2
          id="principles-heading"
          className="text-2xl font-bold tracking-tight text-heading sm:text-3xl"
        >
          Guiding Principles
        </h2>
        <p className="mt-2 text-sm text-text-muted">
          The engineering standards and ethical commitments behind every line of FinScope code.
        </p>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {/* Principle 1 */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
                  d="M9 12.75L11.25 15 15 9.75m-6-6h6a9 9 0 11-6 16.97"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-heading">Exact Integer Arithmetic</h3>
            <p className="mt-2 text-sm text-text-muted leading-relaxed">
              Standard floating-point numbers in computers suffer from rounding drift. FinScope
              stores all currency internally as exact integer subunits (paise / cents), guaranteeing
              every calculation sums down to the single penny without discrepancy.
            </p>
          </div>

          {/* Principle 2 */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
                  d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-heading">
              Zero-Knowledge Financial Privacy
            </h3>
            <p className="mt-2 text-sm text-text-muted leading-relaxed">
              Your financial records belong to you alone. We never sell, profile, or monetize your
              transactions. Even platform administrators are cryptographically and architecturally
              prohibited from querying or viewing individual balances.
            </p>
          </div>

          {/* Principle 3 */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
                  d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-heading">Proactive Early Warnings</h3>
            <p className="mt-2 text-sm text-text-muted leading-relaxed">
              Budgeting software should not just tell you that you overspent after the fact.
              FinScope delivers automated threshold alerts at 50%, 75%, 90%, and 100% of your
              allocated limits, empowering deliberate financial choices in real time.
            </p>
          </div>

          {/* Principle 4 */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-heading">Full Data Portability</h3>
            <p className="mt-2 text-sm text-text-muted leading-relaxed">
              No vendor lock-in. Export your complete financial history at any moment as
              machine-readable JSON or formatted CSV and PDF reports. If you ever decide to leave,
              our single-click account purge permanently erases all records.
            </p>
          </div>

          {/* Principle 5 */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
                  d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-heading">Automated Recurring Engine</h3>
            <p className="mt-2 text-sm text-text-muted leading-relaxed">
              Scheduled subscriptions and recurring paychecks are handled by an hourly cron
              scheduler with idempotent transaction protection, accounting for leap years, shorter
              months, and timezone offsets seamlessly.
            </p>
          </div>

          {/* Principle 6 */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
                  d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-heading">Accessible & High Contrast</h3>
            <p className="mt-2 text-sm text-text-muted leading-relaxed">
              Designed from the ground up to satisfy WCAG AA contrast criteria across both light and
              dark color palettes, ensuring legible financial tracking on any display and device
              form factor.
            </p>
          </div>
        </div>
      </section>

      {/* Tech Architecture Overview */}
      <section
        aria-labelledby="architecture-heading"
        className="mt-16 rounded-2xl border border-border bg-surface p-8 shadow-sm lg:p-12"
      >
        <h2 id="architecture-heading" className="text-2xl font-bold tracking-tight text-heading">
          Engineered for Reliability
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-text-muted leading-relaxed">
          FinScope utilizes modern web standards designed for resilience and performance:
        </p>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-l-2 border-primary pl-4">
            <div className="text-sm font-semibold text-heading">React & Vite</div>
            <p className="mt-1 text-xs text-text-muted">
              Instant page navigation with component-level state and optimistic UI updates.
            </p>
          </div>
          <div className="border-l-2 border-primary pl-4">
            <div className="text-sm font-semibold text-heading">Express & Node 24</div>
            <p className="mt-1 text-xs text-text-muted">
              Hardened API layer with sliding session authentication and CSRF token verification.
            </p>
          </div>
          <div className="border-l-2 border-primary pl-4">
            <div className="text-sm font-semibold text-heading">MongoDB Atlas</div>
            <p className="mt-1 text-xs text-text-muted">
              High-availability replica set cluster with sanitized queries and ACID transaction
              support.
            </p>
          </div>
          <div className="border-l-2 border-primary pl-4">
            <div className="text-sm font-semibold text-heading">Tailwind CSS</div>
            <p className="mt-1 text-xs text-text-muted">
              Strict semantic design token system enforcing AA accessible contrast across all
              themes.
            </p>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <div className="mt-16 text-center">
        <h2 className="text-2xl font-bold text-heading sm:text-3xl">
          Take charge of your financial story today.
        </h2>
        <p className="mt-2 text-sm text-text-muted">
          No credit card required. Free and open to all individuals.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/register">
            <Button size="lg" variant="primary">
              Create Free Account
            </Button>
          </Link>
          <Link to="/features">
            <Button size="lg" variant="secondary">
              Explore Features
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
