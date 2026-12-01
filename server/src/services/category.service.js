import mongoose from 'mongoose';
import { CATEGORY_TYPES, DEFAULT_CATEGORIES } from '@finscope/shared/categories';
import { Category } from '../models/Category.js';
import { DefaultCategory } from '../models/DefaultCategory.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';

export function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toPublicCategory(cat, transactionCount = 0) {
  return {
    id: String(cat._id),
    name: cat.name,
    type: cat.type,
    icon: cat.icon,
    color: cat.color,
    isDefault: Boolean(cat.isDefault),
    isArchived: Boolean(cat.isArchived),
    transactionCount,
    createdAt: cat.createdAt,
    updatedAt: cat.updatedAt,
  };
}

export async function seedDefaultsIfEmpty(userId, session = null) {
  const count = await Category.countDocuments({ userId }).session(session);
  if (count === 0) {
    let sourceDefaults = await DefaultCategory.find({ isArchived: false }).lean().session(session);
    if (!sourceDefaults || sourceDefaults.length === 0) {
      sourceDefaults = DEFAULT_CATEGORIES;
    }
    const docs = sourceDefaults.map((cat) => ({
      userId: new mongoose.Types.ObjectId(userId),
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      color: cat.color,
      isDefault: true,
      isArchived: false,
    }));
    return await Category.insertMany(docs, { session });
  }
  return [];
}

