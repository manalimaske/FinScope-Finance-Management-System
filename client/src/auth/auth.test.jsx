import { act, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.js';
import { SESSION_EXPIRED_EVENT } from '../api/client.js';
import { routes } from '../routes.jsx';
import { renderRoutes, signedInAuth, testUser } from '../test/renderWithProviders.jsx';
import { AuthProvider } from './AuthProvider.jsx';
import { homePathFor, loginPathFor, safeNextPath } from './redirects.js';

vi.mock('../api/auth.js');

const httpError = (status, code = 'X') =>
  new AxiosError(
    'fail',
    'ERR_BAD_RESPONSE',
    {},
    {},
    {
      status,
      data: { success: false, error: { code, message: `${code} message` } },
    },
  );

const withRealProvider = (app) => <AuthProvider>{app}</AuthProvider>;

beforeEach(() => {
  vi.mocked(authApi.getMe).mockReset();
});

describe('redirect helpers', () => {
  it.each([
    ['/app/settings/security', '/app/settings/security'],
    ['/app?tab=1', '/app?tab=1'],
    ['https://evil.example', '/fallback'],
    ['//evil.example', '/fallback'],
    ['/\\evil.example', '/fallback'],
    ['javascript:alert(1)', '/fallback'],
    [null, '/fallback'],
  ])('safeNextPath(%p) -> %p', (next, expected) => {
    expect(safeNextPath(next, '/fallback')).toBe(expected);
  });

  it('builds login links that remember where the user was', () => {
    expect(loginPathFor({ pathname: '/app/x', search: '?a=1' })).toBe(
      '/login?next=%2Fapp%2Fx%3Fa%3D1',
    );
    expect(loginPathFor({ pathname: '/app', search: '' }, { expired: true })).toBe(
      '/login?next=%2Fapp&reason=expired',
    );
    expect(homePathFor({ role: 'admin' })).toBe('/admin');
    expect(homePathFor({ role: 'user' })).toBe('/app');
  });
});

describe('AuthProvider + route guards', () => {
  it('shows a loading state, then the protected page for a signed-in user', async () => {
    let resolve;
    vi.mocked(authApi.getMe).mockReturnValue(new Promise((r) => (resolve = r)));
    renderRoutes(routes, { path: '/app/settings/security', wrapper: withRealProvider });
    expect(screen.getByRole('status')).toHaveTextContent('Checking your session');

    resolve(testUser);
    expect(await screen.findByRole('heading', { name: 'Security', level: 1 })).toBeVisible();
  });

  it('sends signed-out visitors to login, remembering the page', async () => {
    vi.mocked(authApi.getMe).mockRejectedValue(httpError(401, 'UNAUTHENTICATED'));
    const { router } = renderRoutes(routes, {
      path: '/app/settings/security',
      wrapper: withRealProvider,
    });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?next=%2Fapp%2Fsettings%2Fsecurity');
  });

  it('offers a retry when the session check fails for another reason', async () => {
    vi.mocked(authApi.getMe)
      .mockRejectedValueOnce(httpError(503, 'DB_UNAVAILABLE'))
      .mockResolvedValueOnce(testUser);
    renderRoutes(routes, { path: '/app/settings/security', wrapper: withRealProvider });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not check your session');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Security', level: 1 })).toBeVisible();
  });

  it('redirects to login with reason=expired when the session expires mid-use', async () => {
    vi.mocked(authApi.getMe).mockResolvedValue(testUser);
    const { router } = renderRoutes(routes, {
      path: '/app/settings/security',
      wrapper: withRealProvider,
    });
    await screen.findByRole('heading', { name: 'Security', level: 1 });

    act(() => window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)));

    expect(await screen.findByText('Your session has ended. Please sign in again.')).toBeVisible();
    expect(router.state.location.search).toBe('?next=%2Fapp%2Fsettings%2Fsecurity&reason=expired');
  });

  it('ignores the expiry event while still checking the session', async () => {
    vi.mocked(authApi.getMe).mockRejectedValue(httpError(401));
    const { router } = renderRoutes(routes, { path: '/app', wrapper: withRealProvider });
    act(() => window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)));
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(router.state.location.search).not.toContain('reason=expired');
  });

  it('keeps users out of the admin area and admins out of the user app', async () => {
    const asUser = renderRoutes(routes, { path: '/admin', auth: signedInAuth() });
    await waitFor(() => expect(asUser.router.state.location.pathname).toBe('/app/dashboard'));
    asUser.unmount();

    const admin = { ...testUser, role: 'admin' };
    const asAdmin = renderRoutes(routes, { path: '/app', auth: signedInAuth(admin) });
    await waitFor(() => expect(asAdmin.router.state.location.pathname).toBe('/admin/dashboard'));
    expect(screen.getByText('Admin')).toBeVisible();
  });

  it('sends signed-in users away from the sign-in pages', async () => {
    const { router } = renderRoutes(routes, { path: '/login', auth: signedInAuth() });
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/dashboard'));
  });

  it('public header shows Log in / Sign up when signed out and Open app when signed in', () => {
    const out = renderRoutes(routes, { path: '/' });
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
    out.unmount();

    renderRoutes(routes, { path: '/', auth: signedInAuth() });
    expect(screen.getByRole('link', { name: 'Open app' })).toHaveAttribute('href', '/app');
  });

  it('signs out from the app header and lands on the login page', async () => {
    vi.mocked(authApi.getMe).mockResolvedValue(testUser);
    vi.mocked(authApi.logout).mockResolvedValue({});
    const { router } = renderRoutes(routes, {
      path: '/app/settings/security',
      wrapper: withRealProvider,
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(authApi.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('still signs out locally when the network call fails', async () => {
    vi.mocked(authApi.getMe).mockResolvedValue(testUser);
    vi.mocked(authApi.logout).mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));
    renderRoutes(routes, { path: '/app/settings/security', wrapper: withRealProvider });
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
  });
});
