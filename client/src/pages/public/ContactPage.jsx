import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
} from '@finscope/shared/admin';
import { createContactTicket } from '../../api/public.js';
import { useAuth } from '../../auth/authContext.js';
import FormAlert from '../../components/form/FormAlert.jsx';
import Button from '../../components/ui/Button.jsx';

const FAQS = [
  {
    q: 'How do I reset my account password?',
    a: 'You can use the "Forgot password" link on the sign-in page. An email will be delivered with a secure single-use reset token valid for 1 hour.',
  },
  {
    q: 'Can I export my data for tax or spreadsheet reporting?',
    a: 'Yes. Visit Reports in your dashboard to download formula-escaped CSV files and PDF financial summaries, or visit Profile Settings to perform a full GDPR JSON data export.',
  },
  {
    q: 'How do budget alert thresholds work?',
    a: 'FinScope tracks your monthly spending and automatically notifies you when category expenses cross 50%, 75%, 90%, and 100% of your allocated budget cap.',
  },
  {
    q: 'Can administrators see my bank balances or transactions?',
    a: 'Never. FinScope enforces strict cryptographic and architectural privacy isolation. Platform admins can only view operational system telemetry and cannot query user ledger entries.',
  },
];

export default function ContactPage() {
  const { user } = useAuth();

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    category: 'general',
    priority: 'normal',
    subject: '',
    message: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [submittedTicket, setSubmittedTicket] = useState(null);

  const [lastUser, setLastUser] = useState(user);
  if (user !== lastUser) {
    setLastUser(user);
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
      }));
    }
  }

  useEffect(() => {
    document.title = 'Contact & Support · FinScope';
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.subject.trim() || !form.message.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const data = await createContactTicket({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        category: form.category,
        priority: form.priority,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });

      setSubmittedTicket(data.ticket);
      setForm({
        name: user?.name || '',
        email: user?.email || '',
        category: 'general',
        priority: 'normal',
        subject: '',
        message: '',
      });
    } catch (err) {
      if (err?.response?.status === 429) {
        setError('Too many requests. Please wait a few moments before submitting another ticket.');
      } else {
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            'Failed to submit your support inquiry. Please try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      {/* Header */}
      <div className="max-w-2xl space-y-3">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          Support Center
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-heading sm:text-5xl">
          Get in touch with our team.
        </h1>
        <p className="text-base text-text-muted leading-relaxed">
          Have an inquiry, encounter a bug, or have a feature request? Submit a ticket below and our
          support team will get back to you promptly.
        </p>
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-12">
        {/* Contact Form Column */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
            {submittedTicket ? (
              <div className="py-8 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-income/10 text-income">
                  <svg
                    className="h-8 w-8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-heading">Inquiry Submitted!</h2>
                <p className="text-sm text-text-muted max-w-md mx-auto leading-relaxed">
                  Thank you for reaching out. Your ticket has been logged into our support queue.
                </p>
                <div className="inline-block rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm">
                  <span className="text-xs text-text-muted uppercase tracking-wider block">
                    Ticket Reference
                  </span>
                  <span className="font-mono text-base font-bold text-primary">
                    {submittedTicket.ticketNumber}
                  </span>
                </div>
                <div className="pt-4">
                  <Button variant="secondary" onClick={() => setSubmittedTicket(null)}>
                    Submit Another Inquiry
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <h2 className="text-xl font-bold text-heading">Submit Support Ticket</h2>
                <p className="text-xs text-text-muted">
                  Required fields are marked with an asterisk (*).
                </p>

                {error && <FormAlert message={error} />}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ticket-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                    >
                      Your Name *
                    </label>
                    <input
                      id="ticket-name"
                      type="text"
                      required
                      placeholder="Jane Doe"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ticket-email"
                      className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                    >
                      Email Address *
                    </label>
                    <input
                      id="ticket-email"
                      type="email"
                      required
                      placeholder="jane@example.com"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ticket-category"
                      className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                    >
                      Inquiry Category
                    </label>
                    <select
                      id="ticket-category"
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none"
                    >
                      {TICKET_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {TICKET_CATEGORY_LABELS[cat] || cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ticket-priority"
                      className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                    >
                      Priority Level
                    </label>
                    <select
                      id="ticket-priority"
                      value={form.priority}
                      onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                      className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none"
                    >
                      {TICKET_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {TICKET_PRIORITY_LABELS[p] || p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ticket-subject"
                    className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                  >
                    Subject *
                  </label>
                  <input
                    id="ticket-subject"
                    type="text"
                    required
                    maxLength={200}
                    placeholder="Brief summary of the issue or question..."
                    value={form.subject}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ticket-message"
                    className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1"
                  >
                    Message Details *
                  </label>
                  <textarea
                    id="ticket-message"
                    required
                    rows={5}
                    maxLength={2000}
                    placeholder="Provide details, error messages, or steps to reproduce..."
                    value={form.message}
                    onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-surface-muted p-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full sm:w-auto"
                    isLoading={submitting}
                  >
                    Submit Inquiry
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Self-Help / FAQ Column */}
        <div className="space-y-6 lg:col-span-5">
          {/* Quick status pill */}
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="text-base font-semibold text-heading">System Availability</h2>
            <p className="mt-1 text-xs text-text-muted">
              FinScope services and database clusters are monitored continuously.
            </p>
            <div className="mt-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-income/10 px-2.5 py-0.5 text-xs font-semibold text-income">
                <span className="h-2 w-2 rounded-full bg-income animate-pulse" />
                All Systems Operational
              </span>
              <Link to="/status" className="text-xs font-semibold text-primary hover:underline">
                View Status Page &rarr;
              </Link>
            </div>
          </div>

          {/* Instant Answers / FAQs */}
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h2 className="text-base font-semibold text-heading">Frequently Asked Questions</h2>
            <div className="mt-4 divide-y divide-border">
              {FAQS.map((faq, idx) => (
                <div key={idx} className="py-3.5">
                  <h3 className="text-xs font-bold text-heading">{faq.q}</h3>
                  <p className="mt-1 text-xs text-text-muted leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
