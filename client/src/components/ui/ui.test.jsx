import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Button from './Button.jsx';
import EmptyState from './EmptyState.jsx';
import ErrorState from './ErrorState.jsx';
import LoadingState from './LoadingState.jsx';

describe('Button', () => {
  it('defaults to type="button" and fires clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is disabled and busy while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('state components', () => {
  it('LoadingState announces politely', () => {
    render(<LoadingState label="Loading accounts…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading accounts…');
  });

  it('EmptyState shows title, description and action', () => {
    render(
      <EmptyState
        title="No accounts yet"
        description="Add your first account."
        action={<Button>Add account</Button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'No accounts yet' })).toBeVisible();
    expect(screen.getByText('Add your first account.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add account' })).toBeVisible();
  });

  it('ErrorState is an alert with an optional retry', async () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Failed" message="Could not load." onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
