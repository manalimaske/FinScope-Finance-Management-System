export const TICKET_STATUSES = ['open', 'in_progress', 'closed'];

export const TICKET_STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  closed: 'Closed',
};

export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'];

export const TICKET_PRIORITY_LABELS = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
};

export const TICKET_CATEGORIES = ['general', 'account', 'bug', 'billing', 'feature_request'];

export const TICKET_CATEGORY_LABELS = {
  general: 'General Inquiry',
  account: 'Account & Login',
  bug: 'Bug Report',
  billing: 'Billing & Payments',
  feature_request: 'Feature Request',
};

export const ANNOUNCEMENT_TYPES = ['info', 'warning', 'success'];

export const ANNOUNCEMENT_TYPE_LABELS = {
  info: 'Information',
  warning: 'Warning / Alert',
  success: 'Success / Announcement',
};

export const ANNOUNCEMENT_TARGETS = ['all', 'active'];

export const USER_STATUSES = ['active', 'deactivated'];

export const REGISTRATION_PERIODS = ['today', 'this_week', 'this_month', 'this_year', 'all_time'];

export const REGISTRATION_PERIOD_LABELS = {
  today: 'Today',
  this_week: 'This Week',
  this_month: 'This Month',
  this_year: 'This Year',
  all_time: 'All Time',
};

export const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/announcements', label: 'Announcements' },
  { to: '/admin/tickets', label: 'Support Tickets' },
  { to: '/admin/logs', label: 'Logs' },
  { to: '/admin/system', label: 'System Health' },
  { to: '/admin/security', label: 'Security' },
];

export function formatTicketStatus(status) {
  return TICKET_STATUS_LABELS[status] || 'Unknown';
}

export function getTicketStatusBadgeVariant(status) {
  switch (status) {
    case 'open':
      return 'info';
    case 'in_progress':
      return 'warning';
    case 'closed':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function formatTicketPriority(priority) {
  return TICKET_PRIORITY_LABELS[priority] || 'Normal';
}

export function getTicketPriorityBadgeVariant(priority) {
  switch (priority) {
    case 'urgent':
      return 'danger';
    case 'high':
      return 'warning';
    case 'normal':
      return 'neutral';
    case 'low':
      return 'muted';
    default:
      return 'neutral';
  }
}

export function getAnnouncementTypeColor(type) {
  switch (type) {
    case 'warning':
      return {
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/30',
        text: 'text-amber-700 dark:text-amber-400',
        badge: 'warning',
      };
    case 'success':
      return {
        bg: 'bg-emerald-500/10',
        border: 'border-emerald-500/30',
        text: 'text-emerald-700 dark:text-emerald-400',
        badge: 'success',
      };
    case 'info':
    default:
      return {
        bg: 'bg-blue-500/10',
        border: 'border-blue-500/30',
        text: 'text-blue-700 dark:text-blue-400',
        badge: 'info',
      };
  }
}

export function formatUptime(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds) || seconds < 0) {
    return '0s';
  }
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0 || parts.length === 0) parts.push(`${s}s`);

  return parts.join(' ');
}
