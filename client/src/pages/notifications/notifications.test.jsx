import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import * as notifApi from '../../api/notifications.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/notifications.js');

const mockNotification1 = {
  id: 'notif-1',
  type: 'budget_threshold',
  title: 'Budget Warning: 80% Reached',
  message: 'Your overall budget has reached 80% of your set limit.',
  read: false,
  readAt: null,
  createdAt: '2026-11-18T10:00:00.000Z',
  data: { budgetId: 'b-1', threshold: 80 },
};

const mockNotification2 = {
  id: 'notif-2',
  type: 'goal_completed',
  title: 'Goal Achieved: Emergency Fund!',
  message: 'Congratulations! You have reached your savings target for "Emergency Fund".',
  read: true,
  readAt: '2026-11-18T11:00:00.000Z',
  createdAt: '2026-11-18T09:00:00.000Z',
  data: { goalId: 'g-1' },
};

const mockPreferences = {
  budget_threshold: { inApp: true, email: false },
  budget_exceeded: { inApp: true, email: true },
  upcoming_income: { inApp: true, email: false },
  upcoming_expense: { inApp: true, email: true },
  goal_completed: { inApp: true, email: true },
  unusual_spending: { inApp: true, email: true },
  monthly_summary: { inApp: true, email: true },
  announcement: { inApp: true, email: false },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Manali Maske',
    email: 'manali@example.com',
    role: 'user',
    preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
  });

  vi.mocked(notifApi.listNotifications).mockResolvedValue({
    notifications: [mockNotification1, mockNotification2],
    unreadCount: 1,
    hasMore: false,
  });
  vi.mocked(notifApi.getUnreadCount).mockResolvedValue({ unreadCount: 1 });
  vi.mocked(notifApi.getNotificationPreferences).mockResolvedValue({
    preferences: mockPreferences,
  });
});

describe('NotificationsPage', () => {
  it('renders notifications list, unread badge, and items', async () => {
    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();
    expect(screen.getByText('1 unread')).toBeVisible();

    // Verify items
    expect(screen.getByText('Budget Warning: 80% Reached')).toBeVisible();
    expect(screen.getByText('Goal Achieved: Emergency Fund!')).toBeVisible();
  });

  it('filters notifications by unread tab', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();

    vi.mocked(notifApi.listNotifications).mockResolvedValueOnce({
      notifications: [mockNotification1],
      unreadCount: 1,
      hasMore: false,
    });

    const unreadTab = screen.getByRole('button', { name: /Unread/ });
    await user.click(unreadTab);

    await waitFor(() => {
      expect(notifApi.listNotifications).toHaveBeenCalledWith({ read: false });
    });
  });

  it('marks a single notification as read', async () => {
    const user = userEvent.setup();
    vi.mocked(notifApi.markAsRead).mockResolvedValueOnce({
      ...mockNotification1,
      read: true,
      readAt: new Date().toISOString(),
    });

    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();

    const markBtn = screen.getByRole('button', {
      name: 'Mark "Budget Warning: 80% Reached" as read',
    });
    await user.click(markBtn);

    await waitFor(() => {
      expect(notifApi.markAsRead).toHaveBeenCalledWith('notif-1');
    });
  });

  it('marks all notifications as read in bulk', async () => {
    const user = userEvent.setup();
    vi.mocked(notifApi.markAllAsRead).mockResolvedValueOnce({
      markedCount: 1,
    });

    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();

    const markAllBtn = screen.getByRole('button', { name: 'Mark all read' });
    await user.click(markAllBtn);

    await waitFor(() => {
      expect(notifApi.markAllAsRead).toHaveBeenCalled();
    });

    expect(await screen.findByText('All notifications marked as read.')).toBeVisible();
  });

  it('deletes an individual notification', async () => {
    const user = userEvent.setup();
    vi.mocked(notifApi.deleteNotification).mockResolvedValueOnce({
      deleted: true,
      id: 'notif-1',
    });

    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();

    const delBtn = screen.getByRole('button', {
      name: 'Delete "Budget Warning: 80% Reached"',
    });
    await user.click(delBtn);

    await waitFor(() => {
      expect(notifApi.deleteNotification).toHaveBeenCalledWith('notif-1');
    });
  });

  it('clears all read notifications', async () => {
    const user = userEvent.setup();
    vi.mocked(notifApi.deleteAllRead).mockResolvedValueOnce({
      deletedCount: 1,
    });

    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();

    const clearReadBtn = screen.getByRole('button', { name: 'Clear read' });
    await user.click(clearReadBtn);

    await waitFor(() => {
      expect(notifApi.deleteAllRead).toHaveBeenCalled();
    });

    expect(await screen.findByText('Cleared 1 read notifications.')).toBeVisible();
  });

  it('opens preferences modal and saves updated preferences', async () => {
    const user = userEvent.setup();
    vi.mocked(notifApi.updateNotificationPreferences).mockResolvedValueOnce({
      preferences: {
        ...mockPreferences,
        announcement: { inApp: false, email: false },
      },
    });

    renderRoutes(routes, { path: '/app/notifications', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeVisible();

    const prefsBtn = screen.getByRole('button', { name: 'Preferences' });
    await user.click(prefsBtn);

    expect(screen.getByRole('dialog', { name: 'Notification Preferences' })).toBeVisible();

    const announcementInAppCheckbox = screen.getByLabelText('Announcement In-App');
    expect(announcementInAppCheckbox).toBeChecked();
    await user.click(announcementInAppCheckbox);

    const saveBtn = screen.getByRole('button', { name: 'Save Preferences' });
    await user.click(saveBtn);

    await waitFor(() => {
      expect(notifApi.updateNotificationPreferences).toHaveBeenCalledWith(
        expect.objectContaining({
          announcement: { inApp: false, email: false },
        }),
      );
    });

    expect(await screen.findByText('Notification preferences saved successfully.')).toBeVisible();
  });
});
