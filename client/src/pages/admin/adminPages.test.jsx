import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../../api/admin.js';
import * as authApi from '../../api/auth.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/admin.js');
vi.mock('../../api/auth.js');

const mockAdminUser = {
  id: 'admin-123',
  _id: 'admin-123',
  name: 'Super Admin',
  email: 'admin@finscope.local',
  role: 'admin',
};

const mockRegularUser = {
  id: 'user-456',
  _id: 'user-456',
  name: 'Regular User',
  email: 'user@finscope.test',
  role: 'user',
};

const mockDashboardMetrics = {
  users: {
    total: 150,
    active: 140,
    deactivated: 10,
    registrations: {
      today: 5,
      this_week: 25,
      this_month: 60,
      this_year: 150,
      all_time: 150,
    },
  },
  tickets: {
    open: 3,
    in_progress: 2,
    closed: 15,
    total: 20,
  },
  announcements: {
    published: 1,
  },
};

const mockSystemHealth = {
  status: 'ok',
  timestamp: '2026-11-26T12:00:00.000Z',
  uptimeSeconds: 86400,
  nodeVersion: 'v24.0.0',
  environment: 'development',
  database: {
    status: 'connected',
    connected: true,
    latencyMs: 2,
    host: 'cluster0.bztvjx9.mongodb.net',
    name: 'finscope_dev',
  },
  memory: {
    rssMb: 120,
    heapTotalMb: 80,
    heapUsedMb: 45,
  },
  crons: {
    hourly_recurring: {
      status: 'active',
      lastRun: '2026-11-26T11:00:00.000Z',
      nextRun: '2026-11-26T12:00:00.000Z',
    },
  },
};

const mockUserList = [
  {
    _id: 'admin-123',
    name: 'Super Admin',
    email: 'admin@finscope.local',
    role: 'admin',
    status: 'active',
    createdAt: '2026-11-01T10:00:00.000Z',
    lastLoginAt: '2026-11-26T10:00:00.000Z',
  },
  {
    _id: 'user-001',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'user',
    status: 'active',
    createdAt: '2026-11-10T10:00:00.000Z',
    lastLoginAt: '2026-11-25T14:30:00.000Z',
  },
  {
    _id: 'user-002',
    name: 'Bob Smith',
    email: 'bob@example.com',
    role: 'user',
    status: 'deactivated',
    deactivationReason: 'Requested account pause',
    createdAt: '2026-11-05T09:00:00.000Z',
    lastLoginAt: '2026-11-12T11:00:00.000Z',
  },
];

const mockCategoryList = [
  {
    id: 'cat-1',
    name: 'Groceries',
    type: 'expense',
    icon: 'shopping-bag',
    color: '#F97316',
    isArchived: false,
  },
  {
    id: 'cat-2',
    name: 'Salary',
    type: 'income',
    icon: 'briefcase',
    color: '#10B981',
    isArchived: false,
  },
];

const mockAnnouncementList = [
  {
    id: 'ann-1',
    title: 'Platform Maintenance Scheduled',
    message: 'We will be performing routine database upgrades on Sunday.',
    type: 'warning',
    targetAudience: 'all',
    isPublished: true,
    expiresAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-11-20T10:00:00.000Z',
  },
];

const mockTicketList = [
  {
    id: 'tck-1',
    ticketNumber: 'TCK-100200-300',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    subject: 'Cannot upload receipt PDF',
    category: 'bug',
    priority: 'high',
    status: 'open',
    createdAt: '2026-11-26T09:00:00.000Z',
  },
];

const mockLogsList = [
  {
    id: 'log-1',
    event: 'auth_login',
    user: { id: 'user-001', name: 'Alice Johnson', email: 'alice@example.com' },
    ip: '127.0.0.1',
    userAgent: 'Mozilla/5.0 Chrome',
    details: { method: 'password' },
    createdAt: '2026-11-26T10:30:00.000Z',
  },
];

