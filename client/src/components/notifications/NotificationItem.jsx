import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import {
  formatRelativeTime,
  getNotificationTone,
  getNotificationTypeLabel,
  getNotificationToneClasses,
  getActionLink,
} from './notificationTheme.js';

export default function NotificationItem({ notification, onMarkAsRead, onDelete }) {
  const isUnread = !notification.read;
  const tone = getNotificationTone(notification.type);
  const toneClasses = getNotificationToneClasses(tone);
  const typeLabel = getNotificationTypeLabel(notification.type);
  const timeAgo = formatRelativeTime(notification.createdAt);
  const actionLink = getActionLink(notification);

  return (
    <div
      data-testid={`notification-item-${notification.id}`}
      className={`group relative flex items-start gap-3.5 rounded-xl border p-4 transition-all ${
        isUnread
          ? `bg-surface border-border shadow-sm border-l-4 ${toneClasses.border}`
          : 'bg-surface/60 border-border/70 hover:bg-surface'
      }`}
    >
      {/* Unread Indicator Dot */}
      <div className="pt-1.5 shrink-0">
        <span
          className={`block h-2.5 w-2.5 rounded-full transition-transform ${
            isUnread ? toneClasses.dot : 'bg-transparent'
          }`}
          aria-hidden="true"
        />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-2xs font-semibold uppercase tracking-wider border ${toneClasses.badge}`}
            >
              {typeLabel}
            </span>
            <span className="text-xs text-text-muted">{timeAgo}</span>
          </div>

          {/* Action buttons on right */}
          <div className="flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
            {isUnread ? (
              <button
                type="button"
                onClick={() => onMarkAsRead(notification.id)}
                aria-label={`Mark "${notification.title}" as read`}
                className="text-xs font-medium text-text-muted hover:text-text px-2 py-1 rounded hover:bg-surface-muted transition-colors"
              >
                Mark read
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onDelete(notification.id)}
              aria-label={`Delete "${notification.title}"`}
              className="text-xs text-text-muted hover:text-rose-600 dark:hover:text-rose-400 p-1 rounded hover:bg-surface-muted transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Title and Message */}
        <h3
          className={`mt-1.5 text-sm font-semibold truncate ${
            isUnread ? 'text-text font-bold' : 'text-text'
          }`}
        >
          {notification.title}
        </h3>
        <p className="mt-0.5 text-sm text-text-muted leading-relaxed">{notification.message}</p>

        {/* Deep Action Link if applicable */}
        {actionLink ? (
          <div className="mt-2.5">
            <Link
              to={actionLink}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover hover:underline"
            >
              <span>View details</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

NotificationItem.propTypes = {
  notification: PropTypes.shape({
    id: PropTypes.string.isRequired,
    type: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    message: PropTypes.string.isRequired,
    read: PropTypes.bool.isRequired,
    createdAt: PropTypes.string,
    data: PropTypes.object,
  }).isRequired,
  onMarkAsRead: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};
