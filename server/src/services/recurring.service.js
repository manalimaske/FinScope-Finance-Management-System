import mongoose from 'mongoose';
import {
  computeNextOccurrence,
  projectUpcomingOccurrences,
  RECURRING_STATUS_ACTIVE,
  RECURRING_STATUS_CANCELLED,
} from '@finscope/shared/recurring';
import { localDateParts } from '@finscope/shared/dates';
import { RecurringRule, toPublicRecurringRule } from '../models/RecurringRule.js';
import { Account } from '../models/Account.js';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';

export function createRecurringService({ transactionService }) {
  async function getUserTimezone(userId) {
    const user = await User.findById(userId).lean();
    return user?.preferences?.timezone ?? 'UTC';
  }

  async function validateAccountAndCategory(userId, accountId, categoryId, type) {
    if (!mongoose.Types.ObjectId.isValid(accountId)) {
      throw new AppError(400, 'INVALID_ACCOUNT_ID', 'Invalid account ID.');
    }
    const account = await Account.findOne({ _id: accountId, userId });
    if (!account) {
      throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found.');
    }
    if (account.isArchived) {
      throw new AppError(400, 'ACCOUNT_ARCHIVED', 'Cannot use an archived account.');
    }

    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      throw new AppError(400, 'INVALID_CATEGORY_ID', 'Invalid category ID.');
    }
    const category = await Category.findOne({ _id: categoryId, userId });
    if (!category) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
    }
    if (category.isArchived) {
      throw new AppError(400, 'CATEGORY_ARCHIVED', 'Cannot use an archived category.');
    }
    if (category.type !== type) {
      throw new AppError(400, 'CATEGORY_TYPE_MISMATCH', `Category must be of type '${type}'.`);
    }

    return { account, category };
  }

  async function createRule(userId, data, context = {}) {
    const timezone = await getUserTimezone(userId);
    await validateAccountAndCategory(userId, data.accountId, data.categoryId, data.type);

    const startDate = new Date(data.startDate);
    if (Number.isNaN(startDate.getTime())) {
      throw new AppError(400, 'INVALID_DATE', 'Invalid start date.');
    }

    let endDate = null;
    if (data.endDate) {
      endDate = new Date(data.endDate);
      if (Number.isNaN(endDate.getTime())) {
        throw new AppError(400, 'INVALID_DATE', 'Invalid end date.');
      }
      if (endDate.getTime() <= startDate.getTime()) {
        throw new AppError(400, 'INVALID_DATE_RANGE', 'End date must be after start date.');
      }
    }

    const startParts = localDateParts(startDate, timezone);
    const originalStartDay = startParts.day;

    const rule = await RecurringRule.create({
      userId,
      accountId: data.accountId,
      categoryId: data.categoryId,
      type: data.type,
      amount: data.amount,
      description: data.description.trim(),
      notes: data.notes ? data.notes.trim() : null,
      frequency: data.frequency,
      startDate,
      endDate,
      status: RECURRING_STATUS_ACTIVE,
      nextOccurrenceDate: startDate,
      originalStartDay,
      timezone,
    });

    await logActivity({
      userId,
      event: 'recurring_rule_created',
      context,
    });

    const populated = await RecurringRule.findById(rule._id)
      .populate('accountId', 'name type')
      .populate('categoryId', 'name type icon color');

    return toPublicRecurringRule(populated);
  }

  async function getRuleById(userId, ruleId) {
    if (!mongoose.Types.ObjectId.isValid(ruleId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid rule ID.');
    }

    const rule = await RecurringRule.findOne({ _id: ruleId, userId })
      .populate('accountId', 'name type')
      .populate('categoryId', 'name type icon color');

    if (!rule) {
      throw new AppError(404, 'RECURRING_RULE_NOT_FOUND', 'Recurring rule not found.');
    }

    return toPublicRecurringRule(rule);
  }

  async function listRules(userId, { status, type } = {}) {
    const query = { userId: new mongoose.Types.ObjectId(userId) };
    if (status) query.status = status;
    if (type) query.type = type;

    const rules = await RecurringRule.find(query)
      .sort({ nextOccurrenceDate: 1 })
      .populate('accountId', 'name type')
      .populate('categoryId', 'name type icon color');

    return rules.map(toPublicRecurringRule);
  }

  async function updateRule(userId, ruleId, data, context = {}) {
    if (!mongoose.Types.ObjectId.isValid(ruleId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid rule ID.');
    }

    const rule = await RecurringRule.findOne({ _id: ruleId, userId });
    if (!rule) {
      throw new AppError(404, 'RECURRING_RULE_NOT_FOUND', 'Recurring rule not found.');
    }

    const effectiveType = data.type || rule.type;
    const effectiveAccount = data.accountId || rule.accountId;
    const effectiveCategory = data.categoryId || rule.categoryId;

    if (data.accountId || data.categoryId || data.type) {
      await validateAccountAndCategory(userId, effectiveAccount, effectiveCategory, effectiveType);
    }

    if (data.accountId) rule.accountId = data.accountId;
    if (data.categoryId) rule.categoryId = data.categoryId;
    if (data.type) rule.type = data.type;
    if (data.amount !== undefined) rule.amount = data.amount;
    if (data.description !== undefined) rule.description = data.description.trim();
    if (data.notes !== undefined) rule.notes = data.notes ? data.notes.trim() : null;

    if (data.frequency) {
      rule.frequency = data.frequency;
      // Recompute next occurrence from current next occurrence if frequency changed
      if (rule.status === RECURRING_STATUS_ACTIVE && rule.lastProcessedDate) {
        rule.nextOccurrenceDate = computeNextOccurrence(
          rule.lastProcessedDate,
          rule.frequency,
          rule.timezone,
          rule.originalStartDay,
        );
      }
    }

    if (data.endDate !== undefined) {
      if (data.endDate) {
        const end = new Date(data.endDate);
        if (Number.isNaN(end.getTime())) {
          throw new AppError(400, 'INVALID_DATE', 'Invalid end date.');
        }
        if (end.getTime() <= rule.startDate.getTime()) {
          throw new AppError(400, 'INVALID_DATE_RANGE', 'End date must be after start date.');
        }
        rule.endDate = end;
      } else {
        rule.endDate = null;
      }
    }

    await rule.save();

    await logActivity({
      userId,
      event: 'recurring_rule_updated',
      context,
    });

    const populated = await RecurringRule.findById(rule._id)
      .populate('accountId', 'name type')
      .populate('categoryId', 'name type icon color');

    return toPublicRecurringRule(populated);
  }

  async function updateStatus(userId, ruleId, status, context = {}) {
    if (!mongoose.Types.ObjectId.isValid(ruleId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid rule ID.');
    }

    const rule = await RecurringRule.findOne({ _id: ruleId, userId });
    if (!rule) {
      throw new AppError(404, 'RECURRING_RULE_NOT_FOUND', 'Recurring rule not found.');
    }

    rule.status = status;
    await rule.save();

    await logActivity({
      userId,
      event: 'recurring_rule_status_changed',
      context,
    });

    const populated = await RecurringRule.findById(rule._id)
      .populate('accountId', 'name type')
      .populate('categoryId', 'name type icon color');

    return toPublicRecurringRule(populated);
  }

  async function deleteRule(userId, ruleId, context = {}) {
    if (!mongoose.Types.ObjectId.isValid(ruleId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid rule ID.');
    }

    const rule = await RecurringRule.findOne({ _id: ruleId, userId });
    if (!rule) {
      throw new AppError(404, 'RECURRING_RULE_NOT_FOUND', 'Recurring rule not found.');
    }

    // SPEC: Existing generated transactions remain as normal transactions linked by recurringRuleId
    await RecurringRule.deleteOne({ _id: ruleId, userId });

    await logActivity({
      userId,
      event: 'recurring_rule_deleted',
      context,
    });

    return { success: true, id: ruleId };
  }

  async function getUpcomingOccurrences(userId, { days = 30, count = 20 } = {}) {
    const rules = await RecurringRule.find({
      userId,
      status: RECURRING_STATUS_ACTIVE,
    })
      .populate('accountId', 'name type')
      .populate('categoryId', 'name type icon color');

    const fromDate = new Date();
    const toDate = new Date(fromDate.getTime() + days * 24 * 60 * 60 * 1000);

    const projected = [];
    rules.forEach((rule) => {
      const publicRule = toPublicRecurringRule(rule);
      const dates = projectUpcomingOccurrences(rule, {
        count,
        fromDate,
        toDate,
      });

      dates.forEach((date) => {
        projected.push({
          ruleId: publicRule.id,
          rule: publicRule,
          occurrenceDate: date.toISOString(),
          type: publicRule.type,
          amount: publicRule.amount,
          description: publicRule.description,
          account: publicRule.account,
          category: publicRule.category,
        });
      });
    });

    // Sort chronologically
    projected.sort((a, b) => new Date(a.occurrenceDate) - new Date(b.occurrenceDate));

    return projected.slice(0, count);
  }

  /**
   * Process all due recurring rules up to `now`.
   * Called by hourly cron or manual test trigger.
   * Concurrency-safe & idempotent.
   */
  async function processDueRecurringRules({ now = new Date(), context = {} } = {}) {
    const cutoff = now instanceof Date ? now : new Date(now);

    const dueRules = await RecurringRule.find({
      status: RECURRING_STATUS_ACTIVE,
      nextOccurrenceDate: mongoose.trusted({ $lte: cutoff }),
    });

    let generatedTransactionsCount = 0;
    let processedRulesCount = 0;

    for (const rule of dueRules) {
      let ruleModified = false;
      let hasError = false;

      while (
        rule.status === RECURRING_STATUS_ACTIVE &&
        rule.nextOccurrenceDate.getTime() <= cutoff.getTime()
      ) {
        if (rule.endDate && rule.nextOccurrenceDate.getTime() > rule.endDate.getTime()) {
          rule.status = RECURRING_STATUS_CANCELLED;
          ruleModified = true;
          break;
        }

        const occurrenceDate = new Date(rule.nextOccurrenceDate);

        // Check if an existing transaction was already generated for this rule and date
        const existing = await Transaction.findOne({
          recurringRuleId: rule._id,
          date: occurrenceDate,
        });

        if (!existing && transactionService) {
          try {
            await transactionService.createTransaction(
              rule.userId,
              {
                type: rule.type,
                amount: rule.amount,
                accountId: rule.accountId,
                categoryId: rule.categoryId,
                date: occurrenceDate.toISOString(),
                description: rule.description,
                notes: rule.notes,
                recurringRuleId: rule._id,
              },
              { meta: { source: 'recurring_cron' } },
            );

            await logActivity({
              userId: rule.userId,
              event: 'recurring_transaction_generated',
              context,
            });

            generatedTransactionsCount += 1;
          } catch {
            // E.g. account archived or duplicate key: skip and don't loop endlessly
            hasError = true;
          }
        }

        rule.lastProcessedDate = occurrenceDate;
        const next = computeNextOccurrence(
          occurrenceDate,
          rule.frequency,
          rule.timezone,
          rule.originalStartDay,
        );

        if (rule.endDate && next.getTime() > rule.endDate.getTime()) {
          rule.status = RECURRING_STATUS_CANCELLED;
          rule.nextOccurrenceDate = next;
          ruleModified = true;
          break;
        }

        rule.nextOccurrenceDate = next;
        ruleModified = true;

        if (hasError) break;
      }

      if (ruleModified) {
        await rule.save();
        processedRulesCount += 1;
      }
    }

    return {
      processedRulesCount,
      generatedTransactionsCount,
      cutoff: cutoff.toISOString(),
    };
  }

  return {
    createRule,
    getRuleById,
    listRules,
    updateRule,
    updateStatus,
    deleteRule,
    getUpcomingOccurrences,
    processDueRecurringRules,
  };
}
