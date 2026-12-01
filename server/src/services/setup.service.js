import { DEFAULT_CATEGORIES } from '../config/defaultCategories.js';
import { Account } from '../models/Account.js';
import { Category } from '../models/Category.js';
import { User, toPublicUser } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { logActivity } from './activity.service.js';

export function createSetupService() {
  async function seedDefaultCategories(userId, session) {
    const existing = await Category.countDocuments({ userId }).session(session);
    if (existing === 0) {
      const docs = DEFAULT_CATEGORIES.map((cat) => ({
        userId,
        name: cat.name,
        type: cat.type,
        icon: cat.icon,
        color: cat.color,
        isDefault: true,
        isArchived: false,
      }));
      await Category.insertMany(docs, { session });
    }
  }

  return {
    async completeSetup(userId, { preferences, account }, context) {
      return withTransaction(async (db) => {
        const user = await User.findById(userId).session(db);
        if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

        // Update preferences
        if (preferences) {
          if (preferences.currency) user.preferences.currency = preferences.currency.toUpperCase();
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

        user.setupCompleted = true;
        await user.save({ session: db });

        // Seed default categories
        await seedDefaultCategories(userId, db);

        // Create initial account
        let createdAccount = null;
        if (account) {
          const existing = await Account.findOne({ userId, name: account.name.trim() }).session(db);
          if (!existing) {
            const [acc] = await Account.create(
              [
                {
                  userId,
                  name: account.name.trim(),
                  type: account.type,
                  openingBalance: account.openingBalance,
                },
              ],
              { session: db },
            );
            createdAccount = acc;
          } else {
            createdAccount = existing;
          }
        }

        await logActivity({ userId, event: 'setup_completed', context }, { session: db });

        return {
          user: toPublicUser(user),
          account: createdAccount
            ? {
                id: String(createdAccount._id),
                name: createdAccount.name,
                type: createdAccount.type,
                openingBalance: createdAccount.openingBalance,
              }
            : null,
        };
      });
    },

    async skipSetup(userId, context) {
      return withTransaction(async (db) => {
        const user = await User.findById(userId).session(db);
        if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

        user.setupCompleted = true;
        await user.save({ session: db });

        await seedDefaultCategories(userId, db);
        await logActivity({ userId, event: 'setup_skipped', context }, { session: db });

        return toPublicUser(user);
      });
    },
  };
}
