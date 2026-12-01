import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/authContext.js';
import { homePathFor } from '../auth/redirects.js';
import Logo from '../components/Logo.jsx';
import AmbientFibers from '../components/ui/AmbientFibers.jsx';
import SiteHeader from './SiteHeader.jsx';
import SkipLink from './SkipLink.jsx';

const buttonLink =
  'inline-flex h-9 shrink-0 items-center rounded-lg px-3 text-sm font-semibold transition-colors duration-200';

const NAV_LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Support' },
  { to: '/status', label: 'Status' },
];

function MenuIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

export default function PublicLayout() {
  const { status, user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const [lastPath, setLastPath] = useState(location.pathname);

  if (location.pathname !== lastPath) {
    setLastPath(location.pathname);
    setDrawerOpen(false);
  }

  // Handle escape key
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="relative flex min-h-screen flex-col">
      <AmbientFibers />
      <SkipLink />

      <SiteHeader
        leading={
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text hover:bg-surface-muted md:hidden"
            aria-label={drawerOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            {drawerOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        }
        brand={<Logo to="/" />}
      >
        {/* Desktop Navigation Links */}
        <nav
          aria-label="Main Navigation"
          className="hidden md:flex md:items-center md:gap-1 lg:gap-2"
        >
          {NAV_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-surface-muted text-heading'
                    : 'text-text-muted hover:bg-surface-muted hover:text-text'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Desktop Account / Auth CTAs */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {status === 'authenticated' ? (
            <Link
              to={homePathFor(user)}
              className={`${buttonLink} bg-primary text-on-primary hover:bg-primary/90`}
            >
              Open app
            </Link>
          ) : status === 'loading' ? null : (
            <>
              <Link to="/login" className={`${buttonLink} text-text hover:bg-surface-muted`}>
                Log in
              </Link>
              <Link
                to="/register"
                className={`${buttonLink} bg-primary text-on-primary hover:bg-primary/90`}
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </SiteHeader>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          {/* Drawer Menu */}
          <div className="fixed inset-y-0 left-0 w-3/4 max-w-xs border-r border-border bg-surface p-6 shadow-xl flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <Logo to="/" onClick={() => setDrawerOpen(false)} />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1 text-text-muted hover:bg-surface-muted"
                  aria-label="Dismiss navigation"
                >
                  <CloseIcon />
                </button>
              </div>

              <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-surface-muted text-heading'
                        : 'text-text hover:bg-surface-muted'
                    }`
                  }
                >
                  Home
                </NavLink>
                {NAV_LINKS.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-surface-muted text-heading'
                          : 'text-text hover:bg-surface-muted'
                      }`
                    }
                  >
                    {label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="pt-6 border-t border-border">
              {status === 'authenticated' ? (
                <Link
                  to={homePathFor(user)}
                  className="w-full inline-flex h-10 items-center justify-center rounded-lg bg-primary text-on-primary font-semibold hover:bg-primary/90"
                >
                  Open Dashboard
                </Link>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    to="/login"
                    className="w-full inline-flex h-10 items-center justify-center rounded-lg border border-border text-text font-semibold hover:bg-surface-muted"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    className="w-full inline-flex h-10 items-center justify-center rounded-lg bg-primary text-on-primary font-semibold hover:bg-primary/90"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        <Outlet />
      </main>

      {/* Comprehensive Footer */}
      <footer className="relative z-10 border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {/* Col 1: Brand & Mission */}
            <div className="space-y-3">
              <Logo to="/" />
              <p className="text-xs text-text-muted leading-relaxed">
                FinScope is an open, privacy-centric personal financial management platform
                engineered with integer precision and zero ad telemetry.
              </p>
            </div>

            {/* Col 2: Product & Capabilities */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Product
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-text">
                <li>
                  <Link to="/features" className="hover:text-primary transition-colors">
                    Platform Features
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-primary transition-colors">
                    Multi-Account Hub
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-primary transition-colors">
                    Proactive Budgets
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-primary transition-colors">
                    Recurring Transactions
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Company & Ethics */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Company
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-text">
                <li>
                  <Link to="/about" className="hover:text-primary transition-colors">
                    About FinScope
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-primary transition-colors">
                    Privacy Principles
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-primary transition-colors">
                    Contact & Support
                  </Link>
                </li>
                <li>
                  <Link to="/status" className="hover:text-primary transition-colors">
                    System Availability
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 4: Trust & Security */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Trust & Security
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-text-muted leading-relaxed">
                <li>&bull; Integer precision mathematics</li>
                <li>&bull; Strict cryptographic sessions</li>
                <li>&bull; Instant 1-click GDPR data exports</li>
                <li>&bull; Zero third-party analytics trackers</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-border pt-6 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>&copy; {new Date().getFullYear()} FinScope. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <Link to="/status" className="rounded underline-offset-4 hover:underline">
                System status
              </Link>
              <Link to="/contact" className="hover:text-text transition-colors">
                Get Help
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
