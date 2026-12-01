import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { EMAIL_VERIFICATION_TTL_MS } from '../config/auth.js';
import { Account } from '../models/Account.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Category } from '../models/Category.js';
import { EmailToken } from '../models/EmailToken.js';
import { User, toPublicUser } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { logActivity } from './activity.service.js';
import { changeEmailVerification } from './emailTemplates.js';
import { OPAQUE_TOKEN_PATTERN, generateOpaqueToken, hashToken } from './token.service.js';

const INVALID_LINK = () =>
  new AppError(
    400,
    'TOKEN_INVALID',
    'This link is invalid or has expired. Please request a new one.',
  );

export function createProfileService({ appUrl, passwords, mailer, logger }) {
  async function deliver(message, to, kind) {
    try {
      await mailer.send({ to, ...message });
    } catch (error) {
      logger.error('Email delivery failed', { kind, reason: error.message });
    }
  }

  return {
    async getProfile(userId) {
      const user = await User.findById(userId);
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      return toPublicUser(user);
    },

    async updateProfile(userId, { name, preferences }) {
      const user = await User.findById(userId);
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

      if (name !== undefined) {
        user.name = name.trim();
      }

      if (preferences) {
        if (
          preferences.currency &&
          preferences.currency.toUpperCase() !== user.preferences.currency
        ) {
          const txCount = await mongoose.connection
            .collection('transactions')
            .countDocuments({ userId: user._id });
          if (txCount > 0) {
            throw new AppError(
              400,
              'CURRENCY_LOCKED',
              'Currency cannot be changed once transactions have been recorded.',
            );
          }
          user.preferences.currency = preferences.currency.toUpperCase();
        }

        if (preferences.timezone) user.preferences.timezone = preferences.timezone;
        if (preferences.monthlyIncome !== undefined) {
          user.preferences.monthlyIncome = preferences.monthlyIncome;
        }
        if (preferences.budgetStartDay !== undefined) {
          user.preferences.budgetStartDay = preferences.budgetStartDay;
        }
        if (preferences.reportingPeriod) {
          user.preferences.reportingPeriod = preferences.reportingPeriod;
        }
        if (preferences.theme) user.preferences.theme = preferences.theme;
        if (preferences.notifications) {
          Object.assign(user.preferences.notifications, preferences.notifications);
        }
      }

      await user.save();
      return toPublicUser(user);
    },

    async saveAvatar(userId, file, uploadsDir) {
      const user = await User.findById(userId);
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

      await fs.mkdir(uploadsDir, { recursive: true });

      const ext = file.verifiedExt === 'jpeg' ? 'jpg' : file.verifiedExt;
      const filename = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
      const destination = path.join(uploadsDir, filename);

      await fs.writeFile(destination, file.buffer);

      if (user.avatar) {
        const oldFile = path.join(uploadsDir, user.avatar);
        await fs.unlink(oldFile).catch(() => {});
      }

      user.avatar = filename;
      await user.save();
      return toPublicUser(user);
    },

    async deleteAvatar(userId, uploadsDir) {
      const user = await User.findById(userId);
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

      if (user.avatar) {
        const filePath = path.join(uploadsDir, user.avatar);
        await fs.unlink(filePath).catch(() => {});
        user.avatar = null;
        await user.save();
      }

      return toPublicUser(user);
    },

    async getAvatarPath(filename, uploadsDir) {
      if (!/^[a-f0-9]{32}\.(jpg|jpeg|png)$/i.test(filename)) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Avatar not found.');
      }
      const fullPath = path.join(uploadsDir, filename);
      try {
        await fs.access(fullPath);
        return fullPath;
      } catch {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Avatar not found.');
      }
    },

    async initiateEmailChange(userId, { newEmail, password }, context) {
      const user = await User.findById(userId).select('+passwordHash');
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

      const passwordValid = await passwords.verify(password, user.passwordHash);
      if (!passwordValid) {
        throw new AppError(
          400,
          'INVALID_PASSWORD',
          'Current password is required to change email.',
        );
      }

      const normalizedEmail = newEmail.trim().toLowerCase();
      if (normalizedEmail === user.email) {
        throw new AppError(400, 'SAME_EMAIL', 'New email must be different from current email.');
      }

      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        throw new AppError(409, 'EMAIL_IN_USE', 'This email address is already registered.');
      }

      const token = generateOpaqueToken();
      await EmailToken.deleteMany({ userId, type: 'change_email', usedAt: null });
      await EmailToken.create({
        userId,
        type: 'change_email',
        targetEmail: normalizedEmail,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      });

      await deliver(
        changeEmailVerification({ name: user.name, appUrl, token }),
        normalizedEmail,
        'change_email',
      );

      await logActivity({
        userId,
        event: 'email_change_requested',
        context,
      });

      return { requested: true };
    },

    async confirmEmailChange(userId, { token }, context) {
      if (!OPAQUE_TOKEN_PATTERN.test(token)) throw INVALID_LINK();

      return withTransaction(async (db) => {
        const emailToken = await EmailToken.findOne({
          tokenHash: hashToken(token),
          type: 'change_email',
          userId,
        }).session(db);

        if (!emailToken || emailToken.usedAt || emailToken.expiresAt <= new Date()) {
          throw INVALID_LINK();
        }

        const conflict = await User.findOne({ email: emailToken.targetEmail }).session(db);
        if (conflict && String(conflict._id) !== String(userId)) {
          throw new AppError(
            409,
            'EMAIL_IN_USE',
            'This email is already in use by another account.',
          );
        }

        emailToken.usedAt = new Date();
        await emailToken.save({ session: db });

        const user = await User.findById(userId).session(db);
        if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

        user.email = emailToken.targetEmail;
        user.emailVerifiedAt = new Date();
        await user.save({ session: db });

        await logActivity(
          {
            userId,
            event: 'email_changed',
            context,
          },
          { session: db },
        );

        return toPublicUser(user);
      });
    },

    async exportUserData(userId) {
      const [user, accounts, categories, logs] = await Promise.all([
        User.findById(userId).lean(),
        Account.find({ userId }).lean(),
        Category.find({ userId }).lean(),
        ActivityLog.find({ userId }).sort({ createdAt: -1 }).limit(100).lean(),
      ]);

      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

      return {
        exportedAt: new Date().toISOString(),
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          preferences: user.preferences,
          setupCompleted: user.setupCompleted,
          createdAt: user.createdAt,
        },
        accounts: accounts.map((a) => ({
          id: String(a._id),
          name: a.name,
          type: a.type,
          openingBalancePaise: a.openingBalance,
          isArchived: a.isArchived,
          createdAt: a.createdAt,
        })),
        categories: categories.map((c) => ({
          id: String(c._id),
          name: c.name,
          type: c.type,
          icon: c.icon,
          color: c.color,
          isDefault: c.isDefault,
          isArchived: c.isArchived,
          createdAt: c.createdAt,
        })),
        activityLogs: logs.map((l) => ({
          event: l.event,
          createdAt: l.createdAt,
          details: l.details,
        })),
      };
    },
  };
}
