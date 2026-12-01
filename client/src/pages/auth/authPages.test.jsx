import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import { AuthProvider } from '../../auth/AuthProvider.jsx';
import { routes } from '../../routes.jsx';
import { fakeAuth, renderRoutes, testUser } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');

const TOKEN = 'A'.repeat(43);

const apiError = (status, code, message = `${code} message`) =>
  new AxiosError(
    'fail',
    'ERR_BAD_RESPONSE',
    {},
    {},
    {
      status,
      data: { success: false, error: { code, message } },
    },
  );

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, '', '/');
});

async function fillLogin(user, email = 'asha@finscope.test', password = 'secret-pass-1') {
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
}

describe('LoginPage', () => {
  it('validates inline before calling the API', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth();
    renderRoutes(routes, { path: '/login', auth });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Email is required')).toBeVisible();
    expect(screen.getByText('Password is required')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  // These go through the real AuthProvider (API mocked) so the route guards see the
  // signed-in state change, exactly as in the app.
  function renderSignedOut(path) {
    vi.mocked(authApi.getMe).mockRejectedValue(apiError(401, 'UNAUTHENTICATED'));
    return renderRoutes(routes, { path, wrapper: (app) => <AuthProvider>{app}</AuthProvider> });
  }

  it('signs in and goes to a safe "next" page', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockResolvedValue({ user: testUser });
    const { router } = renderSignedOut('/login?next=%2Fapp%2Fsettings%2Fsecurity');
    await screen.findByRole('heading', { name: 'Sign in' });
    await fillLogin(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(authApi.login).toHaveBeenCalledWith({
      email: 'asha@finscope.test',
      password: 'secret-pass-1',
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/settings/security'));
    expect(await screen.findByRole('heading', { name: 'Security', level: 1 })).toBeVisible();
  });

  it('ignores an external "next" and goes to the role home', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockResolvedValue({ user: { ...testUser, role: 'admin' } });
    const { router } = renderSignedOut('/login?next=https://evil.example');
    await screen.findByRole('heading', { name: 'Sign in' });
    await fillLogin(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/dashboard'));
  });

  it('shows the server error for wrong credentials and when rate limited', async () => {
    const user = userEvent.setup();
    const auth = fakeAuth({
      signIn: vi
        .fn()
        .mockRejectedValueOnce(
          apiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.'),
        )
        .mockRejectedValueOnce(apiError(429, 'RATE_LIMITED', 'Too many sign-in attempts.')),
    });
    renderRoutes(routes, { path: '/login', auth });
    await fillLogin(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many sign-in attempts.');
  });

  it('asks a self-deactivated user to confirm, then reactivates', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login)
      .mockRejectedValueOnce(apiError(409, 'REACTIVATION_REQUIRED'))
      .mockResolvedValueOnce({ user: testUser });
    const { router } = renderSignedOut('/login');
    await screen.findByRole('heading', { name: 'Sign in' });
    await fillLogin(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(await screen.findByRole('button', { name: 'Reactivate and sign in' }));
    expect(authApi.login).toHaveBeenLastCalledWith({
      email: 'asha@finscope.test',
      password: 'secret-pass-1',
      reactivate: true,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/settings/security'));
  });

  it('lets an unverified user request a new verification link', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.resendVerification).mockResolvedValue({});
    const auth = fakeAuth({
      signIn: vi.fn().mockRejectedValue(apiError(403, 'EMAIL_NOT_VERIFIED', 'Please verify.')),
    });
    renderRoutes(routes, { path: '/login', auth });
    await fillLogin(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(await screen.findByRole('button', { name: 'Send a new verification link' }));
    expect(authApi.resendVerification).toHaveBeenCalledWith('asha@finscope.test');
    expect(await screen.findByText(/We sent a new verification link/)).toBeVisible();
  });

  it('can show and hide the password', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/login' });
    const field = screen.getByLabelText('Password');
    expect(field).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
  });
});

describe('RegisterPage', () => {
  async function fill(user, overrides = {}) {
    const values = {
      name: 'Asha Rao',
      email: 'Asha@FinScope.test',
      password: 'secret-pass-1',
      confirm: 'secret-pass-1',
      ...overrides,
    };
    await user.type(screen.getByLabelText('Name'), values.name);
    await user.type(screen.getByLabelText('Email'), values.email);
    await user.type(screen.getByLabelText('Password'), values.password);
    await user.type(screen.getByLabelText('Confirm password'), values.confirm);
  }

  it('applies the shared password rules and checks the confirmation', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/register' });
    await fill(user, { password: 'onlyletters', confirm: 'different1' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Include at least one number')).toBeVisible();
    expect(screen.getByText('Passwords do not match')).toBeVisible();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('registers and shows the check-your-email page', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.register).mockResolvedValue({ message: 'ok' });
    const { router } = renderRoutes(routes, { path: '/register' });
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Asha Rao',
      email: 'Asha@FinScope.test',
      password: 'secret-pass-1',
    });
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/check-email');
    expect(screen.getByText(/asha@finscope\.test/)).toBeVisible();

    vi.mocked(authApi.resendVerification).mockResolvedValue({});
    await user.click(screen.getByRole('button', { name: 'Resend the link' }));
    expect(authApi.resendVerification).toHaveBeenCalledWith('asha@finscope.test');
    expect(await screen.findByText('We sent a new link. Please check your inbox.')).toBeVisible();
  });

  it('shows server validation errors', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.register).mockRejectedValue(
      apiError(429, 'RATE_LIMITED', 'Too many sign-ups.'),
    );
    renderRoutes(routes, { path: '/register' });
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many sign-ups.');
  });
});

describe('VerifyEmailPage', () => {
  it('verifies the token from the link once and removes it from the address bar', async () => {
    window.history.replaceState(null, '', `/verify-email#token=${TOKEN}`);
    vi.mocked(authApi.verifyEmail).mockResolvedValue({ verified: true });
    renderRoutes(routes, { path: '/verify-email' });
    expect(await screen.findByText('Email verified')).toBeVisible();
    expect(authApi.verifyEmail).toHaveBeenCalledTimes(1);
    expect(authApi.verifyEmail).toHaveBeenCalledWith(TOKEN);
    expect(window.location.hash).toBe('');
  });

  it('explains an expired or used link', async () => {
    window.history.replaceState(null, '', `/verify-email#token=${TOKEN}`);
    vi.mocked(authApi.verifyEmail).mockRejectedValue(
      apiError(400, 'TOKEN_INVALID', 'This link is invalid or has expired.'),
    );
    renderRoutes(routes, { path: '/verify-email' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This link is invalid or has expired.',
    );
  });

  it('handles a link without a token without calling the API', () => {
    renderRoutes(routes, { path: '/verify-email' });
    expect(screen.getByRole('alert')).toHaveTextContent('invalid or has expired');
    expect(authApi.verifyEmail).not.toHaveBeenCalled();
  });
});

describe('ForgotPasswordPage', () => {
  it('always shows the same confirmation', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.forgotPassword).mockResolvedValue({});
    renderRoutes(routes, { path: '/forgot-password' });
    await user.type(screen.getByLabelText('Email'), 'nobody@finscope.test');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText(/If an account exists for that email/)).toBeVisible();
    expect(authApi.forgotPassword).toHaveBeenCalledWith('nobody@finscope.test');
  });

  it('validates the email', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/forgot-password' });
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText('Enter a valid email address')).toBeVisible();
  });
});

