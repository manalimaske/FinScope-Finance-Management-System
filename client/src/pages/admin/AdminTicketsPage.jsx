import { useEffect, useState } from 'react';
import {
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  formatTicketPriority,
  formatTicketStatus,
  getTicketPriorityBadgeVariant,
  getTicketStatusBadgeVariant,
} from '@finscope/shared/admin';
import { getTicket, listTickets, replyTicket, updateTicketStatus } from '../../api/admin.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Detail / Reply Drawer state
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState(null);

  useEffect(() => {
    document.title = 'Support Tickets · FinScope Admin';
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPagination((p) => ({ ...p, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let active = true;

    listTickets({
      status: statusFilter,
      priority: priorityFilter,
      category: categoryFilter,
      search: debouncedSearch,
      page: pagination.page,
      limit: pagination.limit,
    })
      .then((data) => {
        if (!active) return;
        setTickets(data.tickets || []);
        if (data.pagination) setPagination(data.pagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load support tickets.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    debouncedSearch,
    statusFilter,
    priorityFilter,
    categoryFilter,
    pagination.page,
    pagination.limit,
    reloadKey,
  ]);

  const openTicketDetail = async (ticket) => {
    setReplyError(null);
    setReplyMessage('');
    try {
      const data = await getTicket(ticket.id);
      setSelectedTicket(data.ticket);
    } catch (err) {
      setActionNotice(err?.response?.data?.error?.message || 'Failed to load ticket details.');
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedTicket) return;
    try {
      await updateTicketStatus(selectedTicket.id, newStatus);
      setSelectedTicket((t) => ({ ...t, status: newStatus }));
      setActionNotice(`Ticket status updated to ${formatTicketStatus(newStatus)}.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setReplyError(err?.response?.data?.error?.message || 'Failed to update ticket status.');
    }
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyMessage.trim()) return;

    setReplySubmitting(true);
    setReplyError(null);
    try {
      const data = await replyTicket(selectedTicket.id, { message: replyMessage.trim() });
      setSelectedTicket((prev) => ({
        ...prev,
        status: data.ticket?.status || prev.status,
        messages: data.ticket?.messages || prev.messages,
      }));
      setReplyMessage('');
      setActionNotice('Reply sent successfully.');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setReplyError(err?.response?.data?.error?.message || 'Failed to send reply.');
    } finally {
      setReplySubmitting(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    const variant = getTicketStatusBadgeVariant(status);
    switch (variant) {
      case 'info':
        return 'bg-accent/15 text-accent';
      case 'warning':
        return 'bg-warning/20 text-warning';
      case 'neutral':
      default:
        return 'bg-surface-muted text-text-muted';
    }
  };

  const getPriorityBadgeClass = (priority) => {
    const variant = getTicketPriorityBadgeVariant(priority);
    switch (variant) {
      case 'danger':
        return 'bg-expense/15 text-expense font-bold';
      case 'warning':
        return 'bg-warning/20 text-warning font-semibold';
      case 'neutral':
        return 'bg-surface-muted text-text font-medium';
      case 'muted':
      default:
        return 'bg-surface-muted text-text-muted';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Support Helpdesk</h1>
          <p className="text-sm text-text-muted">
            Manage inquiries, bug reports, and user support conversations.
          </p>
        </div>
      </div>

      {actionNotice && (
        <div className="flex items-center justify-between rounded-lg border border-income/30 bg-income/10 px-4 py-3 text-sm text-income">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-income hover:opacity-80"
            aria-label="Dismiss message"
          >
            &times;
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
              statusFilter === 'all'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-muted text-text hover:bg-surface-muted/80'
            }`}
          >
            All Tickets
          </button>
          {TICKET_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-muted text-text hover:bg-surface-muted/80'
              }`}
            >
              {TICKET_STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        {/* Search & Secondary Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <input
              type="search"
              placeholder="Search by ticket #, subject, or submitter..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-text placeholder-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              aria-label="Search tickets"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              aria-label="Filter by priority"
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-xs font-medium text-text focus:border-primary focus:outline-none"
            >
              <option value="all">All Priorities</option>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TICKET_PRIORITY_LABELS[p]} Priority
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              aria-label="Filter by category"
              className="rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-xs font-medium text-text focus:border-primary focus:outline-none"
            >
              <option value="all">All Categories</option>
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {TICKET_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingState message="Loading support tickets..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Tickets"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No Tickets Found"
          message="No support tickets match the selected filters or search query."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Ticket #
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Submitter
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Subject & Category
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Priority
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Created
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="px-5 py-4 font-mono text-xs font-bold text-heading">
                      {t.ticketNumber}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-heading">{t.name}</div>
                      <div className="text-xs text-text-muted">{t.email}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-heading line-clamp-1">{t.subject}</div>
                      <span className="text-[11px] text-text-muted capitalize">
                        {TICKET_CATEGORY_LABELS[t.category] || t.category}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs capitalize ${getPriorityBadgeClass(
                          t.priority,
                        )}`}
                      >
                        {formatTicketPriority(t.priority)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${getStatusBadgeClass(
                          t.status,
                        )}`}
                      >
                        {formatTicketStatus(t.status)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-text-muted">
                      {new Date(t.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button variant="secondary" size="sm" onClick={() => openTicketDetail(t)}>
                        View &amp; Reply
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-5 py-3">
              <span className="text-xs text-text-muted">
                Page {pagination.page} of {pagination.pages} ({pagination.total} tickets)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ticket Detail Drawer / Modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-detail-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-border p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-text-muted">
                    {selectedTicket.ticketNumber}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${getStatusBadgeClass(
                      selectedTicket.status,
                    )}`}
                  >
                    {formatTicketStatus(selectedTicket.status)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs capitalize ${getPriorityBadgeClass(
                      selectedTicket.priority,
                    )}`}
                  >
                    {formatTicketPriority(selectedTicket.priority)}
                  </span>
                </div>
                <h2 id="ticket-detail-title" className="mt-1 text-lg font-bold text-heading">
                  {selectedTicket.subject}
                </h2>
                <div className="text-xs text-text-muted mt-0.5">
                  From: <strong>{selectedTicket.name}</strong> ({selectedTicket.email}) ·{' '}
                  {new Date(selectedTicket.createdAt).toLocaleString()}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text"
                aria-label="Close details"
              >
                &times;
              </button>
            </div>

            {/* Status Selector Bar */}
            <div className="flex items-center justify-between bg-surface-muted px-5 py-2.5 border-b border-border">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Update Ticket Status
              </span>
              <div className="flex items-center gap-2">
                {TICKET_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      selectedTicket.status === st
                        ? 'bg-primary text-on-primary'
                        : 'border border-border bg-surface text-text hover:bg-surface-muted'
                    }`}
                  >
                    {TICKET_STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5 max-h-80">
              {(selectedTicket.messages || []).map((msg, idx) => {
                const isAdmin = msg.senderRole === 'admin';

                return (
                  <div
                    key={msg.id || idx}
                    className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 text-xs text-text-muted mb-1">
                      <span className="font-semibold text-text">{msg.senderName}</span>
                      {isAdmin && (
                        <span className="rounded bg-accent/20 px-1 py-0.2 text-[10px] font-bold text-accent">
                          STAFF
                        </span>
                      )}
                      <span>
                        ·{' '}
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div
                      className={`rounded-xl px-4 py-3 text-sm max-w-[85%] whitespace-pre-line leading-relaxed ${
                        isAdmin
                          ? 'bg-primary text-on-primary'
                          : 'border border-border bg-surface-muted text-text'
                      }`}
                    >
                      {msg.message}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reply Form */}
            <div className="border-t border-border bg-surface p-4">
              {replyError && (
                <div className="mb-3">
                  <FormAlert message={replyError} />
                </div>
              )}
              <form onSubmit={handleReplySubmit} className="space-y-3">
                <textarea
                  rows={3}
                  required
                  placeholder="Type a response to the user..."
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text placeholder-text-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-text-muted">
                    Submitting a reply will automatically mark this ticket as &ldquo;In
                    Progress&rdquo;
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedTicket(null)}>
                      Close
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={replySubmitting}
                      disabled={!replyMessage.trim()}
                    >
                      Send Reply
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
