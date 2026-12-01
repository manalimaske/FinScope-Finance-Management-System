import mongoose from 'mongoose';
import {
  calculateGoalProgress,
  calculateGoalRemaining,
  calculateMonthsLeft,
  calculateRequiredMonthly,
  GOAL_STATUS_ACTIVE,
  GOAL_STATUS_COMPLETED,
} from '@finscope/shared/goals';
import { SavingsGoal, toPublicGoal } from '../models/SavingsGoal.js';
import { GoalContribution, toPublicContribution } from '../models/GoalContribution.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';

export function createGoalService({ notificationService } = {}) {
  async function getUserTimezone(userId) {
    const user = await User.findById(userId).lean();
    return user?.preferences?.timezone ?? 'Asia/Kolkata';
  }

  async function getGoalContributionsSum(goalId, userId) {
    const result = await GoalContribution.aggregate([
      {
        $match: {
          goalId: new mongoose.Types.ObjectId(goalId),
          userId: new mongoose.Types.ObjectId(userId),
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);
    return {
      total: result[0]?.total ?? 0,
      count: result[0]?.count ?? 0,
    };
  }

  function computeDerived(goal, contributionsTotal, contributionsCount, timeZone) {
    const saved = (goal.initialSavedAmount || 0) + contributionsTotal;
    const progress = calculateGoalProgress(saved, goal.targetAmount);
    const remaining = calculateGoalRemaining(goal.targetAmount, saved);
    const monthsLeft = calculateMonthsLeft(goal.targetDate, new Date(), timeZone);
    const requiredMonthly = calculateRequiredMonthly(remaining, monthsLeft);

    return {
      savedAmount: saved,
      progress,
      remainingAmount: remaining,
      monthsLeft,
      requiredMonthly,
      contributionsCount,
    };
  }

  async function syncGoalCompletion(goal, totalSaved, context) {
    const target = goal.targetAmount;
    let modified = false;

    if (totalSaved >= target) {
      if (goal.status !== GOAL_STATUS_COMPLETED) {
        goal.status = GOAL_STATUS_COMPLETED;
        modified = true;
      }
      if (!goal.completionNotificationSent) {
        goal.completionNotificationSent = true;
        goal.completedAt = new Date();
        modified = true;
        await logActivity({
          userId: goal.userId,
          event: 'savings_goal_completed',
          context,
        });
        if (notificationService) {
          await notificationService.notifyUser({
            userId: goal.userId,
            type: 'goal_completed',
            title: `Goal Achieved: ${goal.name}!`,
            message: `Congratulations! You have reached your savings target for "${goal.name}".`,
            data: { goalId: goal._id, targetAmount: goal.targetAmount },
            actionUrl: `/app/goals/${goal._id}`,
            actionLabel: 'View Goal',
          });
        }
      }
    } else if (totalSaved < target && goal.status === GOAL_STATUS_COMPLETED) {
      // Revert to active when below target
      goal.status = GOAL_STATUS_ACTIVE;
      goal.completedAt = null;
      goal.completionNotificationSent = false;
      modified = true;
    }

    if (modified) {
      await goal.save();
    }
  }

  async function listGoals(userId, { status } = {}) {
    const timeZone = await getUserTimezone(userId);

    const query = { userId: new mongoose.Types.ObjectId(userId) };
    if (status) {
      query.status = status;
    }

    const goals = await SavingsGoal.find(query).sort({ targetDate: 1 }).lean();

    // Aggregate contributions for all user's goals
    const contributionsAgg = await GoalContribution.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: '$goalId',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);

    const contributionsMap = new Map();
    contributionsAgg.forEach((item) => {
      contributionsMap.set(item._id.toString(), {
        total: item.total,
        count: item.count,
      });
    });

    return goals.map((goal) => {
      const stats = contributionsMap.get(goal._id.toString()) || { total: 0, count: 0 };
      const derived = computeDerived(goal, stats.total, stats.count, timeZone);
      return toPublicGoal(goal, derived);
    });
  }

  async function getGoalsSummary(userId) {
    const timeZone = await getUserTimezone(userId);
    const goals = await SavingsGoal.find({ userId }).lean();

    const contributionsAgg = await GoalContribution.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: '$goalId',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);

    const contributionsMap = new Map();
    contributionsAgg.forEach((item) => {
      contributionsMap.set(item._id.toString(), item.total);
    });

    let totalTarget = 0;
    let totalSaved = 0;
    const counts = {
      active: 0,
      paused: 0,
      completed: 0,
      archived: 0,
      total: goals.length,
    };

    goals.forEach((g) => {
      const contribTotal = contributionsMap.get(g._id.toString()) || 0;
      const saved = (g.initialSavedAmount || 0) + contribTotal;

      if (g.status !== 'archived') {
        totalTarget += g.targetAmount;
        totalSaved += saved;
      }

      if (counts[g.status] !== undefined) {
        counts[g.status] += 1;
      }
    });

    const overallProgress = calculateGoalProgress(totalSaved, totalTarget);

    return {
      totalTarget,
      totalSaved,
      overallProgress,
      counts,
      timeZone,
    };
  }

  async function getGoalById(userId, goalId) {
    const timeZone = await getUserTimezone(userId);
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    const { total, count } = await getGoalContributionsSum(goalId, userId);
    const derived = computeDerived(goal, total, count, timeZone);

    return toPublicGoal(goal, derived);
  }

  async function createGoal(userId, data, context) {
    const timeZone = await getUserTimezone(userId);
    const targetDate = new Date(data.targetDate);

    if (Number.isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now()) {
      throw new AppError(400, 'INVALID_TARGET_DATE', 'Target date must be in the future.');
    }

    const initialSaved = data.initialSavedAmount || 0;
    const isCompleted = initialSaved >= data.targetAmount;

    const goal = await SavingsGoal.create({
      userId,
      name: data.name.trim(),
      targetAmount: data.targetAmount,
      targetDate,
      initialSavedAmount: initialSaved,
      status: isCompleted ? GOAL_STATUS_COMPLETED : GOAL_STATUS_ACTIVE,
      completedAt: isCompleted ? new Date() : null,
      completionNotificationSent: isCompleted,
      icon: data.icon || 'target',
      color: data.color || '#10B981',
      notes: data.notes || null,
    });

    await logActivity({
      userId,
      event: 'savings_goal_created',
      context,
    });

    if (isCompleted) {
      await logActivity({
        userId,
        event: 'savings_goal_completed',
        context,
      });
      if (notificationService) {
        await notificationService.notifyUser({
          userId,
          type: 'goal_completed',
          title: `Goal Achieved: ${goal.name}!`,
          message: `Congratulations! You have reached your savings target for "${goal.name}".`,
          data: { goalId: goal._id, targetAmount: goal.targetAmount },
          actionUrl: `/app/goals/${goal._id}`,
          actionLabel: 'View Goal',
        });
      }
    }

    const derived = computeDerived(goal, 0, 0, timeZone);
    return toPublicGoal(goal, derived);
  }

  async function updateGoal(userId, goalId, data, context) {
    const timeZone = await getUserTimezone(userId);
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    if (data.targetDate) {
      const targetDate = new Date(data.targetDate);
      if (Number.isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now()) {
        throw new AppError(400, 'INVALID_TARGET_DATE', 'Target date must be in the future.');
      }
      goal.targetDate = targetDate;
    }

    if (data.name !== undefined) goal.name = data.name.trim();
    if (data.targetAmount !== undefined) goal.targetAmount = data.targetAmount;
    if (data.initialSavedAmount !== undefined) goal.initialSavedAmount = data.initialSavedAmount;
    if (data.icon !== undefined) goal.icon = data.icon;
    if (data.color !== undefined) goal.color = data.color;
    if (data.notes !== undefined) goal.notes = data.notes;

    const { total, count } = await getGoalContributionsSum(goalId, userId);
    const saved = (goal.initialSavedAmount || 0) + total;

    await syncGoalCompletion(goal, saved, context);
    await goal.save();

    await logActivity({
      userId,
      event: 'savings_goal_updated',
      context,
    });

    const derived = computeDerived(goal, total, count, timeZone);
    return toPublicGoal(goal, derived);
  }

  async function updateGoalStatus(userId, goalId, status, context) {
    const timeZone = await getUserTimezone(userId);
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    goal.status = status;
    const { total, count } = await getGoalContributionsSum(goalId, userId);
    const saved = (goal.initialSavedAmount || 0) + total;

    if (status === GOAL_STATUS_ACTIVE) {
      await syncGoalCompletion(goal, saved, context);
    }

    await goal.save();

    await logActivity({
      userId,
      event: 'savings_goal_status_changed',
      context,
    });

    const derived = computeDerived(goal, total, count, timeZone);
    return toPublicGoal(goal, derived);
  }

  async function deleteGoal(userId, goalId, context) {
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    // Delete goal and all of its contribution records
    await GoalContribution.deleteMany({ goalId, userId });
    await SavingsGoal.deleteOne({ _id: goalId, userId });

    await logActivity({
      userId,
      event: 'savings_goal_deleted',
      context,
    });

    return { success: true, id: goalId };
  }

  // --- Contribution Operations ---

  async function listContributions(userId, goalId) {
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    const contributions = await GoalContribution.find({ goalId, userId })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    return contributions.map(toPublicContribution);
  }

  async function addContribution(userId, goalId, data, context) {
    const timeZone = await getUserTimezone(userId);
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    const contributionDate = data.date ? new Date(data.date) : new Date();
    const contribution = await GoalContribution.create({
      userId,
      goalId,
      amount: data.amount,
      date: contributionDate,
      notes: data.notes || null,
    });

    const { total, count } = await getGoalContributionsSum(goalId, userId);
    const saved = (goal.initialSavedAmount || 0) + total;

    await syncGoalCompletion(goal, saved, context);

    await logActivity({
      userId,
      event: 'goal_contribution_added',
      context,
    });

    const derived = computeDerived(goal, total, count, timeZone);
    return {
      contribution: toPublicContribution(contribution),
      goal: toPublicGoal(goal, derived),
    };
  }

  async function updateContribution(userId, goalId, contributionId, data, context) {
    const timeZone = await getUserTimezone(userId);
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    const contribution = await GoalContribution.findOne({
      _id: contributionId,
      goalId,
      userId,
    });
    if (!contribution) {
      throw new AppError(404, 'CONTRIBUTION_NOT_FOUND', 'Contribution not found.');
    }

    if (data.amount !== undefined) contribution.amount = data.amount;
    if (data.date !== undefined) contribution.date = new Date(data.date);
    if (data.notes !== undefined) contribution.notes = data.notes;

    await contribution.save();

    const { total, count } = await getGoalContributionsSum(goalId, userId);
    const saved = (goal.initialSavedAmount || 0) + total;

    await syncGoalCompletion(goal, saved, context);

    await logActivity({
      userId,
      event: 'goal_contribution_updated',
      context,
    });

    const derived = computeDerived(goal, total, count, timeZone);
    return {
      contribution: toPublicContribution(contribution),
      goal: toPublicGoal(goal, derived),
    };
  }

  async function deleteContribution(userId, goalId, contributionId, context) {
    const timeZone = await getUserTimezone(userId);
    const goal = await SavingsGoal.findOne({ _id: goalId, userId });
    if (!goal) {
      throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found.');
    }

    const contribution = await GoalContribution.findOne({
      _id: contributionId,
      goalId,
      userId,
    });
    if (!contribution) {
      throw new AppError(404, 'CONTRIBUTION_NOT_FOUND', 'Contribution not found.');
    }

    await GoalContribution.deleteOne({ _id: contributionId, goalId, userId });

    const { total, count } = await getGoalContributionsSum(goalId, userId);
    const saved = (goal.initialSavedAmount || 0) + total;

    await syncGoalCompletion(goal, saved, context);

    await logActivity({
      userId,
      event: 'goal_contribution_deleted',
      context,
    });

    const derived = computeDerived(goal, total, count, timeZone);
    return {
      success: true,
      id: contributionId,
      goal: toPublicGoal(goal, derived),
    };
  }

  return {
    listGoals,
    getGoalsSummary,
    getGoalById,
    createGoal,
    updateGoal,
    updateGoalStatus,
    deleteGoal,
    listContributions,
    addContribution,
    updateContribution,
    deleteContribution,
  };
}