describe('ResetPasswordPage', () => {
  it('sets a new password with the token from the link', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', `/reset-password#token=${TOKEN}`);
    vi.mocked(authApi.resetPassword).mockResolvedValue({ reset: true });
    renderRoutes(routes, { path: '/reset-password' });
    await user.type(screen.getByLabelText('New password'), 'brand-new-pass-7');
    await user.type(screen.getByLabelText('Confirm new password'), 'brand-new-pass-7');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(authApi.resetPassword).toHaveBeenCalledWith({
      token: TOKEN,
      password: 'brand-new-pass-7',
    });
    expect(await screen.findByText('Password updated')).toBeVisible();
  });

  it('shows an expired-link error with a way to get a new link', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', `/reset-password#token=${TOKEN}`);
    vi.mocked(authApi.resetPassword).mockRejectedValue(
      apiError(400, 'TOKEN_INVALID', 'This link is invalid or has expired.'),
    );
    renderRoutes(routes, { path: '/reset-password' });
    await user.type(screen.getByLabelText('New password'), 'brand-new-pass-7');
    await user.type(screen.getByLabelText('Confirm new password'), 'brand-new-pass-7');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid or has expired');
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('rejects a link without a token', () => {
    renderRoutes(routes, { path: '/reset-password' });
    expect(screen.getByRole('alert')).toHaveTextContent('This link is not valid');
  });
});
