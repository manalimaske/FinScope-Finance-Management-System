import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');

const apiError = (status, code, message) =>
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

const section = (name) => screen.getByRole('region', { name });

beforeEach(() => vi.resetAllMocks());

function renderSecurity(auth = signedInAuth()) {
  return { ...renderRoutes(routes, { path: '/app/settings/security', auth }), auth };
}

describe('SecuritySettingsPage', () => {
  it('changes the password', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.changePassword).mockResolvedValue({ changed: true });
    renderSecurity();
    const form = section('Change password');
    await user.type(within(form).getByLabelText('Current password'), 'old-pass-1');
    await user.type(within(form).getByLabelText('New password'), 'new-pass-2');
    await user.type(within(form).getByLabelText('Confirm new password'), 'new-pass-2');
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(authApi.changePassword).toHaveBeenCalledWith({
      currentPassword: 'old-pass-1',
      newPassword: 'new-pass-2',
    });
    expect(await within(form).findByText(/Password changed/)).toBeVisible();
    expect(within(form).getByLabelText('Current password')).toHaveValue('');
  });

  it('blocks reusing the current password before calling the API', async () => {
    const user = userEvent.setup();
    renderSecurity();
    const form = section('Change password');
    await user.type(within(form).getByLabelText('Current password'), 'same-pass-1');
    await user.type(within(form).getByLabelText('New password'), 'same-pass-1');
    await user.type(within(form).getByLabelText('Confirm new password'), 'same-pass-1');
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(
      await within(form).findByText('New password must be different from your current password'),
    ).toBeVisible();
    expect(authApi.changePassword).not.toHaveBeenCalled();
  });

  it('shows a wrong current password from the server', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.changePassword).mockRejectedValue(
      apiError(400, 'INVALID_PASSWORD', 'Current password is incorrect.'),
    );
    renderSecurity();
    const form = section('Change password');
    await user.type(within(form).getByLabelText('Current password'), 'wrong-pass-1');
    await user.type(within(form).getByLabelText('New password'), 'new-pass-2');
    await user.type(within(form).getByLabelText('Confirm new password'), 'new-pass-2');
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'Current password is incorrect.',
    );
  });

  it('signs out of all devices and goes to login', async () => {
    const user = userEvent.setup();
    const { auth, router } = renderSecurity();
    await user.click(screen.getByRole('button', { name: 'Sign out of all devices' }));
    expect(auth.signOutEverywhere).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('deactivates after password confirmation', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.deactivateAccount).mockResolvedValue({ deactivated: true });
    const { auth, router } = renderSecurity();
    const area = section('Deactivate account');
    await user.click(within(area).getByRole('button', { name: 'Deactivate account' }));
    await user.click(within(area).getByRole('button', { name: 'Deactivate my account' }));
    expect(await within(area).findByText('Password is required')).toBeVisible();

    await user.type(within(area).getByLabelText('Confirm with your password'), 'secret-pass-1');
    await user.click(within(area).getByRole('button', { name: 'Deactivate my account' }));
    expect(authApi.deactivateAccount).toHaveBeenCalledWith('secret-pass-1');
    expect(auth.endSession).toHaveBeenCalled();
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('deletes only after typing DELETE exactly', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.deleteAccount).mockResolvedValue({ deleted: true });
    const { auth, router } = renderSecurity();
    const area = section('Delete account');
    await user.click(within(area).getByRole('button', { name: 'Delete account permanently' }));
    expect(within(area).getByText('This cannot be undone')).toBeVisible();

    await user.type(within(area).getByLabelText('Your password'), 'secret-pass-1');
    await user.type(within(area).getByLabelText('Type DELETE to confirm'), 'delete');
    await user.click(within(area).getByRole('button', { name: 'Delete everything' }));
    expect(
      await within(area).findByText('Type DELETE in capital letters to confirm'),
    ).toBeVisible();
    expect(authApi.deleteAccount).not.toHaveBeenCalled();

    await user.clear(within(area).getByLabelText('Type DELETE to confirm'));
    await user.type(within(area).getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.click(within(area).getByRole('button', { name: 'Delete everything' }));
    expect(authApi.deleteAccount).toHaveBeenCalledWith('secret-pass-1');
    expect(auth.endSession).toHaveBeenCalled();
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('keeps the account when the delete password is wrong', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.deleteAccount).mockRejectedValue(
      apiError(400, 'INVALID_PASSWORD', 'Password is incorrect.'),
    );
    const { auth } = renderSecurity();
    const area = section('Delete account');
    await user.click(within(area).getByRole('button', { name: 'Delete account permanently' }));
    await user.type(within(area).getByLabelText('Your password'), 'wrong-pass-1');
    await user.type(within(area).getByLabelText('Type DELETE to confirm'), 'DELETE');
    await user.click(within(area).getByRole('button', { name: 'Delete everything' }));
    expect(await within(area).findByText('Password is incorrect.')).toBeVisible();
    expect(auth.endSession).not.toHaveBeenCalled();
  });
});
