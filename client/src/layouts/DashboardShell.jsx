import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import AmbientFibers from '../components/ui/AmbientFibers.jsx';
import SiteHeader from './SiteHeader.jsx';
import SkipLink from './SkipLink.jsx';

const SIDEBAR_ID = 'dashboard-sidebar';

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

function SidebarNav({ label, navItems, onNavigate }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1 p-3">
      {navItems.map(({ to, label: itemLabel, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 ${
              isActive
                ? 'bg-surface-muted text-heading'
                : 'text-text-muted hover:bg-surface-muted hover:text-text'
            }`
          }
        >
          {Icon ? <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
          <span className="truncate">{itemLabel}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * Layout for signed-in areas: header, sidebar navigation (a drawer below 1024px) and
 * the routed page. Used by both the user app and the admin panel.
 */
export default function DashboardShell({ navLabel, navItems, homePath, badge, actions }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const [lastPath, setLastPath] = useState(location.pathname);

  if (location.pathname !== lastPath) {
    setLastPath(location.pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="relative min-h-screen">
      <AmbientFibers />
      <SkipLink />
      <SiteHeader
        leading={
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text hover:bg-surface-muted lg:hidden"
            aria-label={drawerOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={drawerOpen}
            aria-controls={SIDEBAR_ID}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <MenuIcon />
          </button>
        }
        brand={<Logo to={homePath} badge={badge} />}
      >
        {actions}
      </SiteHeader>

      <div className="mx-auto flex w-full max-w-7xl">
        {drawerOpen ? (
          <button
            type="button"
            aria-label="Close navigation"
            tabIndex={-1}
            className="fixed inset-0 top-16 z-20 bg-text/40 lg:hidden"
            onClick={closeDrawer}
          />
        ) : null}

        <aside
          id={SIDEBAR_ID}
          className={`fixed bottom-0 left-0 top-16 z-20 w-72 max-w-[85vw] overflow-y-auto border-r border-border bg-surface transition-transform duration-200 motion-reduce:transition-none lg:sticky lg:z-0 lg:h-[calc(100vh-4rem)] lg:w-64 lg:translate-x-0 lg:bg-background ${
            drawerOpen ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible'
          }`}
        >
          <SidebarNav label={navLabel} navItems={navItems} onNavigate={closeDrawer} />
        </aside>

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
