import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { AuthContext } from '../auth/authContext.js';
import { ThemeProvider } from '../theme/ThemeProvider.jsx';

export const testUser = Object.freeze({
  id: '6560f1f0c2a4b1a2b3c4d5e6',
  name: 'Asha Rao',
  email: 'asha@finscope.test',
  role: 'user',
  emailVerified: true,
  createdAt: '2026-11-01T10:00:00.000Z',
  lastLoginAt: '2026-11-14T10:00:00.000Z',
});

/** A fixed auth state for tests that do not exercise AuthProvider itself. */
export function fakeAuth(overrides = {}) {
  const auth = {
    status: 'anonymous',
    user: null,
    sessionExpired: false,
    signIn: vi.fn(),
    signOut: vi.fn().mockImplementation(() => {
      auth.status = 'anonymous';
      auth.user = null;
      return Promise.resolve();
    }),
    signOutEverywhere: vi.fn().mockImplementation(() => {
      auth.status = 'anonymous';
      auth.user = null;
      return Promise.resolve();
    }),
    endSession: vi.fn().mockImplementation(() => {
      auth.status = 'anonymous';
      auth.user = null;
    }),
    reload: vi.fn(),
    ...overrides,
  };
  return auth;
}

export function signedInAuth(user = testUser, overrides = {}) {
  return fakeAuth({ status: 'authenticated', user, ...overrides });
}

export function renderRoutes(routes, { path = '/', auth = fakeAuth(), wrapper } = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const app = <RouterProvider router={router} />;
  const result = render(
    <ThemeProvider>
      {wrapper ? wrapper(app) : <AuthContext.Provider value={auth}>{app}</AuthContext.Provider>}
    </ThemeProvider>,
  );
  return { ...result, router, auth };
}
