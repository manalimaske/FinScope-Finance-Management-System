import { EMAIL_VERIFICATION_TTL_MS, PASSWORD_RESET_TTL_MS } from '../config/auth.js';
import { EmailToken } from '../models/EmailToken.js';
import { User, toPublicUser } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { logActivity } from './activity.service.js';
import { alreadyRegisteredEmail, passwordResetEmail, verificationEmail } from './emailTemplates.js';
import { OPAQUE_TOKEN_PATTERN, generateOpaqueToken, hashToken } from './token.service.js';

const INVALID_LINK = () =>
  new AppError(
    400,
    'TOKEN_INVALID',
    'This link is invalid or has expired. Please request a new one.',
  );

export function createAuthService({
  appUrl,
  requireEmailVerification = true,
  passwords,
  sessions,
  mailer,
  logger,
}) {
  /** Email failures must not fail the request or reveal anything; they are logged. */
  async function deliver(message, to, kind) {
    try {
      await mailer.send({ to, ...message });
    } catch (error) {
      logger.error('Email delivery failed', { kind, reason: error.message });
    }
  }

  /** Replaces any unused token of this type with a new one. Returns the raw token. */
  async function issueEmailToken(userId, type, ttlMs, dbSession, now = new Date()) {
    await EmailToken.deleteMany({ userId, type, usedAt: null }, { session: dbSession });
    const token = generateOpaqueToken();
    await EmailToken.create(
      [{ userId, type, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + ttlMs) }],
      { session: dbSession },
    );
    return token;
  }

  /** Marks a single-use email token as used and returns it, or throws TOKEN_INVALID. */
  async function consumeEmailToken(rawToken, type, dbSession, now = new Date()) {
    if (!OPAQUE_TOKEN_PATTERN.test(rawToken)) throw INVALID_LINK();
    const token = await EmailToken.findOne({ tokenHash: hashToken(rawToken), type }).session(
      dbSession,
    );
    if (!token || token.usedAt || token.expiresAt <= now) throw INVALID_LINK();
    const claim = await EmailToken.updateOne(
      { _id: token._id, usedAt: null },
      { usedAt: now },
      { session: dbSession },
    );
    if (claim.modifiedCount === 0) throw INVALID_LINK();
    return token;
  }

  async function sendVerification(user, dbSession) {
    return issueEmailToken(user._id, 'verify_email', EMAIL_VERIFICATION_TTL_MS, dbSession);
  }

  /**
   * Always answers the same way, so the response never reveals whether an email is
   * registered. Existing owners get an email telling them instead.
   */
  async function register({ name, email, password }, context) {
    // Hash first on every path so response time does not depend on whether the email exists.
    const passwordHash = await passwords.hash(password);
    const existing = await User.findOne({ email });

    if (existing) {
      if (!existing.emailVerifiedAt) {
        const token = await withTransaction((db) => sendVerification(existing, db));
        await deliver(
          verificationEmail({ name: existing.name, appUrl, token }),
          existing.email,
          'verify',
        );
      } else {
        await deliver(
          alreadyRegisteredEmail({ name: existing.name, appUrl }),
          existing.email,
          'exists',
        );
      }
      return;
    }

    let created;
    try {
      created = await withTransaction(async (db) => {
        const [user] = await User.create(
          [
            {
              name,
              email,
              passwordHash,
              ...(!requireEmailVerification ? { emailVerifiedAt: new Date() } : {}),
            },
          ],
          { session: db },
        );
        const token = requireEmailVerification ? await sendVerification(user, db) : null;
        await logActivity({ userId: user._id, event: 'registered', context }, { session: db });
        return { user, token };
      });
    } catch (error) {
      // Someone registered the same email at the same moment: treat it like "existing".
      if (error?.code === 11000) return { verified: !requireEmailVerification };
      throw error;
    }
    if (requireEmailVerification && created.token) {
      await deliver(
        verificationEmail({ name: created.user.name, appUrl, token: created.token }),
        created.user.email,
        'verify',
      );
    }
    return { verified: !requireEmailVerification };
  }

  async function verifyEmail({ token }, context) {
    await withTransaction(async (db) => {
      const emailToken = await consumeEmailToken(token, 'verify_email', db);
      const user = await User.findById(emailToken.userId).session(db);
      if (!user) throw INVALID_LINK();
      if (!user.emailVerifiedAt) {
        user.emailVerifiedAt = new Date();
        await user.save({ session: db });
        await logActivity({ userId: user._id, event: 'email_verified', context }, { session: db });
      }
    });
  }

  async function resendVerification({ email }) {
    const user = await User.findOne({ email });
    if (!user || user.emailVerifiedAt) return;
    const token = await withTransaction((db) => sendVerification(user, db));
    await deliver(verificationEmail({ name: user.name, appUrl, token }), user.email, 'verify');
  }

  async function login({ email, password, reactivate = false }, context) {
    const user = await User.findOne({ email }).select('+passwordHash');
    const valid = user
      ? await passwords.verify(password, user.passwordHash)
      : await passwords.verifyAgainstNothing(password);

    if (!valid) {
      await logActivity({
        userId: user?._id ?? null,
        event: 'failed_login',
        context,
        details: { reason: user ? 'wrong_password' : 'unknown_email' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }

    // Only reachable with the correct password, so these do not leak account existence.
    if (!user.emailVerifiedAt) {
      if (!requireEmailVerification) {
        user.emailVerifiedAt = new Date();
        await user.save();
      } else {
        throw new AppError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Please verify your email before signing in. Check your inbox for the link.',
        );
      }
    }
    if (user.status === 'deactivated' && user.deactivatedBy === 'admin') {
      throw new AppError(
        403,
        'ACCOUNT_DEACTIVATED',
        'This account has been deactivated. Please contact support.',
      );
    }
    if (user.status === 'deactivated' && !reactivate) {
      throw new AppError(
        409,
        'REACTIVATION_REQUIRED',
        'You deactivated this account. Do you want to reactivate it?',
      );
    }

    return withTransaction(async (db) => {
      const now = new Date();
      const fresh = await User.findById(user._id).session(db);
      if (fresh.status === 'deactivated') {
        if (fresh.deactivatedBy !== 'self') {
          throw new AppError(
            403,
            'ACCOUNT_DEACTIVATED',
            'This account has been deactivated. Please contact support.',
          );
        }
        fresh.status = 'active';
        fresh.deactivatedBy = null;
        fresh.deactivatedAt = null;
        fresh.deactivationReason = null;
        await logActivity(
          { userId: fresh._id, event: 'account_reactivated', context },
          { session: db },
        );
      }
      fresh.lastLoginAt = now;
      await fresh.save({ session: db });
      const tokens = await sessions.createSession({ user: fresh, context, now }, db);
      await logActivity({ userId: fresh._id, event: 'login', context }, { session: db });
      return { user: toPublicUser(fresh), tokens };
    });
  }

  async function refresh(rawToken, context) {
    return sessions.rotateRefreshToken(rawToken, context);
  }

  /** Signs out the device that owns this refresh token. Safe to call when already out. */
  async function logout(rawToken, context) {
    const session = await sessions.findSessionByRefreshToken(rawToken);
    if (!session) return;
    await withTransaction(async (db) => {
      await sessions.revokeSession(session._id, 'logout', { dbSession: db });
      await logActivity({ userId: session.userId, event: 'logout', context }, { session: db });
    });
  }

  async function logoutAll(userId, context) {
    await withTransaction(async (db) => {
      await sessions.revokeAllForUser(userId, 'logout_all', { dbSession: db });
      await logActivity({ userId, event: 'logout_all', context }, { session: db });
    });
  }

  /** Same answer whether or not the email exists. */
  async function forgotPassword({ email }) {
    const user = await User.findOne({ email });
    if (!user || user.deactivatedBy === 'admin') return;
    const token = await withTransaction((db) =>
      issueEmailToken(user._id, 'reset_password', PASSWORD_RESET_TTL_MS, db),
    );
    await deliver(passwordResetEmail({ name: user.name, appUrl, token }), user.email, 'reset');
  }

  async function resetPassword({ token, password }, context) {
    const passwordHash = await passwords.hash(password);
    await withTransaction(async (db) => {
      const emailToken = await consumeEmailToken(token, 'reset_password', db);
      const user = await User.findById(emailToken.userId).session(db);
      if (!user) throw INVALID_LINK();
      const now = new Date();
      user.passwordHash = passwordHash;
      user.passwordChangedAt = now;
      // Following the emailed link proves the user owns the address.
      user.emailVerifiedAt ??= now;
      await user.save({ session: db });
      await sessions.revokeAllForUser(user._id, 'password_reset', { dbSession: db, now });
      await logActivity({ userId: user._id, event: 'password_reset', context }, { session: db });
    });
  }

  /** Changes the password and signs out every other device (this one stays signed in). */
  async function changePassword({ userId, sessionId, currentPassword, newPassword }, context) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user || !(await passwords.verify(currentPassword, user.passwordHash))) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
    }
    if (await passwords.verify(newPassword, user.passwordHash)) {
      throw new AppError(
        400,
        'PASSWORD_UNCHANGED',
        'New password must be different from your current password.',
      );
    }
    const passwordHash = await passwords.hash(newPassword);
    await withTransaction(async (db) => {
      const now = new Date();
      await User.updateOne(
        { _id: userId },
        { passwordHash, passwordChangedAt: now },
        { session: db },
      );
      await sessions.revokeAllForUser(userId, 'password_change', {
        dbSession: db,
        exceptSessionId: sessionId,
        now,
      });
      await logActivity({ userId, event: 'password_change', context }, { session: db });
    });
  }

  return {
    register,
    verifyEmail,
    resendVerification,
    login,
    refresh,
    logout,
    logoutAll,
    forgotPassword,
    resetPassword,
    changePassword,
  };
}
