import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import GhostFibers from '../components/ui/GhostFibers.jsx';
import Button from '../components/ui/Button.jsx';

const FEATURES = [
  {
    title: 'Every account in one unified view',
    body: 'Calculate exact balances across bank accounts, cash reserves, credit cards, and digital wallets without manual spreadsheets.',
    badge: 'Accounts',
    to: '/features',
  },
  {
    title: 'Multi-threshold proactive budgets',
    body: 'Category spending caps with timely alerts at 50%, 75%, 90%, and 100% so you never overspend unexpectedly.',
    badge: 'Budgets',
    to: '/features',
  },
  {
    title: 'Milestone-based savings goals',
    body: 'Track down payments, emergency funds, or dreams with projected completion dates and automated contribution schedules.',
    badge: 'Goals',
    to: '/features',
  },
  {
    title: 'Automated recurring bills engine',
    body: 'Hourly idempotent background processing handles subscriptions, rent, and paychecks with zero duplicate risk.',
    badge: 'Recurring',
    to: '/features',
  },
  {
    title: 'Audit-ready reports & exports',
    body: 'Analyze monthly cash flows, category trends, and export clean PDF financial summaries or sanitized CSV sheets.',
    badge: 'Reports',
    to: '/features',
  },
  {
    title: 'Strict zero-knowledge privacy',
    body: 'No third-party ad brokers or cross-site tracking. Platform administrators cannot view personal user balances.',
    badge: 'Privacy',
    to: '/about',
  },
];

const METRICS = [
  { label: 'Arithmetic Accuracy', value: '100%', subtext: 'Exact integer subunit math' },
  { label: 'Budget Warning Tiers', value: '4 Tiers', subtext: '50%, 75%, 90%, 100% alerts' },
  { label: 'Financial Privacy', value: 'Zero', subtext: 'Third-party tracking scripts' },
  { label: 'Supported Currencies', value: '6 Currencies', subtext: 'INR, USD, EUR, GBP, JPY, AUD' },
];

export default function HomePage() {
  useEffect(() => {
    document.title = 'FinScope · See Your Money Clearly';
  }, []);

  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-gradient-from to-gradient-to">
        <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden="true">
          <GhostFibers
            glowColor="#114C5A"
            lineColor="#FFC801"
            secondaryColor="#FF9932"
            layers={3}
            twist={1.2}
            threads={72}
            fiberStyle="dots"
            depthOfField={0.85}
            hoverEffect="focus"
            intro={true}
            mouseInteraction={true}
            waves={0.65}
            volume={0.45}
            thickness={0.85}
            lightMode={false}
          />
        </div>
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="max-w-3xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              Modern Personal Finance Platform
            </span>
            <h1 className="text-4xl font-extrabold tracking-tight text-on-accent sm:text-6xl">
              See your money clearly.
            </h1>
            <p className="text-lg text-on-accent/90 sm:text-xl leading-relaxed">
              FinScope brings your accounts, daily expenses, proactive budgets, and savings goals
              together into one distraction-free command center.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/register">
                <Button size="lg" variant="primary">
                  Get Started Free &rarr;
                </Button>
              </Link>
              <Link to="/features">
                <Button
                  size="lg"
                  variant="secondary"
                  className="border-on-accent/20 text-on-accent hover:bg-on-accent/10"
                >
                  Explore Features
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Banner */}
      <section
        aria-label="Platform Statistics"
        className="border-b border-border bg-surface-muted py-8"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {METRICS.map((m) => (
              <div key={m.label} className="text-center sm:text-left">
                <div className="text-2xl font-extrabold tracking-tight text-primary sm:text-3xl">
                  {m.value}
                </div>
                <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  {m.label}
                </div>
                <div className="text-xs text-text-muted/80">{m.subtext}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Overview */}
      <section
        aria-labelledby="features-heading"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="max-w-2xl">
          <h2 id="features-heading" className="text-3xl font-bold tracking-tight text-heading">
            Comprehensive financial management, simplified.
          </h2>
          <p className="mt-3 text-sm text-text-muted leading-relaxed">
            Eliminate guesswork with purpose-built tools designed to give you clarity and control.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <Link
              key={feature.title}
              to={feature.to}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md"
            >
              <div>
                <span className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {feature.badge}
                </span>
                <h3 className="mt-4 text-lg font-bold text-heading group-hover:text-primary transition-colors">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-text-muted leading-relaxed">{feature.body}</p>
              </div>
              <div className="mt-6 flex items-center gap-1 text-xs font-semibold text-primary">
                Learn more &rarr;
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Security & Privacy Commitment */}
      <section
        aria-labelledby="privacy-heading"
        className="border-t border-border bg-surface py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:flex lg:items-center lg:justify-between lg:gap-12">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center rounded-full bg-income/10 px-3 py-1 text-xs font-semibold text-income">
              Privacy First Commitment
            </span>
            <h2 id="privacy-heading" className="text-3xl font-bold tracking-tight text-heading">
              Your financial life is nobody else’s business.
            </h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Unlike traditional apps that sell your spending telemetry to marketing networks,
              FinScope is built around zero-knowledge principles. We don’t track you across the web,
              we don’t target you with credit card affiliate offers, and your records remain
              strictly isolated.
            </p>
            <div className="pt-2">
              <Link to="/about" className="text-sm font-semibold text-primary hover:underline">
                Read our engineering principles &rarr;
              </Link>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-border bg-surface-muted p-6 lg:mt-0 lg:w-96">
            <h3 className="text-sm font-bold text-heading">Why FinScope is Different:</h3>
            <ul className="mt-4 space-y-3 text-xs text-text-muted">
              <li className="flex items-center gap-2">
                <span className="text-income font-bold">&check;</span> Zero third-party ad networks
              </li>
              <li className="flex items-center gap-2">
                <span className="text-income font-bold">&check;</span> Bank-grade bcrypt password
                hashing
              </li>
              <li className="flex items-center gap-2">
                <span className="text-income font-bold">&check;</span> Sliding cryptographic session
                tokens
              </li>
              <li className="flex items-center gap-2">
                <span className="text-income font-bold">&check;</span> One-click GDPR data purge and
                export
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="bg-gradient-to-br from-gradient-from to-gradient-to py-16 text-center text-on-accent">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-3xl font-extrabold sm:text-4xl">
            Ready to take control of your financial journey?
          </h2>
          <p className="mt-4 text-base text-on-accent/90 max-w-xl mx-auto">
            Join thousands of individuals achieving financial clarity today with FinScope.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link to="/register">
              <Button size="lg" variant="primary">
                Sign Up for Free
              </Button>
            </Link>
            <Link to="/contact">
              <Button
                size="lg"
                variant="secondary"
                className="border-on-accent/20 text-on-accent hover:bg-on-accent/10"
              >
                Contact Support
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
