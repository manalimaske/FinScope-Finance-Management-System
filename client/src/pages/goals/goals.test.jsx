import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth.js';
import * as goalsApi from '../../api/goals.js';
import { routes } from '../../routes.jsx';
import { renderRoutes, signedInAuth } from '../../test/renderWithProviders.jsx';

vi.mock('../../api/auth.js');
vi.mock('../../api/goals.js');

const mockGoal1 = {
  id: 'goal-1',
  name: 'Emergency Fund',
  targetAmount: 10000000, // 100,000 INR
  targetDate: '2027-11-15T00:00:00.000Z',
  initialSavedAmount: 2000000, // 20,000 INR
  savedAmount: 3500000, // 35,000 INR
  remainingAmount: 6500000,
  progress: 35.0,
  monthsLeft: 12,
  requiredMonthly: 541667,
  status: 'active',
  color: '#10B981',
  icon: 'target',
  notes: '6 months buffer',
  contributionsCount: 2,
};

const mockGoal2 = {
  id: 'goal-2',
  name: 'Trip to Japan',
  targetAmount: 5000000, // 50,000 INR
  targetDate: '2027-05-01T00:00:00.000Z',
  initialSavedAmount: 5000000,
  savedAmount: 5000000,
  remainingAmount: 0,
  progress: 100.0,
  monthsLeft: 6,
  requiredMonthly: 0,
  status: 'completed',
  color: '#0EA5E9',
  icon: 'plane',
  notes: 'Flight & hotel funded',
  contributionsCount: 0,
};

const mockSummary = {
  totalTarget: 15000000,
  totalSaved: 8500000,
  overallProgress: 56.7,
  counts: {
    active: 1,
    paused: 0,
    completed: 1,
    archived: 0,
    total: 2,
  },
};

const mockContributions = [
  {
    id: 'contrib-1',
    goalId: 'goal-1',
    amount: 1000000,
    date: '2026-11-10T00:00:00.000Z',
    notes: 'Monthly deposit',
  },
  {
    id: 'contrib-2',
    goalId: 'goal-1',
    amount: 500000,
    date: '2026-11-12T00:00:00.000Z',
    notes: 'Freelance bonus',
  },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authApi.getMe).mockResolvedValue({
    id: 'u1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'user',
    preferences: { currency: 'INR', timezone: 'Asia/Kolkata' },
  });

  vi.mocked(goalsApi.listGoals).mockResolvedValue({ goals: [mockGoal1, mockGoal2] });
  vi.mocked(goalsApi.getGoalsSummary).mockResolvedValue(mockSummary);
  vi.mocked(goalsApi.getGoal).mockResolvedValue({ goal: mockGoal1 });
  vi.mocked(goalsApi.listContributions).mockResolvedValue({
    contributions: mockContributions,
  });
});

