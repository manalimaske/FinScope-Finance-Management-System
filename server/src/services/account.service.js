import { User, toPublicUser } from '../models/User.js';
import { USER_OWNED_MODELS } from '../models/userDataRegistry.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { logActivity } from './activity.service.js';

export function createAccountService({ passwords, sessions }) {
  async function confirmPassword(userId, password) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user || !(await passwords.verify(password, user.passwordHash))) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Password is incorrect.');
    }
    return user;
  }

  async function getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Account not found');
    return toPublicUser(user);
  }

  /** Reversible: the user can reactivate by signing in again and confirming. */
  async function deactivate({ userId, password }, context) {
    await confirmPassword(userId, password);
    await withTransaction(async (db) => {
      const now = new Date();
      await User.updateOne(
        { _id: userId },
        { status: 'deactivated', deactivatedBy: 'self', deactivatedAt: now },
        { session: db },
      );
      await sessions.revokeAllForUser(userId, 'account_deactivated', { dbSession: db, now });
      await logActivity({ userId, event: 'account_deactivated', context }, { session: db });
    });
  }

  /**
   * Permanently removes the user and everything they own, in one transaction. Leaves a
   * single anonymous log entry (no user id, email or name) that a deletion happened.
   */
  async function deleteAccount({ userId, password }) {
    await confirmPassword(userId, password);
    await withTransaction(async (db) => {
      for (const Model of USER_OWNED_MODELS) {
        await Model.deleteMany({ userId }, { session: db });
      }
      await User.deleteOne({ _id: userId }, { session: db });
      await logActivity({ userId: null, event: 'account_deleted', context: {} }, { session: db });
    });
  }

  return { getProfile, deactivate, deleteAccount };
}
