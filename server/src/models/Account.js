import mongoose from 'mongoose';
import { ACCOUNT_TYPES } from '@finscope/shared/preferences';

const accountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ACCOUNT_TYPES, required: true },
    openingBalance: { type: Number, required: true },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

accountSchema.index({ userId: 1, name: 1 }, { unique: true });
accountSchema.index({ userId: 1, isArchived: 1 });

export const Account = mongoose.model('Account', accountSchema);
