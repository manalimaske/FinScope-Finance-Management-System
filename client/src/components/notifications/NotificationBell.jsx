import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { getUnreadCount } from '../../api/notifications.js';

function BellIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

export default function NotificationBell({ count = null }) {
  const [fetchedCount, setFetchedCount] = useState(0);

  useEffect(() => {
    if (count !== null) return;

    let active = true;
    getUnreadCount()
      .then((res) => {
        if (active) setFetchedCount(res.unreadCount || 0);
      })
      .catch(() => {
        // Silently ignore network error on header poll
      });

    return () => {
      active = false;
    };
  }, [count]);

  const unreadCount = count !== null ? count : fetchedCount;

  const displayCount = unreadCount > 99 ? '99+' : unreadCount;
  const label = unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications';

  return (
    <Link
      to="/app/notifications"
      aria-label={label}
      data-testid="notification-bell-link"
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-text hover:bg-surface-muted transition-colors"
    >
      <BellIcon />
      {unreadCount > 0 ? (
        <span
          data-testid="unread-badge-count"
          className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-2xs font-bold text-white shadow-sm ring-2 ring-surface"
        >
          {displayCount}
        </span>
      ) : null}
    </Link>
  );
}

NotificationBell.propTypes = {
  count: PropTypes.number,
};