export function createCategoryService() {
  return {
    async seedDefaultsIfEmpty(userId, session = null) {
      return seedDefaultsIfEmpty(userId, session);
    },

    async createCategory(userId, { name, type, icon, color }, meta = {}) {
      if (!name || typeof name !== 'string') {
        throw new AppError(400, 'INVALID_NAME', 'Category name is required.');
      }
      const trimmedName = name.trim();
      if (trimmedName.length < 1 || trimmedName.length > 50) {
        throw new AppError(
          400,
          'INVALID_NAME',
          'Category name must be between 1 and 50 characters.',
        );
      }
      if (!CATEGORY_TYPES.includes(type)) {
        throw new AppError(
          400,
          'INVALID_CATEGORY_TYPE',
          `Category type must be one of: ${CATEGORY_TYPES.join(', ')}.`,
        );
      }
      if (!icon || typeof icon !== 'string' || icon.trim().length === 0) {
        throw new AppError(400, 'INVALID_ICON', 'Icon is required.');
      }
      if (!color || typeof color !== 'string' || color.trim().length === 0) {
        throw new AppError(400, 'INVALID_COLOR', 'Color is required.');
      }

      // Case-insensitive duplicate check for (userId, type, trimmedName)
      const existing = await Category.findOne({
        userId,
        type,
        name: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i'),
      });
      if (existing) {
        throw new AppError(
          409,
          'CATEGORY_ALREADY_EXISTS',
          'A category with this name already exists for this type.',
        );
      }

      const category = await Category.create({
        userId,
        name: trimmedName,
        type,
        icon: icon.trim(),
        color: color.trim(),
        isDefault: false,
        isArchived: false,
      });

      await logActivity({
        userId,
        event: 'category_created',
        context: meta,
        details: { categoryId: category._id, name: category.name, type: category.type },
      });

      return toPublicCategory(category, 0);
    },

    async getCategories(userId, { type, archived } = {}) {
      await seedDefaultsIfEmpty(userId);

      const filter = { userId };
      if (type && CATEGORY_TYPES.includes(type)) {
        filter.type = type;
      }
      if (archived === true || archived === 'true') {
        filter.isArchived = true;
      } else if (archived === false || archived === 'false') {
        filter.isArchived = false;
      }

      const categories = await Category.find(filter).sort({ name: 1 });

      // Transaction count per category
      const usageResults = await mongoose.connection
        .collection('transactions')
        .aggregate([
          { $match: { userId: new mongoose.Types.ObjectId(userId) } },
          { $group: { _id: '$categoryId', count: { $sum: 1 } } },
        ])
        .toArray();

      const usageMap = new Map();
      for (const item of usageResults) {
        if (item._id) usageMap.set(String(item._id), item.count);
      }

      return categories.map((cat) => toPublicCategory(cat, usageMap.get(String(cat._id)) || 0));
    },

    async getCategoryById(userId, categoryId) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const category = await Category.findOne({ _id: categoryId, userId });
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const transactionCount = await mongoose.connection
        .collection('transactions')
        .countDocuments({ categoryId: category._id });

      return toPublicCategory(category, transactionCount);
    },

    async updateCategory(userId, categoryId, { name, icon, color }, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const category = await Category.findOne({ _id: categoryId, userId });
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      if (name !== undefined) {
        if (typeof name !== 'string') {
          throw new AppError(400, 'INVALID_NAME', 'Category name must be a string.');
        }
        const trimmed = name.trim();
        if (trimmed.length < 1 || trimmed.length > 50) {
          throw new AppError(
            400,
            'INVALID_NAME',
            'Category name must be between 1 and 50 characters.',
          );
        }

        if (trimmed.toLowerCase() !== category.name.toLowerCase()) {
          const duplicate = await Category.findOne({
            userId,
            type: category.type,
            name: new RegExp(`^${escapeRegex(trimmed)}$`, 'i'),
            _id: mongoose.trusted({ $ne: category._id }),
          });
          if (duplicate) {
            throw new AppError(
              409,
              'CATEGORY_ALREADY_EXISTS',
              'A category with this name already exists for this type.',
            );
          }
        }
        category.name = trimmed;
      }

      if (icon !== undefined) {
        if (typeof icon !== 'string' || icon.trim().length === 0) {
          throw new AppError(400, 'INVALID_ICON', 'Icon cannot be empty.');
        }
        category.icon = icon.trim();
      }

      if (color !== undefined) {
        if (typeof color !== 'string' || color.trim().length === 0) {
          throw new AppError(400, 'INVALID_COLOR', 'Color cannot be empty.');
        }
        category.color = color.trim();
      }

      await category.save();

      await logActivity({
        userId,
        event: 'category_updated',
        context: meta,
        details: { categoryId: category._id, name: category.name },
      });

      const transactionCount = await mongoose.connection
        .collection('transactions')
        .countDocuments({ categoryId: category._id });

      return toPublicCategory(category, transactionCount);
    },

    async archiveCategory(userId, categoryId, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const category = await Category.findOne({ _id: categoryId, userId });
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      if (!category.isArchived) {
        category.isArchived = true;
        await category.save();

        await logActivity({
          userId,
          event: 'category_archived',
          context: meta,
          details: { categoryId: category._id, name: category.name },
        });
      }

      const transactionCount = await mongoose.connection
        .collection('transactions')
        .countDocuments({ categoryId: category._id });

      return toPublicCategory(category, transactionCount);
    },

    async unarchiveCategory(userId, categoryId, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const category = await Category.findOne({ _id: categoryId, userId });
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      if (category.isArchived) {
        category.isArchived = false;
        await category.save();

        await logActivity({
          userId,
          event: 'category_unarchived',
          context: meta,
          details: { categoryId: category._id, name: category.name },
        });
      }

      const transactionCount = await mongoose.connection
        .collection('transactions')
        .countDocuments({ categoryId: category._id });

      return toPublicCategory(category, transactionCount);
    },

    async deleteCategory(userId, categoryId, meta = {}) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const category = await Category.findOne({ _id: categoryId, userId });
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
      }

      const transactionCount = await mongoose.connection
        .collection('transactions')
        .countDocuments({ categoryId: category._id });

      if (transactionCount > 0) {
        throw new AppError(
          400,
          'CATEGORY_IN_USE',
          'Cannot delete a category that has transactions. Archive it instead.',
        );
      }

      await Category.deleteOne({ _id: category._id });

      await logActivity({
        userId,
        event: 'category_deleted',
        context: meta,
        details: { categoryId: category._id, name: category.name },
      });

      return { success: true, id: String(category._id) };
    },

    async getCategoryTotals(userId, { startDate, endDate, type } = {}) {
      await seedDefaultsIfEmpty(userId);

      const categoryFilter = { userId };
      if (type && CATEGORY_TYPES.includes(type)) {
        categoryFilter.type = type;
      }
      const categories = await Category.find(categoryFilter);

      // Build date matching
      const txMatch = { userId: new mongoose.Types.ObjectId(userId) };

      if (type === 'expense') {
        txMatch.type = { $in: ['expense', 'refund'] };
      } else if (type === 'income') {
        txMatch.type = 'income';
      } else {
        txMatch.type = { $in: ['expense', 'refund', 'income'] };
      }

      const dateConditions = [];
      if (startDate) {
        const s = new Date(startDate);
        if (!Number.isNaN(s.getTime())) {
          dateConditions.push({ date: { $gte: s } });
          dateConditions.push({ date: { $gte: startDate } });
        }
      }
      if (endDate) {
        let e = new Date(endDate);
        if (typeof endDate === 'string' && endDate.length === 10) {
          e = new Date(endDate + 'T23:59:59.999Z');
        }
        if (!Number.isNaN(e.getTime())) {
          dateConditions.push({ date: { $lte: e } });
          const endStr = endDate.length === 10 ? endDate + 'T23:59:59.999Z' : endDate;
          dateConditions.push({ date: { $lte: endStr } });
        }
      }

      // If startDate and/or endDate specified, filter by date (Date or string ISO)
      if (startDate && endDate) {
        const sDate = new Date(startDate);
        const eDate =
          typeof endDate === 'string' && endDate.length === 10
            ? new Date(endDate + 'T23:59:59.999Z')
            : new Date(endDate);
        const endStr = endDate.length === 10 ? endDate + 'T23:59:59.999Z' : endDate;

        txMatch.$or = [
          { date: { $gte: sDate, $lte: eDate } },
          { date: { $gte: startDate, $lte: endStr } },
        ];
      } else if (startDate) {
        const sDate = new Date(startDate);
        txMatch.$or = [{ date: { $gte: sDate } }, { date: { $gte: startDate } }];
      } else if (endDate) {
        const eDate =
          typeof endDate === 'string' && endDate.length === 10
            ? new Date(endDate + 'T23:59:59.999Z')
            : new Date(endDate);
        const endStr = endDate.length === 10 ? endDate + 'T23:59:59.999Z' : endDate;
        txMatch.$or = [{ date: { $lte: eDate } }, { date: { $lte: endStr } }];
      }

      const txAggregation = await mongoose.connection
        .collection('transactions')
        .aggregate([
          { $match: txMatch },
          {
            $group: {
              _id: { categoryId: '$categoryId', type: '$type' },
              totalAmount: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
        ])
        .toArray();

      // Aggregate totals per category
      const catTotalsMap = new Map();
      for (const row of txAggregation) {
        if (!row._id || !row._id.categoryId) continue;
        const catId = String(row._id.categoryId);
        if (!catTotalsMap.has(catId)) {
          catTotalsMap.set(catId, { expense: 0, refund: 0, income: 0, count: 0 });
        }
        const entry = catTotalsMap.get(catId);
        entry.count += row.count;
        if (row._id.type === 'expense') {
          entry.expense += row.totalAmount;
        } else if (row._id.type === 'refund') {
          entry.refund += row.totalAmount;
        } else if (row._id.type === 'income') {
          entry.income += row.totalAmount;
        }
      }

      let overallTotal = 0;
      const totals = categories.map((cat) => {
        const idStr = String(cat._id);
        const stats = catTotalsMap.get(idStr) || { expense: 0, refund: 0, income: 0, count: 0 };
        let total = 0;

        if (cat.type === 'expense') {
          // Expenses minus refunds
          const net = stats.expense - stats.refund;
          total = Math.max(0, net);
        } else if (cat.type === 'income') {
          total = stats.income;
        }

        overallTotal += total;

        return {
          id: idStr,
          name: cat.name,
          type: cat.type,
          icon: cat.icon,
          color: cat.color,
          isDefault: Boolean(cat.isDefault),
          isArchived: Boolean(cat.isArchived),
          total, // in integer paise
          transactionCount: stats.count,
        };
      });

      // Calculate percentage for each
      const totalsWithPercentage = totals.map((item) => ({
        ...item,
        percentage: overallTotal > 0 ? Number(((item.total / overallTotal) * 100).toFixed(1)) : 0,
      }));

      // Sort by total descending, then name ascending
      totalsWithPercentage.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

      return {
        totals: totalsWithPercentage,
        overallTotal,
        startDate: startDate || null,
        endDate: endDate || null,
        type: type || null,
      };
    },
  };
}
