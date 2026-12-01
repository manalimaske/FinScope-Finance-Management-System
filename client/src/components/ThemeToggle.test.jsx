import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installMatchMedia } from '../test/matchMedia.js';
import { ThemeProvider } from '../theme/ThemeProvider.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const renderToggle = () =>
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );

const visibleIcon = (button) =>
  [...button.querySelectorAll('svg')].find((svg) => svg.classList.contains('opacity-100')).dataset
    .icon;

describe('ThemeToggle', () => {
  it('shows a moon and offers dark mode in the day theme', () => {
    renderToggle();
    const button = screen.getByRole('button', { name: 'Switch to dark theme' });
    expect(visibleIcon(button)).toBe('moon');
    expect(button).toHaveClass('h-10', 'w-10', 'rounded-full');
  });

  it('shows a sun and offers light mode in the night theme', () => {
    installMatchMedia(true);
    renderToggle();
    const button = screen.getByRole('button', { name: 'Switch to light theme' });
    expect(visibleIcon(button)).toBe('sun');
  });

  it('switches theme on click', async () => {
    renderToggle();
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('works from the keyboard with Enter and Space', async () => {
    const user = userEvent.setup();
    renderToggle();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(document.documentElement).toHaveClass('dark');
    await user.keyboard(' ');
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('has a visible keyboard focus ring and 200ms transitions', () => {
    renderToggle();
    const button = screen.getByRole('button');
    expect(button.className).toContain('focus-visible:ring-2');
    expect(button.className).toContain('duration-200');
  });
});
