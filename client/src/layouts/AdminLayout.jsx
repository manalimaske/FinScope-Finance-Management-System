import DashboardShell from './DashboardShell.jsx';
import UserMenu from './UserMenu.jsx';

export default function AdminLayout({ navItems }) {
  return (
    <DashboardShell
      navLabel="Admin"
      navItems={navItems}
      homePath="/admin"
      badge="Admin"
      actions={<UserMenu />}
    />
  );
}
