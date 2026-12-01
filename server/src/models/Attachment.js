import mongoose from 'mongoose';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_SIZE_BYTES,
} from '@finscope/shared/transactions';

const attachmentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
      index: true,
    },
    originalName: { type: String, required: true, maxlength: 255 },
    fileName: { type: String, required: true, unique: true },
    mimeType: {
      type: String,
      required: true,
      enum: ALLOWED_ATTACHMENT_MIME_TYPES,
    },
    size: {
      type: Number,
      required: true,
      max: MAX_ATTACHMENT_SIZE_BYTES,
    },
    path: { type: String, required: true },
  },
  { timestamps: true },
);

attachmentSchema.index({ userId: 1, createdAt: -1 });

export const Attachment = mongoose.model('Attachment', attachmentSchema);
