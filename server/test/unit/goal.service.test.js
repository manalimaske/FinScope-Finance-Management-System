import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { SavingsGoal } from '../../src/models/SavingsGoal.js';
import { GoalContribution } from '../../src/models/GoalContribution.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { createGoalService } from '../../src/services/goal.service.js';

describe('Goal Service Unit Tests', () => {
  let goalService;
  let user1;
  let user2;

  beforeAll(async () => {
    await connectTestDb();
    goalService = createGoalService();

    user1 = await createUser({
      email: 'goal_user1@example.com',
      preferences: { timezone: 'UTC' },
    });

    user2 = await createUser({
      email: 'goal_user2@example.com',
      preferences: { timezone: 'UTC' },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await SavingsGoal.deleteMany({});
    await GoalContribution.deleteMany({});
    await ActivityLog.deleteMany({});
  });

  describe('createGoal', () => {
    it('creates a goal with valid future targetDate', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const goal = await goalService.createGoal(
        user1._id,
        {
          name: 'Emergency Fund',
          targetAmount: 10000000, // 100,000 INR
          targetDate: futureDate.toISOString(),
          initialSavedAmount: 2000000, // 20,000 INR
          notes: '6 months expenses',
        },
        {},
      );

      expect(goal).toBeDefined();
      expect(goal.id).toBeDefined();
      expect(goal.name).toBe('Emergency Fund');
      expect(goal.targetAmount).toBe(10000000);
      expect(goal.savedAmount).toBe(2000000);
      expect(goal.remainingAmount).toBe(8000000);
      expect(goal.progress).toBe(20);
      expect(goal.status).toBe('active');
    });

    it('rejects targetDate in the past with 400', async () => {
      const pastDate = new Date(Date.now() - 1000 * 60 * 60 * 24);

      await expect(
        goalService.createGoal(
          user1._id,
          {
            name: 'Old Goal',
            targetAmount: 500000,
            targetDate: pastDate.toISOString(),
          },
          {},
        ),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_TARGET_DATE',
      });
    });

    it('creates goal as completed if initialSavedAmount >= targetAmount', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const goal = await goalService.createGoal(
        user1._id,
        {
          name: 'Fully Funded Goal',
          targetAmount: 1000000,
          targetDate: futureDate.toISOString(),
          initialSavedAmount: 1000000,
        },
        {},
      );

      expect(goal.status).toBe('completed');
      expect(goal.completionNotificationSent).toBe(true);
      expect(goal.progress).toBe(100);
      expect(goal.remainingAmount).toBe(0);
    });
  });

  describe('listGoals and getGoalsSummary', () => {
    it('lists user goals and returns aggregated summary', async () => {
      const futureDate1 = new Date();
      futureDate1.setMonth(futureDate1.getMonth() + 6);
      const futureDate2 = new Date();
      futureDate2.setMonth(futureDate2.getMonth() + 12);

      const g1 = await goalService.createGoal(
        user1._id,
        {
          name: 'Goal 1',
          targetAmount: 5000000,
          targetDate: futureDate1.toISOString(),
          initialSavedAmount: 1000000,
        },
        {},
      );

      await goalService.createGoal(
        user1._id,
        {
          name: 'Goal 2',
          targetAmount: 10000000,
          targetDate: futureDate2.toISOString(),
          initialSavedAmount: 2000000,
        },
        {},
      );

      // Add contribution to g1
      await goalService.addContribution(user1._id, g1.id, { amount: 500000 }, {});

      const goals = await goalService.listGoals(user1._id);
      expect(goals).toHaveLength(2);
      expect(goals[0].name).toBe('Goal 1');
      expect(goals[0].savedAmount).toBe(1500000);
      expect(goals[0].contributionsCount).toBe(1);

      const summary = await goalService.getGoalsSummary(user1._id);
      expect(summary.totalTarget).toBe(15000000);
      expect(summary.totalSaved).toBe(3500000); // 1.5M (g1) + 2M (g2)
      expect(summary.counts.active).toBe(2);
      expect(summary.overallProgress).toBe(23.3);
    });
  });

  describe('contributions and auto-completion', () => {
    it('adds contribution, tracks progress, and triggers completion when target reached', async () => {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);

      const goal = await goalService.createGoal(
        user1._id,
        {
          name: 'Vacation',
          targetAmount: 1000000, // 10,000 INR
          targetDate: futureDate.toISOString(),
          initialSavedAmount: 0,
        },
        {},
      );

      // Add contribution below target
      const res1 = await goalService.addContribution(
        user1._id,
        goal.id,
        { amount: 600000, notes: 'First deposit' },
        {},
      );

      expect(res1.contribution.amount).toBe(600000);
      expect(res1.goal.savedAmount).toBe(600000);
      expect(res1.goal.progress).toBe(60);
      expect(res1.goal.status).toBe('active');

      // Add contribution reaching target
      const res2 = await goalService.addContribution(
        user1._id,
        goal.id,
        { amount: 400000, notes: 'Final deposit' },
        {},
      );

      expect(res2.goal.savedAmount).toBe(1000000);
      expect(res2.goal.progress).toBe(100);
      expect(res2.goal.remainingAmount).toBe(0);
      expect(res2.goal.status).toBe('completed');
      expect(res2.goal.completionNotificationSent).toBe(true);

      // Verify activity log has savings_goal_completed
      const completedLogs = await ActivityLog.find({
        userId: user1._id,
        event: 'savings_goal_completed',
      });
      expect(completedLogs).toHaveLength(1);

      // Revert status when contribution deleted
      await goalService.deleteContribution(user1._id, goal.id, res2.contribution.id, {});

      const updatedGoal = await goalService.getGoalById(user1._id, goal.id);
      expect(updatedGoal.savedAmount).toBe(600000);
      expect(updatedGoal.status).toBe('active');
    });
  });

  describe('cascade deletion & cross-user isolation', () => {
    it('deleting a goal deletes all its contributions', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const goal = await goalService.createGoal(
        user1._id,
        {
          name: 'To Delete',
          targetAmount: 500000,
          targetDate: futureDate.toISOString(),
        },
        {},
      );

      await goalService.addContribution(user1._id, goal.id, { amount: 100000 }, {});
      await goalService.addContribution(user1._id, goal.id, { amount: 100000 }, {});

      const contribsBefore = await GoalContribution.find({ goalId: goal.id });
      expect(contribsBefore).toHaveLength(2);

      await goalService.deleteGoal(user1._id, goal.id, {});

      const contribsAfter = await GoalContribution.find({ goalId: goal.id });
      expect(contribsAfter).toHaveLength(0);
    });

    it('enforces cross-user isolation: user2 cannot access user1 goal', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const goal = await goalService.createGoal(
        user1._id,
        {
          name: 'Private Goal',
          targetAmount: 500000,
          targetDate: futureDate.toISOString(),
        },
        {},
      );

      await expect(goalService.getGoalById(user2._id, goal.id)).rejects.toMatchObject({
        statusCode: 404,
        code: 'GOAL_NOT_FOUND',
      });

      await expect(
        goalService.addContribution(user2._id, goal.id, { amount: 100000 }, {}),
      ).rejects.toMatchObject({
        statusCode: 404,
        code: 'GOAL_NOT_FOUND',
      });
    });
  });
});
