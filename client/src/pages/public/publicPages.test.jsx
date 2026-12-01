import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as publicApi from '../../api/public.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/public.js', () => ({
  createContactTicket: vi.fn(),
  getActiveAnnouncements: vi.fn(),
}));

const mockUser = {
  id: 'user-123',
  _id: 'user-123',
  name: 'Alex Morgan',
  email: 'alex@example.com',
  role: 'user',
};

describe('Public Website Pages (Module 14)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('AboutPage', () => {
    it('renders mission, engineering principles, and architecture', () => {
      renderRoutes(routes, { path: '/about' });

      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Empowering personal financial sovereignty/i,
        }),
      ).toBeInTheDocument();

      expect(screen.getByText('Guiding Principles')).toBeInTheDocument();
      expect(screen.getByText('Exact Integer Arithmetic')).toBeInTheDocument();
      expect(screen.getByText('Zero-Knowledge Financial Privacy')).toBeInTheDocument();
      expect(screen.getByText('Proactive Early Warnings')).toBeInTheDocument();
      expect(screen.getByText('Engineered for Reliability')).toBeInTheDocument();
    });
  });

  describe('FeaturesPage', () => {
    it('renders 6 financial pillars and comparison matrix', () => {
      renderRoutes(routes, { path: '/features' });

      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Everything required to master your personal economy/i,
        }),
      ).toBeInTheDocument();

      expect(screen.getByText('Multi-Account Unified Balance Hub')).toBeInTheDocument();
      expect(screen.getByText('Smart Categorization & Inflow Tracking')).toBeInTheDocument();
      expect(screen.getByText('Proactive Multi-Threshold Budgeting')).toBeInTheDocument();
      expect(screen.getByText('Milestone-Driven Savings Goals')).toBeInTheDocument();
      expect(screen.getByText('Idempotent Recurring Engine')).toBeInTheDocument();
      expect(screen.getByText('Audit-Ready Reports & Exports')).toBeInTheDocument();

      // Comparison table
      expect(screen.getByText('How FinScope Compares')).toBeInTheDocument();
      expect(screen.getByText('Integer Precision Math')).toBeInTheDocument();
    });
  });

  describe('ContactPage', () => {
    it('renders contact ticket form, FAQ items, and pre-fills user info when authenticated', () => {
      renderRoutes(routes, {
        path: '/contact',
        auth: signedInAuth(mockUser),
      });

      expect(
        screen.getByRole('heading', { level: 1, name: /Get in touch with our team/i }),
      ).toBeInTheDocument();

      expect(screen.getByLabelText(/Your Name/i)).toHaveValue('Alex Morgan');
      expect(screen.getByLabelText(/Email Address/i)).toHaveValue('alex@example.com');
      expect(screen.getByText('Frequently Asked Questions')).toBeInTheDocument();
    });

    it('submits contact ticket and shows confirmation reference code', async () => {
      const user = userEvent.setup();
      publicApi.createContactTicket.mockResolvedValueOnce({
        ticket: {
          id: 'ticket-1',
          ticketNumber: 'TCK-892104-512',
          subject: 'Question regarding budget cycles',
          status: 'open',
        },
      });

      renderRoutes(routes, { path: '/contact' });

      await user.type(screen.getByLabelText(/Your Name/i), 'Jane Doe');
      await user.type(screen.getByLabelText(/Email Address/i), 'jane@example.com');
      await user.type(screen.getByLabelText(/Subject/i), 'Question regarding budget cycles');
      await user.type(
        screen.getByLabelText(/Message Details/i),
        'Can I configure a cycle that starts on the 15th of the month?',
      );

      await user.click(screen.getByRole('button', { name: /Submit Inquiry/i }));

      await waitFor(() => {
        expect(publicApi.createContactTicket).toHaveBeenCalledWith({
          name: 'Jane Doe',
          email: 'jane@example.com',
          category: 'general',
          priority: 'normal',
          subject: 'Question regarding budget cycles',
          message: 'Can I configure a cycle that starts on the 15th of the month?',
        });
      });

      expect(await screen.findByText('Inquiry Submitted!')).toBeInTheDocument();
      expect(screen.getByText('TCK-892104-512')).toBeInTheDocument();
    });

    it('displays error message when ticket submission is rate limited', async () => {
      const user = userEvent.setup();
      publicApi.createContactTicket.mockRejectedValueOnce({
        response: { status: 429, data: { error: { message: 'Too many requests' } } },
      });

      renderRoutes(routes, { path: '/contact' });

      await user.type(screen.getByLabelText(/Your Name/i), 'Spam User');
      await user.type(screen.getByLabelText(/Email Address/i), 'spam@example.com');
      await user.type(screen.getByLabelText(/Subject/i), 'Repeated ticket');
      await user.type(screen.getByLabelText(/Message Details/i), 'Testing rate limit');

      await user.click(screen.getByRole('button', { name: /Submit Inquiry/i }));

      expect(
        await screen.findByText(/Too many requests. Please wait a few moments/i),
      ).toBeInTheDocument();
    });
  });

  describe('PublicLayout Navigation', () => {
    it('renders desktop navigation links and open app when authenticated', () => {
      renderRoutes(routes, {
        path: '/',
        auth: signedInAuth(mockUser),
      });

      expect(screen.getByRole('link', { name: 'Features' })).toHaveAttribute('href', '/features');
      expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
      expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute('href', '/contact');
      expect(screen.getByRole('link', { name: 'Open app' })).toBeInTheDocument();
    });

    it('renders log in and sign up links when anonymous', () => {
      renderRoutes(routes, { path: '/' });

      expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
      expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
    });

    it('opens and closes mobile navigation drawer', async () => {
      const user = userEvent.setup();
      renderRoutes(routes, { path: '/' });

      const menuBtn = screen.getByRole('button', { name: 'Open navigation' });
      await user.click(menuBtn);

      expect(screen.getByRole('navigation', { name: 'Mobile Navigation' })).toBeInTheDocument();

      // Close button
      const closeBtn = screen.getByRole('button', { name: 'Close navigation' });
      await user.click(closeBtn);

      await waitFor(() => {
        expect(
          screen.queryByRole('navigation', { name: 'Mobile Navigation' }),
        ).not.toBeInTheDocument();
      });
    });
  });
});
