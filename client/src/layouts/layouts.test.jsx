import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoutes } from '../test/renderWithProviders.jsx';
import AdminLayout from './AdminLayout.jsx';
import AppLayout from './AppLayout.jsx';
import PublicLayout from './PublicLayout.jsx';

const appNav = [
  { to: '/app', label: 'Overview', end: true },
  { to: '/app/reports', label: 'Reports' },
];

function routesFor(layout) {
  return [
    {
      path: '/',
      element: <PublicLayout />,
      children: [{ index: true, element: <p>public page</p> }],
    },
    {
      path: '/app',
      element:
        layout === 'admin' ? <AdminLayout navItems={appNav} /> : <AppLayout navItems={appNav} />,
      children: [
        { index: true, element: <p>overview page</p> },
        { path: 'reports', element: <p>reports page</p> },
      ],
    },
  ];
}

function expectToggleIsLastHeaderItem() {
  const header = screen.getByRole('banner');
  const toggle = within(header).getByTestId('theme-toggle');
  const row = toggle.parentElement;
  expect(row.lastElementChild).toBe(toggle);
}

describe('PublicLayout', () => {
  it('renders the page with the theme toggle as the right-most header item', () => {
    renderRoutes(routesFor('app'), { path: '/' });
    expect(screen.getByText('public page')).toBeInTheDocument();
    expectToggleIsLastHeaderItem();
    expect(screen.getByRole('link', { name: 'System status' })).toHaveAttribute('href', '/status');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });
});

describe.each(['app', 'admin'])('%s layout', (layout) => {
  it('renders nav, page and toggle as the right-most header item', () => {
    renderRoutes(routesFor(layout), { path: '/app' });
    expect(screen.getByText('overview page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expectToggleIsLastHeaderItem();
  });

  it('opens the mobile drawer, closes it with Escape and on navigation', async () => {
    const user = userEvent.setup();
    renderRoutes(routesFor(layout), { path: '/app' });
    const menu = screen.getByRole('button', { name: 'Open navigation' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');

    await user.click(menu);
    expect(screen.getByRole('button', { name: 'Close navigation', expanded: true })).toBeVisible();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    await user.click(screen.getByRole('button', { name: 'Open navigation' }));
    await user.click(screen.getByRole('link', { name: 'Reports' }));
    expect(screen.getByText('reports page')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});

describe('AdminLayout', () => {
  it('marks the area as admin', () => {
    renderRoutes(routesFor('admin'), { path: '/app' });
    expect(within(screen.getByRole('banner')).getByText('Admin')).toBeInTheDocument();
  });
});
