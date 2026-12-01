import { Navigate } from 'react-router-dom';
import { ADMIN_NAV_ITEMS } from '@finscope/shared/admin';
import { GuestOnly, RequireAuth } from './auth/guards.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import CheckEmailPage from './pages/auth/CheckEmailPage.jsx';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import ResetPasswordPage from './pages/auth/ResetPasswordPage.jsx';
import VerifyEmailPage from './pages/auth/VerifyEmailPage.jsx';
import HomePage from './pages/HomePage.jsx';
import AboutPage from './pages/public/AboutPage.jsx';
import FeaturesPage from './pages/public/FeaturesPage.jsx';
import ContactPage from './pages/public/ContactPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RouteErrorPage from './pages/RouteErrorPage.jsx';
import AccountDetailPage from './pages/accounts/AccountDetailPage.jsx';
import AccountsPage from './pages/accounts/AccountsPage.jsx';
import CategoriesPage from './pages/categories/CategoriesPage.jsx';
import BudgetsPage from './pages/budgets/BudgetsPage.jsx';
import GoalsPage from './pages/goals/GoalsPage.jsx';
import GoalDetailPage from './pages/goals/GoalDetailPage.jsx';
import NotificationsPage from './pages/notifications/NotificationsPage.jsx';
import RecurringPage from './pages/recurring/RecurringPage.jsx';
import ReportsPage from './pages/reports/ReportsPage.jsx';
import ProfileSettingsPage from './pages/settings/ProfileSettingsPage.jsx';
import SecuritySettingsPage from './pages/settings/SecuritySettingsPage.jsx';
import SetupWizardPage from './pages/setup/SetupWizardPage.jsx';
import StatusPage from './pages/StatusPage.jsx';
import TransactionsPage from './pages/transactions/TransactionsPage.jsx';
import DashboardPage from './pages/dashboard/DashboardPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx';
import AdminCategoriesPage from './pages/admin/AdminCategoriesPage.jsx';
import AdminAnnouncementsPage from './pages/admin/AdminAnnouncementsPage.jsx';
import AdminTicketsPage from './pages/admin/AdminTicketsPage.jsx';
import AdminLogsPage from './pages/admin/AdminLogsPage.jsx';
import AdminSystemHealthPage from './pages/admin/AdminSystemHealthPage.jsx';

export const appNavItems = [
  { to: '/app/dashboard', label: 'Dashboard' },
  { to: '/app/budgets', label: 'Budgets' },
  { to: '/app/goals', label: 'Goals' },
  { to: '/app/recurring', label: 'Recurring' },
  { to: '/app/notifications', label: 'Notifications' },
  { to: '/app/reports', label: 'Reports' },
  { to: '/app/transactions', label: 'Transactions' },
  { to: '/app/accounts', label: 'Accounts' },
  { to: '/app/categories', label: 'Categories' },
  { to: '/app/settings/profile', label: 'Profile' },
  { to: '/app/settings/security', label: 'Security' },
];
export const adminNavItems = ADMIN_NAV_ITEMS;

export const routes = [
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'about', element: <AboutPage /> },
          { path: 'features', element: <FeaturesPage /> },
          { path: 'contact', element: <ContactPage /> },
          { path: 'status', element: <StatusPage /> },
          { path: 'verify-email', element: <VerifyEmailPage /> },
          { path: 'reset-password', element: <ResetPasswordPage /> },
          { path: 'check-email', element: <CheckEmailPage /> },
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
              { path: 'forgot-password', element: <ForgotPasswordPage /> },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: 'setup',
        element: <RequireAuth roles={['user']} />,
        children: [{ index: true, element: <SetupWizardPage /> }],
      },
      {
        path: 'app',
        element: <RequireAuth roles={['user']} />,
        children: [
          {
            element: <AppLayout navItems={appNavItems} />,
            children: [
              { index: true, element: <Navigate to="settings/security" replace /> },
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'budgets', element: <BudgetsPage /> },
              { path: 'goals', element: <GoalsPage /> },
              { path: 'goals/:id', element: <GoalDetailPage /> },
              { path: 'recurring', element: <RecurringPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'reports', element: <ReportsPage /> },
              { path: 'transactions', element: <TransactionsPage /> },
              { path: 'accounts', element: <AccountsPage /> },
              { path: 'accounts/:id', element: <AccountDetailPage /> },
              { path: 'categories', element: <CategoriesPage /> },
              { path: 'settings/profile', element: <ProfileSettingsPage /> },
              { path: 'settings/security', element: <SecuritySettingsPage /> },
              { path: 'setup', element: <SetupWizardPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
      {
        path: 'admin',
        element: <RequireAuth roles={['admin']} />,
        children: [
          {
            element: <AdminLayout navItems={adminNavItems} />,
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              { path: 'dashboard', element: <AdminDashboardPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'categories', element: <AdminCategoriesPage /> },
              { path: 'announcements', element: <AdminAnnouncementsPage /> },
              { path: 'tickets', element: <AdminTicketsPage /> },
              { path: 'logs', element: <AdminLogsPage /> },
              { path: 'system', element: <AdminSystemHealthPage /> },
              { path: 'security', element: <SecuritySettingsPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