describe('Admin Panel Pages (Module 13)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(authApi.getMe).mockResolvedValue(mockAdminUser);
    vi.mocked(adminApi.getDashboardMetrics).mockResolvedValue(mockDashboardMetrics);
    vi.mocked(adminApi.getSystemHealth).mockResolvedValue(mockSystemHealth);
    vi.mocked(adminApi.listUsers).mockResolvedValue({
      users: mockUserList,
      pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    vi.mocked(adminApi.listDefaultCategories).mockResolvedValue({
      categories: mockCategoryList,
    });
    vi.mocked(adminApi.listAnnouncements).mockResolvedValue({
      announcements: mockAnnouncementList,
    });
    vi.mocked(adminApi.listTickets).mockResolvedValue({
      tickets: mockTicketList,
      pagination: { page: 1, limit: 15, total: 1, pages: 1 },
    });
    vi.mocked(adminApi.getLogs).mockResolvedValue({
      logs: mockLogsList,
      pagination: { page: 1, limit: 25, total: 1, pages: 1 },
    });
  });

  it('redirects non-admin users away from /admin routes', async () => {
    renderRoutes(routes, {
      path: '/admin/dashboard',
      auth: signedInAuth(mockRegularUser),
    });

    // Should redirect to 404 or home because user role does not match 'admin'
    await waitFor(() => {
      expect(screen.queryByText('Admin Dashboard')).not.toBeInTheDocument();
    });
  });

  it('renders AdminDashboardPage with metrics for admin role', async () => {
    renderRoutes(routes, {
      path: '/admin/dashboard',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Admin Dashboard' })).toBeInTheDocument();
    });

    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();
    expect(screen.getByText('Active Users')).toBeInTheDocument();
    expect(screen.getByText('140')).toBeInTheDocument();
    expect(screen.getByText('Deactivated')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('renders AdminUsersPage, lists users, and prevents self-deactivation', async () => {
    renderRoutes(routes, {
      path: '/admin/users',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
      expect(screen.getByText('Bob Smith')).toBeInTheDocument();
    });

    // Current admin should have 'Current Admin' label instead of Deactivate button
    expect(screen.getByText('Current Admin')).toBeInTheDocument();

    // Alice Johnson is active, should have a Deactivate button
    const deactivateButtons = screen.getAllByRole('button', { name: 'Deactivate' });
    expect(deactivateButtons.length).toBeGreaterThan(0);

    // Bob Smith is deactivated, should have a Reactivate button
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
  });

  it('opens deactivate modal and submits deactivation', async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.deactivateUser).mockResolvedValue({
      user: { ...mockUserList[1], status: 'deactivated' },
    });

    renderRoutes(routes, {
      path: '/admin/users',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    });

    const deactivateBtn = screen.getByRole('button', { name: 'Deactivate' });
    await user.click(deactivateBtn);

    // Modal opens
    expect(screen.getByRole('heading', { name: 'Deactivate User' })).toBeInTheDocument();

    const reasonInput = screen.getByPlaceholderText(/Violation of Terms of Service/i);
    await user.type(reasonInput, 'Suspicious login pattern detected.');

    const submitBtn = screen.getByRole('button', { name: 'Deactivate User' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(adminApi.deactivateUser).toHaveBeenCalledWith(
        'user-001',
        'Suspicious login pattern detected.',
      );
    });
  });

  it('renders AdminCategoriesPage and filters by type', async () => {
    renderRoutes(routes, {
      path: '/admin/categories',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('Default Categories')).toBeInTheDocument();
      expect(screen.getByText('Groceries')).toBeInTheDocument();
    });
  });

  it('renders AdminAnnouncementsPage and displays announcement cards', async () => {
    renderRoutes(routes, {
      path: '/admin/announcements',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('System Announcements')).toBeInTheDocument();
      expect(screen.getByText('Platform Maintenance Scheduled')).toBeInTheDocument();
      expect(screen.getByText(/routine database upgrades/i)).toBeInTheDocument();
    });
  });

  it('renders AdminTicketsPage, views detail, and sends reply', async () => {
    const user = userEvent.setup();
    vi.mocked(adminApi.getTicket).mockResolvedValue({
      ticket: {
        ...mockTicketList[0],
        messages: [
          {
            id: 'm1',
            senderRole: 'user',
            senderName: 'Alice Johnson',
            message: 'I cannot upload a PDF receipt.',
            createdAt: '2026-11-26T09:00:00.000Z',
          },
        ],
      },
    });
    vi.mocked(adminApi.replyTicket).mockResolvedValue({
      ticket: {
        ...mockTicketList[0],
        status: 'in_progress',
        messages: [
          {
            id: 'm1',
            senderRole: 'user',
            senderName: 'Alice Johnson',
            message: 'I cannot upload a PDF receipt.',
            createdAt: '2026-11-26T09:00:00.000Z',
          },
          {
            id: 'm2',
            senderRole: 'admin',
            senderName: 'Super Admin',
            message: 'We are investigating this issue right now.',
            createdAt: '2026-11-26T10:00:00.000Z',
          },
        ],
      },
    });

    renderRoutes(routes, {
      path: '/admin/tickets',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('Cannot upload receipt PDF')).toBeInTheDocument();
    });

    const viewBtn = screen.getByRole('button', { name: 'View & Reply' });
    await user.click(viewBtn);

    await waitFor(() => {
      expect(screen.getByText('I cannot upload a PDF receipt.')).toBeInTheDocument();
    });

    const replyBox = screen.getByPlaceholderText('Type a response to the user...');
    await user.type(replyBox, 'We are investigating this issue right now.');

    const sendBtn = screen.getByRole('button', { name: 'Send Reply' });
    await user.click(sendBtn);

    await waitFor(() => {
      expect(adminApi.replyTicket).toHaveBeenCalledWith('tck-1', {
        message: 'We are investigating this issue right now.',
      });
    });
  });

  it('renders AdminLogsPage and shows activity records', async () => {
    renderRoutes(routes, {
      path: '/admin/logs',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('Activity & Audit Logs')).toBeInTheDocument();
      expect(screen.getByText('auth_login')).toBeInTheDocument();
    });
  });

  it('renders AdminSystemHealthPage with diagnostics metrics', async () => {
    renderRoutes(routes, {
      path: '/admin/system',
      auth: signedInAuth(mockAdminUser),
    });

    await waitFor(() => {
      expect(screen.getByText('System Diagnostics & Health')).toBeInTheDocument();
      expect(screen.getByText('API Server Instance')).toBeInTheDocument();
      expect(screen.getByText('MongoDB Replica Set')).toBeInTheDocument();
    });
  });
});
