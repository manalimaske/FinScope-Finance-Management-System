import {
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABELS,
  ANNOUNCEMENT_TYPES,
  ANNOUNCEMENT_TYPE_LABELS,
  ANNOUNCEMENT_TARGETS,
  USER_STATUSES,
  REGISTRATION_PERIODS,
  REGISTRATION_PERIOD_LABELS,
  ADMIN_NAV_ITEMS,
  formatTicketStatus,
  getTicketStatusBadgeVariant,
  formatTicketPriority,
  getTicketPriorityBadgeVariant,
  getAnnouncementTypeColor,
  formatUptime,
} from '../src/admin.js';

describe('admin constants and helpers', () => {
  describe('constants', () => {
    it('defines ticket statuses and labels', () => {
      expect(TICKET_STATUSES).toEqual(['open', 'in_progress', 'closed']);
      for (const status of TICKET_STATUSES) {
        expect(TICKET_STATUS_LABELS[status]).toBeDefined();
      }
    });

    it('defines ticket priorities and labels', () => {
      expect(TICKET_PRIORITIES).toEqual(['low', 'normal', 'high', 'urgent']);
      for (const priority of TICKET_PRIORITIES) {
        expect(TICKET_PRIORITY_LABELS[priority]).toBeDefined();
      }
    });

    it('defines ticket categories and labels', () => {
      expect(TICKET_CATEGORIES).toEqual([
        'general',
        'account',
        'bug',
        'billing',
        'feature_request',
      ]);
      for (const cat of TICKET_CATEGORIES) {
        expect(TICKET_CATEGORY_LABELS[cat]).toBeDefined();
      }
    });

    it('defines announcement types, labels, and targets', () => {
      expect(ANNOUNCEMENT_TYPES).toEqual(['info', 'warning', 'success']);
      for (const t of ANNOUNCEMENT_TYPES) {
        expect(ANNOUNCEMENT_TYPE_LABELS[t]).toBeDefined();
      }
      expect(ANNOUNCEMENT_TARGETS).toEqual(['all', 'active']);
    });

    it('defines user statuses and registration periods', () => {
      expect(USER_STATUSES).toEqual(['active', 'deactivated']);
      expect(REGISTRATION_PERIODS).toEqual([
        'today',
        'this_week',
        'this_month',
        'this_year',
        'all_time',
      ]);
      for (const p of REGISTRATION_PERIODS) {
        expect(REGISTRATION_PERIOD_LABELS[p]).toBeDefined();
      }
    });

    it('defines admin nav items', () => {
      expect(ADMIN_NAV_ITEMS.length).toBeGreaterThanOrEqual(8);
      expect(ADMIN_NAV_ITEMS.map((n) => n.to)).toEqual(
        expect.arrayContaining([
          '/admin/dashboard',
          '/admin/users',
          '/admin/categories',
          '/admin/announcements',
          '/admin/tickets',
          '/admin/logs',
          '/admin/system',
          '/admin/security',
        ]),
      );
    });
  });

  describe('formatTicketStatus and getTicketStatusBadgeVariant', () => {
    it('formats statuses correctly', () => {
      expect(formatTicketStatus('open')).toBe('Open');
      expect(formatTicketStatus('in_progress')).toBe('In Progress');
      expect(formatTicketStatus('closed')).toBe('Closed');
      expect(formatTicketStatus('unknown')).toBe('Unknown');
    });

    it('maps badge variants', () => {
      expect(getTicketStatusBadgeVariant('open')).toBe('info');
      expect(getTicketStatusBadgeVariant('in_progress')).toBe('warning');
      expect(getTicketStatusBadgeVariant('closed')).toBe('neutral');
      expect(getTicketStatusBadgeVariant('other')).toBe('neutral');
    });
  });

  describe('formatTicketPriority and getTicketPriorityBadgeVariant', () => {
    it('formats priorities correctly', () => {
      expect(formatTicketPriority('low')).toBe('Low');
      expect(formatTicketPriority('normal')).toBe('Normal');
      expect(formatTicketPriority('high')).toBe('High');
      expect(formatTicketPriority('urgent')).toBe('Urgent');
      expect(formatTicketPriority('none')).toBe('Normal');
    });

    it('maps priority badge variants', () => {
      expect(getTicketPriorityBadgeVariant('urgent')).toBe('danger');
      expect(getTicketPriorityBadgeVariant('high')).toBe('warning');
      expect(getTicketPriorityBadgeVariant('normal')).toBe('neutral');
      expect(getTicketPriorityBadgeVariant('low')).toBe('muted');
      expect(getTicketPriorityBadgeVariant('invalid')).toBe('neutral');
    });
  });

  describe('getAnnouncementTypeColor', () => {
    it('returns style mappings for each type', () => {
      const info = getAnnouncementTypeColor('info');
      expect(info.badge).toBe('info');

      const warning = getAnnouncementTypeColor('warning');
      expect(warning.badge).toBe('warning');

      const success = getAnnouncementTypeColor('success');
      expect(success.badge).toBe('success');

      const fallback = getAnnouncementTypeColor('other');
      expect(fallback.badge).toBe('info');
    });
  });

  describe('formatUptime', () => {
    it('formats seconds into human readable duration', () => {
      expect(formatUptime(0)).toBe('0s');
      expect(formatUptime(45)).toBe('45s');
      expect(formatUptime(125)).toBe('2m 5s');
      expect(formatUptime(3665)).toBe('1h 1m 5s');
      expect(formatUptime(90065)).toBe('1d 1h 1m 5s');
    });

    it('handles negative or invalid inputs gracefully', () => {
      expect(formatUptime(-10)).toBe('0s');
      expect(formatUptime(null)).toBe('0s');
      expect(formatUptime(NaN)).toBe('0s');
      expect(formatUptime('100')).toBe('0s');
    });
  });
});
