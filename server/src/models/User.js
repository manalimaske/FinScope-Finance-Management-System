import mongoose from 'mongoose';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@finscope/shared/notifications';

export const USER_ROLES = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    // Stored trimmed and lower-cased so uniqueness is case-insensitive.
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user' },
    emailVerifiedAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'deactivated'], default: 'active' },
    deactivatedBy: { type: String, enum: ['self', 'admin', null], default: null },
    deactivationReason: { type: String, maxlength: 500, default: null },
    deactivatedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    avatar: { type: String, default: null },
    setupCompleted: { type: Boolean, default: false },
    preferences: {
      currency: { type: String, default: 'INR', uppercase: true, trim: true },
      timezone: { type: String, default: 'Asia/Kolkata', trim: true },
      monthlyIncome: { type: Number, default: 0, min: 0 },
      budgetStartDay: { type: Number, min: 1, max: 28, default: 1 },
      reportingPeriod: {
        type: String,
        enum: ['calendar_month', 'custom_period'],
        default: 'calendar_month',
      },
      theme: {
        type: String,
        enum: ['light', 'dark', 'system'],
        default: 'system',
      },
      notifications: {
        budgetAlerts: { type: Boolean, default: true },
        weeklySummary: { type: Boolean, default: false },
        accountActivity: { type: Boolean, default: true },
      },
      notificationPreferences: {
        type: mongoose.Schema.Types.Mixed,
        default: () => ({ ...DEFAULT_NOTIFICATION_PREFERENCES }),
      },
    },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });

export const User = mongoose.model('User', userSchema);

/** The only user fields ever sent to the client. */
export function toPublicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar ? `/api/profile/avatar/${user.avatar}` : null,
    setupCompleted: Boolean(user.setupCompleted),
    preferences: {
      currency: user.preferences?.currency ?? 'INR',
      timezone: user.preferences?.timezone ?? 'Asia/Kolkata',
      monthlyIncome: user.preferences?.monthlyIncome ?? 0,
      budgetStartDay: user.preferences?.budgetStartDay ?? 1,
      reportingPeriod: user.preferences?.reportingPeriod ?? 'calendar_month',
      theme: user.preferences?.theme ?? 'system',
      notifications: {
        budgetAlerts: user.preferences?.notifications?.budgetAlerts ?? true,
        weeklySummary: user.preferences?.notifications?.weeklySummary ?? false,
        accountActivity: user.preferences?.notifications?.accountActivity ?? true,
      },
      notificationPreferences:
        user.preferences?.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES,
    },
    emailVerified: Boolean(user.emailVerifiedAt),
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}
