import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchHealth } from '../api/health.js';
import { formatUptime } from '../lib/format.js';
import { routes } from '../routes.jsx';
import { renderRoutes } from '../test/renderWithProviders.jsx';

vi.mock('../api/health.js', () => ({ fetchHealth: vi.fn() }));

const healthy = {
  status: 'ok',
  db: 'connected',
  uptimeSeconds: 3725,
  timestamp: '2026-11-14T10:00:00.000Z',
};

function apiError(status, code, message) {
  const response = { status, data: { success: false, error: { code, message } } };
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', {}, {}, response);
}

beforeEach(() => {
  fetchHealth.mockReset();
});

describe('routing', () => {
  it('renders the home page at /', () => {
    renderRoutes(routes, { path: '/' });
    expect(
      screen.getByRole('heading', { level: 1, name: 'See your money clearly.' }),
    ).toBeVisible();
    expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();
  });

  it('renders a 404 page for unknown paths', () => {
    renderRoutes(routes, { path: '/no/such/page' });
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  });
});

describe('StatusPage', () => {
  it('shows a loading state, then the healthy status', async () => {
    let resolve;
    fetchHealth.mockReturnValue(new Promise((r) => (resolve = r)));
    renderRoutes(routes, { path: '/status' });
    expect(screen.getByRole('status')).toHaveTextContent('Checking system status');

    resolve(healthy);
    expect(await screen.findByRole('heading', { name: 'All systems operational' })).toBeVisible();
    expect(screen.getByText('Connected')).toBeVisible();
    expect(screen.getByText('1h 2m')).toHaveClass('font-mono');
  });

  it('explains when the database is down and can re-check', async () => {
    fetchHealth
      .mockRejectedValueOnce(apiError(503, 'DB_UNAVAILABLE', 'Database is disconnected'))
      .mockResolvedValueOnce(healthy);
    renderRoutes(routes, { path: '/status' });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Database unavailable');
    expect(alert).toHaveTextContent('Database is disconnected');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'All systems operational' })).toBeVisible();
    expect(fetchHealth).toHaveBeenCalledTimes(2);
  });

  it('explains when the API cannot be reached', async () => {
    fetchHealth.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));
    renderRoutes(routes, { path: '/status' });
    expect(await screen.findByRole('alert')).toHaveTextContent('API unreachable');
  });
});

describe('formatUptime', () => {
  it.each([
    [0, '0s'],
    [59, '59s'],
    [61, '1m 1s'],
    [3725, '1h 2m'],
    [93784, '1d 2h 3m'],
  ])('%p seconds -> %p', (seconds, expected) => {
    expect(formatUptime(seconds)).toBe(expected);
  });
});
