import mongoose from 'mongoose';
import { CATEGORY_TYPES } from '@finscope/shared/categories';

const defaultCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    type: { type: String, enum: CATEGORY_TYPES, required: true },
    icon: { type: String, required: true, trim: true, maxlength: 50 },
    color: { type: String, required: true, trim: true, maxlength: 20 },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

defaultCategorySchema.index({ type: 1, name: 1 }, { unique: true });
defaultCategorySchema.index({ type: 1, isArchived: 1 });

export const DefaultCategory = mongoose.model('DefaultCategory', defaultCategorySchema);
