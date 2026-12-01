import { useEffect, useState } from 'react';
import {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllRead,
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../../api/notifications.js';
import NotificationItem from '../../components/notifications/NotificationItem.jsx';
import NotificationPreferencesModal from '../../components/notifications/NotificationPreferencesModal.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [isPrefsModalOpen, setIsPrefsModalOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    document.title = 'Notifications · FinScope';
  }, []);

  useEffect(() => {
    let active = true;

    const query = activeTab === 'unread' ? { read: false } : {};

    Promise.all([listNotifications(query), getUnreadCount(), getNotificationPreferences()])
      .then(([listData, countData, prefsData]) => {
        if (!active) return;
        setNotifications(listData.notifications || []);
        setUnreadCount(countData.unreadCount || 0);
        setPreferences(prefsData.preferences || {});
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load notifications.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, reloadKey]);

  async function handleMarkAsRead(id) {
    try {
      await markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          'Failed to mark notification as read.',
      );
    }
  }

  async function handleMarkAllAsRead() {
    try {
      await markAllAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read: true, readAt: new Date().toISOString() })),
      );
      setUnreadCount(0);
      setActionNotice('All notifications marked as read.');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          'Failed to mark all notifications as read.',
      );
    }
  }

  async function handleDelete(id) {
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message || err?.message || 'Failed to delete notification.',
      );
    }
  }

  async function handleDeleteAllRead() {
    try {
      const res = await deleteAllRead();
      setActionNotice(`Cleared ${res.deletedCount || 0} read notifications.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          'Failed to clear read notifications.',
      );
    }
  }

  async function handleSavePreferences(updated) {
    const res = await updateNotificationPreferences(updated);
    setPreferences(res.preferences);
    setActionNotice('Notification preferences saved successfully.');
  }

  if (loading) {
    return <LoadingState message="Loading notifications..." />;
  }

  if (error && notifications.length === 0) {
    return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-text">Notifications</h1>
            {unreadCount > 0 ? (
              <span className="inline-flex items-center rounded-full bg-rose-100 dark:bg-rose-950/60 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                {unreadCount} unread
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-text-muted">
            Stay on top of budget alerts, reminders, and savings updates.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 ? (
            <Button size="sm" variant="secondary" onClick={handleMarkAllAsRead}>
              Mark all read
            </Button>
          ) : null}
          <Button size="sm" variant="secondary" onClick={handleDeleteAllRead}>
            Clear read
          </Button>
          <Button size="sm" variant="outline" onClick={() => setIsPrefsModalOpen(true)}>
            Preferences
          </Button>
        </div>
      </div>

      {/* Action Notice Banner */}
      {actionNotice ? (
        <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-primary">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-primary hover:opacity-75 font-bold"
            aria-label="Dismiss banner"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* Tabs */}
      <div className="border-b border-border">
        <nav aria-label="Notifications tabs" className="-mb-px flex space-x-4">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap border-b-2 py-3 px-1 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-text-muted hover:border-border hover:text-text'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {tab.label}
                {tab.key === 'unread' && unreadCount > 0 ? ` (${unreadCount})` : ''}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Notification List */}
      {notifications.length === 0 ? (
        <EmptyState
          title={activeTab === 'unread' ? "You're all caught up!" : 'No notifications yet'}
          description={
            activeTab === 'unread'
              ? 'You have no unread notifications at the moment.'
              : 'Alerts, reminders, and updates will appear here when they occur.'
          }
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onMarkAsRead={handleMarkAsRead}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Preferences Modal */}
      {isPrefsModalOpen ? (
        <NotificationPreferencesModal
          isOpen={isPrefsModalOpen}
          onClose={() => setIsPrefsModalOpen(false)}
          initialPreferences={preferences}
          onSave={handleSavePreferences}
        />
      ) : null}
    </div>
  );
}
