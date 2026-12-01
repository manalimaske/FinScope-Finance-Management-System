import { useEffect, useState } from 'react';
import {
  ANNOUNCEMENT_TYPES,
  ANNOUNCEMENT_TYPE_LABELS,
  getAnnouncementTypeColor,
} from '@finscope/shared/admin';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  publishAnnouncement,
  unpublishAnnouncement,
  updateAnnouncement,
} from '../../api/admin.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Modal State
  const [modal, setModal] = useState({
    open: false,
    mode: 'create', // 'create' or 'edit'
    id: null,
    title: '',
    message: '',
    type: 'info',
    targetAudience: 'all',
    expiresAt: '',
    submitting: false,
    error: null,
  });

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    announcement: null,
    submitting: false,
  });

  useEffect(() => {
    document.title = 'Announcements · FinScope Admin';
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    listAnnouncements()
      .then((data) => {
        if (!active) return;
        setAnnouncements(data.announcements || []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.error?.message || err?.message || 'Failed to load announcements.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const openCreateModal = () => {
    setModal({
      open: true,
      mode: 'create',
      id: null,
      title: '',
      message: '',
      type: 'info',
      targetAudience: 'all',
      expiresAt: '',
      submitting: false,
      error: null,
    });
  };

  const openEditModal = (item) => {
    setModal({
      open: true,
      mode: 'edit',
      id: item.id,
      title: item.title,
      message: item.message,
      type: item.type || 'info',
      targetAudience: item.targetAudience || 'all',
      expiresAt: item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 10) : '',
      submitting: false,
      error: null,
    });
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!modal.title.trim() || !modal.message.trim()) {
      setModal((m) => ({ ...m, error: 'Title and message are required.' }));
      return;
    }

    setModal((m) => ({ ...m, submitting: true, error: null }));
    try {
      const payload = {
        title: modal.title.trim(),
        message: modal.message.trim(),
        type: modal.type,
        targetAudience: modal.targetAudience,
        expiresAt: modal.expiresAt ? modal.expiresAt : null,
      };

      if (modal.mode === 'create') {
        await createAnnouncement(payload);
        setActionNotice(`Announcement "${modal.title}" created successfully.`);
      } else {
        await updateAnnouncement(modal.id, payload);
        setActionNotice(`Announcement "${modal.title}" updated successfully.`);
      }
      setModal((m) => ({ ...m, open: false, submitting: false }));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setModal((m) => ({
        ...m,
        submitting: false,
        error: err?.response?.data?.error?.message || 'Failed to save announcement.',
      }));
    }
  };

  const handleTogglePublish = async (item) => {
    try {
      if (item.isPublished) {
        await unpublishAnnouncement(item.id);
        setActionNotice(`Announcement "${item.title}" unpublished.`);
      } else {
        await publishAnnouncement(item.id);
        setActionNotice(`Announcement "${item.title}" published to users.`);
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice(err?.response?.data?.error?.message || 'Failed to change publish status.');
    }
  };

  const handleDeleteSubmit = async () => {
    if (!deleteModal.announcement) return;
    setDeleteModal((m) => ({ ...m, submitting: true }));
    try {
      await deleteAnnouncement(deleteModal.announcement.id);
      setActionNotice(`Announcement deleted successfully.`);
      setDeleteModal({ open: false, announcement: null, submitting: false });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionNotice(err?.response?.data?.error?.message || 'Failed to delete announcement.');
      setDeleteModal((m) => ({ ...m, submitting: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">System Announcements</h1>
          <p className="text-sm text-text-muted">
            Broadcast service notices, release updates, and alert banners to active users.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Create Announcement
        </Button>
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

      {/* Content */}
      {loading ? (
        <LoadingState message="Loading announcements..." />
      ) : error ? (
        <ErrorState
          title="Failed to Load Announcements"
          message={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : announcements.length === 0 ? (
        <EmptyState
          title="No Announcements"
          message="No broadcast announcements exist. Create one to inform your users."
        />
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => {
            const typeStyle = getAnnouncementTypeColor(item.type);

            return (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-surface p-5 shadow-sm transition-colors hover:border-primary/30"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize border ${typeStyle.border} ${typeStyle.bg} ${typeStyle.text}`}
                      >
                        {item.type}
                      </span>
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-text-muted capitalize">
                        Target: {item.targetAudience}
                      </span>
                      {item.isPublished ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-income/10 px-2.5 py-0.5 text-xs font-semibold text-income">
                          <span className="h-1.5 w-1.5 rounded-full bg-income" />
                          Published
                        </span>
                      ) : (
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-text-muted">
                          Draft
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-heading">{item.title}</h2>
                    <p className="text-sm text-text whitespace-pre-line leading-relaxed">
                      {item.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted pt-1">
                      <span>Created {new Date(item.createdAt).toLocaleDateString()}</span>
                      {item.expiresAt && (
                        <span>Expires {new Date(item.expiresAt).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:self-start">
                    <Button
                      variant={item.isPublished ? 'secondary' : 'primary'}
                      size="sm"
                      onClick={() => handleTogglePublish(item)}
                    >
                      {item.isPublished ? 'Unpublish' : 'Publish'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(item)}>
                      Edit
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="text-expense border-expense/30 hover:bg-expense/10"
                      onClick={() =>
                        setDeleteModal({ open: true, announcement: item, submitting: false })
                      }
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="announcement-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="announcement-modal-title" className="text-lg font-bold text-heading">
              {modal.mode === 'create' ? 'Create Announcement' : 'Edit Announcement'}
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Configure system notice details and target audience.
            </p>

            {modal.error && (
              <div className="mt-4">
                <FormAlert message={modal.error} />
              </div>
            )}

            <form onSubmit={handleModalSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="announcement-title"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                >
                  Title *
                </label>
                <input
                  id="announcement-title"
                  type="text"
                  required
                  placeholder="e.g. Scheduled Maintenance Notice"
                  value={modal.title}
                  onChange={(e) => setModal((m) => ({ ...m, title: e.target.value, error: null }))}
                  className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="announcement-message"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                >
                  Message Body *
                </label>
                <textarea
                  id="announcement-message"
                  rows={4}
                  required
                  placeholder="Describe the update, timeline, or instructions for users..."
                  value={modal.message}
                  onChange={(e) =>
                    setModal((m) => ({ ...m, message: e.target.value, error: null }))
                  }
                  className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="announcement-type"
                    className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                  >
                    Tone / Type
                  </label>
                  <select
                    id="announcement-type"
                    value={modal.type}
                    onChange={(e) => setModal((m) => ({ ...m, type: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none"
                  >
                    {ANNOUNCEMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {ANNOUNCEMENT_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="announcement-target"
                    className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                  >
                    Target Audience
                  </label>
                  <select
                    id="announcement-target"
                    value={modal.targetAudience}
                    onChange={(e) => setModal((m) => ({ ...m, targetAudience: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none"
                  >
                    <option value="all">All Users</option>
                    <option value="active">Active Users Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="announcement-expiry"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                >
                  Expiration Date (Optional)
                </label>
                <input
                  id="announcement-expiry"
                  type="date"
                  value={modal.expiresAt}
                  onChange={(e) => setModal((m) => ({ ...m, expiresAt: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={modal.submitting}
                  onClick={() => setModal((m) => ({ ...m, open: false }))}
                >
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" isLoading={modal.submitting}>
                  {modal.mode === 'create' ? 'Create Announcement' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-announcement-title"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
            <h2 id="delete-announcement-title" className="text-lg font-bold text-heading">
              Delete Announcement
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Are you sure you want to delete &ldquo;
              <strong className="text-text">{deleteModal.announcement?.title}</strong>&rdquo;? This
              action cannot be undone.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={deleteModal.submitting}
                onClick={() =>
                  setDeleteModal({ open: false, announcement: null, submitting: false })
                }
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={deleteModal.submitting}
                onClick={handleDeleteSubmit}
                className="bg-expense text-on-primary hover:bg-expense/90"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
