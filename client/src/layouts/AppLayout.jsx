import { Link } from 'react-router-dom';
import { useAuth } from '../auth/authContext.js';
import DashboardShell from './DashboardShell.jsx';
import UserMenu from './UserMenu.jsx';
import NotificationBell from '../components/notifications/NotificationBell.jsx';

export default function AppLayout({ navItems }) {
  const { user } = useAuth();

  return (
    <div>
      {user && !user.setupCompleted ? (
        <div className="border-b border-primary/20 bg-primary/10 px-4 py-2.5 text-center text-sm font-medium text-text">
          <span>
            Complete your initial setup to configure your currency, budget, and first account.{' '}
          </span>
          <Link
            to="/setup"
            className="font-semibold text-primary underline hover:text-primary-hover"
          >
            Start Setup Wizard &rarr;
          </Link>
        </div>
      ) : null}
      <DashboardShell
        navLabel="App"
        navItems={navItems}
        homePath="/app"
        actions={
          <div className="flex items-center gap-2">
            <NotificationBell />
            <UserMenu />
          </div>
        }
      />
    </div>
  );
}
