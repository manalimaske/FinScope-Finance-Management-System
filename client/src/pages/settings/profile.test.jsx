import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import * as profileApi from '../../api/profile.js';
import * as setupApi from '../../api/setup.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/profile.js');
vi.mock('../../api/setup.js');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'user',
    preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
  });
});

describe('ProfileSettingsPage and SetupWizardPage', () => {
  it('renders profile details and saves new name', async () => {
    const user = userEvent.setup();
    vi.mocked(profileApi.updateProfile).mockResolvedValue({
      user: {
        id: 'u1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'user',
        preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
      },
    });

    renderRoutes(routes, { path: '/app/settings/profile', auth: signedInAuth() });

    expect(screen.getByRole('heading', { name: 'Profile & Preferences' })).toBeVisible();
    const nameInput = screen.getByLabelText('Full Name');
    expect(nameInput).toHaveValue('Asha Rao');

    await user.clear(nameInput);
    await user.type(nameInput, 'Jane Doe');
    await user.click(screen.getByRole('button', { name: 'Save Name' }));

    expect(profileApi.updateProfile).toHaveBeenCalledWith({ name: 'Jane Doe' });
    expect(await screen.findByText('Profile name updated successfully.')).toBeVisible();
  });

  it('renders setup wizard and allows skipping setup', async () => {
    const user = userEvent.setup();
    vi.mocked(setupApi.skipSetup).mockResolvedValue({
      user: {
        id: 'u1',
        name: 'Alex Taylor',
        setupCompleted: true,
      },
    });

    renderRoutes(routes, { path: '/setup', auth: signedInAuth() });

    expect(screen.getByText('Welcome! Set Your Region')).toBeVisible();
    const skipButton = screen.getByRole('button', { name: 'Skip for now' });
    await user.click(skipButton);

    expect(setupApi.skipSetup).toHaveBeenCalled();
  });
});
