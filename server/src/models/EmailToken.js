import mongoose from 'mongoose';

export const EMAIL_TOKEN_TYPES = ['verify_email', 'reset_password', 'change_email'];

/** Single-use tokens sent by email. Only a SHA-256 hash of the token is stored. */
const emailTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: EMAIL_TOKEN_TYPES, required: true },
    tokenHash: { type: String, required: true },
    targetEmail: { type: String, default: null, trim: true, lowercase: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

emailTokenSchema.index({ tokenHash: 1 }, { unique: true });
emailTokenSchema.index({ userId: 1, type: 1 });
emailTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EmailToken = mongoose.model('EmailToken', emailTokenSchema);