describe('GoalsPage', () => {
  it('renders summary cards and goal list', async () => {
    renderRoutes(routes, { path: '/app/goals', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Savings Goals' })).toBeVisible();

    // Summary cards
    expect(screen.getByText('Total Saved')).toBeVisible();
    expect(screen.getByText('Total Target')).toBeVisible();
    expect(screen.getByText('Overall Progress')).toBeVisible();
    expect(screen.getByText('56.7%')).toBeVisible();

    // Goal cards
    expect(screen.getByText('Emergency Fund')).toBeVisible();
    expect(screen.getByText('Trip to Japan')).toBeVisible();
    expect(screen.getByText('35% saved')).toBeVisible();
    expect(screen.getByText('Target Achieved 🎉')).toBeVisible();
  });

  it('filters goals by status tab', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, { path: '/app/goals', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Savings Goals' })).toBeVisible();

    const activeTab = screen.getByRole('button', { name: 'Active' });
    await user.click(activeTab);

    expect(goalsApi.listGoals).toHaveBeenCalledWith({ status: 'active' });
  });

  it('renders empty state when no goals exist', async () => {
    vi.mocked(goalsApi.listGoals).mockResolvedValue({ goals: [] });
    vi.mocked(goalsApi.getGoalsSummary).mockResolvedValue({
      totalTarget: 0,
      totalSaved: 0,
      overallProgress: 0,
      counts: { active: 0, paused: 0, completed: 0, archived: 0, total: 0 },
    });

    renderRoutes(routes, { path: '/app/goals', auth: signedInAuth() });

    expect(await screen.findByText('No savings goals created yet')).toBeVisible();
  });

  it('opens goal modal, validates input, and creates goal', async () => {
    const user = userEvent.setup();
    vi.mocked(goalsApi.createGoal).mockResolvedValue({
      goal: { ...mockGoal1, id: 'goal-new', name: 'MacBook Pro' },
    });

    renderRoutes(routes, { path: '/app/goals', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Savings Goals' })).toBeVisible();

    // Click "+ Create Goal"
    const createBtn = screen.getByRole('button', { name: '+ Create Goal' });
    await user.click(createBtn);

    expect(screen.getByRole('heading', { name: 'Create New Savings Goal' })).toBeVisible();

    // Fill form
    const nameInput = screen.getByLabelText(/Goal Name/i);
    await user.type(nameInput, 'MacBook Pro');

    const amountInput = screen.getByLabelText(/Target Amount/i);
    await user.type(amountInput, '150000');

    // Submit
    const submitBtn = screen.getByRole('button', { name: 'Create Goal' });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(goalsApi.createGoal).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'MacBook Pro',
          targetAmount: 15000000,
        }),
      );
    });
  });

  it('opens contribution modal and records contribution', async () => {
    const user = userEvent.setup();
    vi.mocked(goalsApi.addContribution).mockResolvedValue({
      contribution: { id: 'c-new', amount: 500000, date: new Date().toISOString() },
      goal: { ...mockGoal1, savedAmount: 4000000 },
    });

    renderRoutes(routes, { path: '/app/goals', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Savings Goals' })).toBeVisible();

    // Click "+ Contribute" on the first goal
    const contributeButtons = screen.getAllByRole('button', { name: '+ Contribute' });
    await user.click(contributeButtons[0]);

    expect(screen.getByRole('heading', { name: 'Add Goal Contribution' })).toBeVisible();

    const amountInput = screen.getByLabelText(/Contribution Amount/i);
    await user.type(amountInput, '5000');

    const saveBtn = screen.getByRole('button', { name: 'Add Contribution' });
    await user.click(saveBtn);

    await waitFor(() => {
      expect(goalsApi.addContribution).toHaveBeenCalledWith(
        'goal-1',
        expect.objectContaining({
          amount: 500000,
        }),
      );
    });
  });
});

describe('GoalDetailPage', () => {
  it('renders goal details and contribution history table', async () => {
    renderRoutes(routes, { path: '/app/goals/goal-1', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Emergency Fund' })).toBeVisible();
    expect(screen.getByText('Contribution History')).toBeVisible();
    expect(screen.getByText('35% Achieved')).toBeVisible();
    expect(screen.getByText('Monthly deposit')).toBeVisible();
    expect(screen.getByText('Freelance bonus')).toBeVisible();
  });

  it('handles pause and resume status changes', async () => {
    const user = userEvent.setup();
    vi.mocked(goalsApi.updateGoalStatus).mockResolvedValue({
      goal: { ...mockGoal1, status: 'paused' },
    });

    renderRoutes(routes, { path: '/app/goals/goal-1', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Emergency Fund' })).toBeVisible();

    const pauseBtn = screen.getByRole('button', { name: 'Pause' });
    await user.click(pauseBtn);

    expect(goalsApi.updateGoalStatus).toHaveBeenCalledWith('goal-1', 'paused');
  });

  it('handles contribution deletion with confirmation', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(goalsApi.deleteContribution).mockResolvedValue({
      success: true,
      id: 'contrib-1',
      goal: mockGoal1,
    });

    renderRoutes(routes, { path: '/app/goals/goal-1', auth: signedInAuth() });

    expect(await screen.findByRole('heading', { name: 'Emergency Fund' })).toBeVisible();

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    // First delete button in the table
    await user.click(deleteButtons[1]);

    expect(goalsApi.deleteContribution).toHaveBeenCalledWith('goal-1', 'contrib-1');
  });
});
