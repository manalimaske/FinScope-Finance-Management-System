import { Account } from './Account.js';
import { ActivityLog } from './ActivityLog.js';
import { Attachment } from './Attachment.js';
import { Budget } from './Budget.js';
import { Category } from './Category.js';
import { EmailToken } from './EmailToken.js';
import { GoalContribution } from './GoalContribution.js';
import { Notification } from './Notification.js';
import { RecurringRule } from './RecurringRule.js';
import { RefreshToken } from './RefreshToken.js';
import { SavingsGoal } from './SavingsGoal.js';
import { Session } from './Session.js';
import { SupportTicket } from './SupportTicket.js';
import { Transaction } from './Transaction.js';

/**
 * Every model that stores a user's data (has a userId field) must be listed here.
 * Permanent account deletion removes the user's documents from each of them in one
 * transaction. A test fails if a model with userId is missing from this list.
 */
export const USER_OWNED_MODELS = [
  Session,
  RefreshToken,
  EmailToken,
  ActivityLog,
  Account,
  Category,
  Transaction,
  Attachment,
  Budget,
  SavingsGoal,
  GoalContribution,
  RecurringRule,
  Notification,
  SupportTicket,
];
