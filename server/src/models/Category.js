import mongoose from 'mongoose';

export const CATEGORY_TYPES = ['income', 'expense'];

const categorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    type: { type: String, enum: CATEGORY_TYPES, required: true },
    icon: { type: String, required: true, trim: true, maxlength: 50 },
    color: { type: String, required: true, trim: true, maxlength: 20 },
    isDefault: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

categorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });
categorySchema.index({ userId: 1, type: 1, isArchived: 1 });

export const Category = mongoose.model('Category', categorySchema);
