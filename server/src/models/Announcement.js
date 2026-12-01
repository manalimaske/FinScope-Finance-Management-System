import mongoose from 'mongoose';
import { ANNOUNCEMENT_TARGETS, ANNOUNCEMENT_TYPES } from '@finscope/shared/admin';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    type: { type: String, enum: ANNOUNCEMENT_TYPES, default: 'info' },
    targetAudience: { type: String, enum: ANNOUNCEMENT_TARGETS, default: 'all' },
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

announcementSchema.index({ isPublished: 1, publishedAt: -1 });
announcementSchema.index({ expiresAt: 1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
