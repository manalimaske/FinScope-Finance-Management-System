import mongoose from 'mongoose';
import { ACTIVITY_LOG_RETENTION_SECONDS } from '../config/auth.js';

export const ACTIVITY_EVENTS = [
  'registered',
  'login',
  'failed_login',
  'logout',
  'logout_all',
  'password_change',
  'password_reset',
  'email_verified',
  'account_deactivated',
  'account_reactivated',
  'refresh_reuse_detected',
  'account_deleted',
  'setup_completed',
  'setup_skipped',
  'email_change_requested',
  'email_changed',
  'financial_account_created',
  'financial_account_updated',
  'financial_account_archived',
  'financial_account_unarchived',
  'financial_account_deleted',
  'category_created',
  'category_updated',
  'category_archived',
  'category_unarchived',
  'category_deleted',
  'transaction_created',
  'transaction_updated',
  'transaction_deleted',
  'attachment_uploaded',
  'attachment_deleted',
  'budget_created',
  'budget_updated',
  'budget_deleted',
  'budget_alert_triggered',
  'savings_goal_created',
  'savings_goal_updated',
  'savings_goal_status_changed',
  'savings_goal_deleted',
  'savings_goal_completed',
  'goal_contribution_added',
  'goal_contribution_updated',
  'goal_contribution_deleted',
  'recurring_rule_created',
  'recurring_rule_updated',
  'recurring_rule_status_changed',
  'recurring_rule_deleted',
  'recurring_transaction_generated',
  'notification_created',
  'notification_marked_read',
  'notification_deleted',
  'notification_preferences_updated',
  'admin_user_deactivated',
  'admin_user_reactivated',
  'admin_category_created',
  'admin_category_updated',
  'admin_category_archived',
  'admin_category_unarchived',
  'admin_announcement_created',
  'admin_announcement_updated',
  'admin_announcement_published',
  'admin_announcement_unpublished',
  'admin_announcement_deleted',
  'admin_ticket_replied',
  'admin_ticket_status_changed',
  'admin_ticket_assigned',
];

/**
 * Security events. Never store passwords, tokens, emails or financial values here.
 * userId is null for events that must not identify anyone (failed login for an unknown
 * email, deleted account).
 */
const activityLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    event: { type: String, enum: ACTIVITY_EVENTS, required: true },
    ip: { type: String, maxlength: 64, default: null },
    userAgent: { type: String, maxlength: 300, default: null },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activityLogSchema.index({ userId: 1, createdAt: -1 });
activityLogSchema.index({ event: 1, createdAt: -1 });
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: ACTIVITY_LOG_RETENTION_SECONDS });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
