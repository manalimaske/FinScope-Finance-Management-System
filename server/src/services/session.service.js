import mongoose from 'mongoose';
import {
  REFRESH_IDLE_TTL_MS,
  REFRESH_REUSE_GRACE_MS,
  SESSION_ABSOLUTE_TTL_MS,
} from '../config/auth.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { withTransaction } from '../utils/transaction.js';
import { logActivity } from './activity.service.js';
import {
  OPAQUE_TOKEN_PATTERN,
  generateOpaqueToken,
  hashToken,
  signAccessToken,
} from './token.service.js';

const slidingExpiry = (now, absoluteExpiresAt) =>
  new Date(Math.min(now.getTime() + REFRESH_IDLE_TTL_MS, absoluteExpiresAt.getTime()));

function isUsable(session, now) {
  return (
    Boolean(session) &&
    !session.revokedAt &&
    session.expiresAt > now &&
    session.absoluteExpiresAt > now
  );
}

export function createSessionService({ jwtSecret }) {
  const accessTokenFor = (user, sessionId) =>
    signAccessToken({ userId: user._id, role: user.role, sessionId }, jwtSecret);

  async function issueRefreshToken({ userId, sessionId, expiresAt }, dbSession) {
    const refreshToken = generateOpaqueToken();
    await RefreshToken.create(
      [{ userId, sessionId, tokenHash: hashToken(refreshToken), expiresAt }],
      { session: dbSession },
    );
    return refreshToken;
  }

  /** Starts a new session for a signed-in device. Must run inside a transaction. */
  async function createSession({ user, context, now = new Date() }, dbSession) {
    const absoluteExpiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_TTL_MS);
    const expiresAt = slidingExpiry(now, absoluteExpiresAt);
    const [session] = await Session.create(
      [
        {
          userId: user._id,
          expiresAt,
          absoluteExpiresAt,
          userAgent: context.userAgent ?? null,
          ip: context.ip ?? null,
          lastUsedAt: now,
        },
      ],
      { session: dbSession },
    );
    const refreshToken = await issueRefreshToken(
      { userId: user._id, sessionId: session._id, expiresAt: absoluteExpiresAt },
      dbSession,
    );
    return {
      sessionId: session._id,
      accessToken: accessTokenFor(user, session._id),
      refreshToken,
      refreshExpiresAt: expiresAt,
    };
  }

  async function revokeAllForUser(
    userId,
    reason,
    { dbSession, exceptSessionId, now = new Date() } = {},
  ) {
    const filter = { userId, revokedAt: null };
    if (exceptSessionId) {
      // Built server-side, so it is marked trusted for sanitizeFilter.
      filter._id = mongoose.trusted({ $ne: exceptSessionId });
    }
    await Session.updateMany(
      filter,
      { revokedAt: now, revokeReason: reason },
      { session: dbSession },
    );
  }

  async function revokeSession(sessionId, reason, { dbSession, now = new Date() } = {}) {
    await Session.updateOne(
      { _id: sessionId, revokedAt: null },
      { revokedAt: now, revokeReason: reason },
      { session: dbSession },
    );
  }

  /**
   * Exchanges a refresh token for new tokens. Outcomes:
   * - rotated: new refresh + access token; the presented token is now spent.
   * - grace:   the token was rotated moments ago (another tab); new access token only.
   * - reused:  an old token came back, so it was probably stolen; every session of the
   *            user has been revoked.
   * - invalid: unknown token, or the session/user can no longer be used.
   */
  async function rotateRefreshToken(rawToken, context, now = new Date()) {
    if (typeof rawToken !== 'string' || !OPAQUE_TOKEN_PATTERN.test(rawToken)) {
      return { outcome: 'invalid' };
    }
    const tokenHash = hashToken(rawToken);

    return withTransaction(async (dbSession) => {
      const token = await RefreshToken.findOne({ tokenHash }).session(dbSession);
      if (!token) return { outcome: 'invalid' };

      const session = await Session.findById(token.sessionId).session(dbSession);
      const user = await User.findById(token.userId).session(dbSession);
      if (!isUsable(session, now) || !user || user.status !== 'active') {
        return { outcome: 'invalid' };
      }

      if (token.rotatedAt) {
        if (now.getTime() - token.rotatedAt.getTime() <= REFRESH_REUSE_GRACE_MS) {
          return { outcome: 'grace', accessToken: accessTokenFor(user, session._id) };
        }
        await revokeAllForUser(user._id, 'refresh_token_reuse', { dbSession, now });
        await logActivity(
          { userId: user._id, event: 'refresh_reuse_detected', context },
          { session: dbSession },
        );
        return { outcome: 'reused' };
      }

      const claim = await RefreshToken.updateOne(
        { _id: token._id, rotatedAt: null },
        { rotatedAt: now },
        { session: dbSession },
      );
      if (claim.modifiedCount === 0) {
        return { outcome: 'grace', accessToken: accessTokenFor(user, session._id) };
      }

      session.expiresAt = slidingExpiry(now, session.absoluteExpiresAt);
      session.lastUsedAt = now;
      await session.save({ session: dbSession });

      const refreshToken = await issueRefreshToken(
        { userId: user._id, sessionId: session._id, expiresAt: session.absoluteExpiresAt },
        dbSession,
      );
      return {
        outcome: 'rotated',
        accessToken: accessTokenFor(user, session._id),
        refreshToken,
        refreshExpiresAt: session.expiresAt,
      };
    });
  }

  /** The session a refresh token belongs to, if it is still usable. */
  async function findSessionByRefreshToken(rawToken, now = new Date()) {
    if (typeof rawToken !== 'string' || !OPAQUE_TOKEN_PATTERN.test(rawToken)) return null;
    const token = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) }).lean();
    if (!token) return null;
    const session = await Session.findById(token.sessionId).lean();
    return isUsable(session, now) ? session : null;
  }

  /**
   * Loads the signed-in user for an access token's claims. Returns null when the session
   * was revoked or expired, or the user no longer exists or is deactivated.
   */
  async function getAuthContext({ userId, sessionId }, now = new Date()) {
    if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(sessionId)) return null;
    const [session, user] = await Promise.all([
      Session.findOne({ _id: sessionId, userId }).lean(),
      User.findById(userId).lean(),
    ]);
    if (!isUsable(session, now) || !user || user.status !== 'active') return null;
    return { user, sessionId: session._id };
  }

  return {
    createSession,
    rotateRefreshToken,
    revokeSession,
    revokeAllForUser,
    findSessionByRefreshToken,
    getAuthContext,
  };
}
