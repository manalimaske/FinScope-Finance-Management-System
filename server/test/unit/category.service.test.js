import mongoose from 'mongoose';
import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { createCategoryService } from '../../src/services/category.service.js';
import { Category } from '../../src/models/Category.js';

describe('Category Service', () => {
  let service;
  let user1;
  let user2;

  beforeAll(async () => {
    await connectTestDb();
    service = createCategoryService();
    user1 = await createUser({ email: 'cat_user1_unit@example.com' });
    user2 = await createUser({ email: 'cat_user2_unit@example.com' });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Category.deleteMany({});
    await mongoose.connection.collection('transactions').deleteMany({});
  });

  describe('createCategory', () => {
    test('creates an expense category successfully', async () => {
      const category = await service.createCategory(user1._id, {
        name: 'Dining Out',
        type: 'expense',
        icon: 'utensils',
        color: '#F97316',
      });

      expect(category.name).toBe('Dining Out');
      expect(category.type).toBe('expense');
      expect(category.icon).toBe('utensils');
      expect(category.color).toBe('#F97316');
      expect(category.isDefault).toBe(false);
      expect(category.isArchived).toBe(false);
      expect(category.transactionCount).toBe(0);
    });

    test('creates an income category successfully', async () => {
      const category = await service.createCategory(user1._id, {
        name: 'Dividends',
        type: 'income',
        icon: 'trending-up',
        color: '#10B981',
      });

      expect(category.name).toBe('Dividends');
      expect(category.type).toBe('income');
    });

    test('rejects invalid category type', async () => {
      await expect(
        service.createCategory(user1._id, {
          name: 'Invalid Type',
          type: 'invalid_type',
          icon: 'tag',
          color: '#10B981',
        }),
      ).rejects.toThrow('Category type must be one of');
    });

    test('rejects blank name', async () => {
      await expect(
        service.createCategory(user1._id, {
          name: '   ',
          type: 'expense',
          icon: 'tag',
          color: '#10B981',
        }),
      ).rejects.toThrow('Category name must be between 1 and 50 characters.');
    });

    test('rejects duplicate name for same type and user case-insensitively', async () => {
      await service.createCategory(user1._id, {
        name: 'Groceries',
        type: 'expense',
        icon: 'shopping-bag',
        color: '#10B981',
      });

      await expect(
        service.createCategory(user1._id, {
          name: 'groceries',
          type: 'expense',
          icon: 'shopping-bag',
          color: '#10B981',
        }),
      ).rejects.toThrow('A category with this name already exists for this type.');
    });

    test('allows same name across different types', async () => {
      const exp = await service.createCategory(user1._id, {
        name: 'Miscellaneous',
        type: 'expense',
        icon: 'tag',
        color: '#6B7280',
      });

      const inc = await service.createCategory(user1._id, {
        name: 'Miscellaneous',
        type: 'income',
        icon: 'dollar-sign',
        color: '#10B981',
      });

      expect(exp.name).toBe('Miscellaneous');
      expect(inc.name).toBe('Miscellaneous');
      expect(exp.type).toBe('expense');
      expect(inc.type).toBe('income');
    });

    test('allows same category name for different users', async () => {
      await service.createCategory(user1._id, {
        name: 'Tech Subscriptions',
        type: 'expense',
        icon: 'laptop',
        color: '#3B82F6',
      });

      const user2Cat = await service.createCategory(user2._id, {
        name: 'Tech Subscriptions',
        type: 'expense',
        icon: 'laptop',
        color: '#3B82F6',
      });

      expect(user2Cat.name).toBe('Tech Subscriptions');
    });
  });

  describe('getCategories and seedDefaultsIfEmpty', () => {
    test('auto-seeds 15 default categories if user has none', async () => {
      const list = await service.getCategories(user1._id);
      expect(list.length).toBe(15);
      const expenseCount = list.filter((c) => c.type === 'expense').length;
      const incomeCount = list.filter((c) => c.type === 'income').length;
      expect(expenseCount).toBe(9);
      expect(incomeCount).toBe(6);
      expect(list.every((c) => c.isDefault)).toBe(true);
    });

    test('filters by type', async () => {
      const expenseList = await service.getCategories(user1._id, { type: 'expense' });
      expect(expenseList.every((c) => c.type === 'expense')).toBe(true);
      expect(expenseList.length).toBe(9);

      const incomeList = await service.getCategories(user1._id, { type: 'income' });
      expect(incomeList.every((c) => c.type === 'income')).toBe(true);
      expect(incomeList.length).toBe(6);
    });

    test('filters by archived status', async () => {
      const list = await service.getCategories(user1._id);
      const catToArchive = list[0];
      await service.archiveCategory(user1._id, catToArchive.id);

      const activeList = await service.getCategories(user1._id, { archived: 'false' });
      expect(activeList.length).toBe(14);
      expect(activeList.some((c) => c.id === catToArchive.id)).toBe(false);

      const archivedList = await service.getCategories(user1._id, { archived: 'true' });
      expect(archivedList.length).toBe(1);
      expect(archivedList[0].id).toBe(catToArchive.id);

      const allList = await service.getCategories(user1._id, { archived: 'all' });
      expect(allList.length).toBe(15);
    });

    test('returns transaction count per category', async () => {
      const [cat] = await service.getCategories(user1._id, { type: 'expense' });
      await mongoose.connection.collection('transactions').insertMany([
        {
          userId: user1._id,
          categoryId: new mongoose.Types.ObjectId(cat.id),
          type: 'expense',
          amount: 25000,
          date: new Date(),
        },
        {
          userId: user1._id,
          categoryId: new mongoose.Types.ObjectId(cat.id),
          type: 'refund',
          amount: 5000,
          date: new Date(),
        },
      ]);

      const list = await service.getCategories(user1._id, { type: 'expense' });
      const found = list.find((c) => c.id === cat.id);
      expect(found.transactionCount).toBe(2);
    });
  });

  describe('getCategoryById', () => {
    test('returns category with transaction count', async () => {
      const created = await service.createCategory(user1._id, {
        name: 'Books',
        type: 'expense',
        icon: 'book',
        color: '#3B82F6',
      });

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        categoryId: new mongoose.Types.ObjectId(created.id),
        type: 'expense',
        amount: 45000,
        date: new Date(),
      });

      const fetched = await service.getCategoryById(user1._id, created.id);
      expect(fetched.id).toBe(created.id);
      expect(fetched.name).toBe('Books');
      expect(fetched.transactionCount).toBe(1);
    });

    test('throws 404 if category not found or belongs to another user', async () => {
      const created = await service.createCategory(user1._id, {
        name: 'Secret User1 Cat',
        type: 'expense',
        icon: 'tag',
        color: '#6B7280',
      });

      await expect(service.getCategoryById(user2._id, created.id)).rejects.toThrow(
        'Category not found.',
      );
    });
  });

  describe('updateCategory', () => {
    test('updates name, icon, and color', async () => {
      const created = await service.createCategory(user1._id, {
        name: 'Gym',
        type: 'expense',
        icon: 'heart-pulse',
        color: '#EF4444',
      });

      const updated = await service.updateCategory(user1._id, created.id, {
        name: 'Fitness & Gym',
        icon: 'zap',
        color: '#10B981',
      });

      expect(updated.name).toBe('Fitness & Gym');
      expect(updated.icon).toBe('zap');
      expect(updated.color).toBe('#10B981');
    });

    test('rejects duplicate name on update', async () => {
      await service.createCategory(user1._id, {
        name: 'Rent',
        type: 'expense',
        icon: 'home',
        color: '#8B5CF6',
      });

      const created = await service.createCategory(user1._id, {
        name: 'Mortgage',
        type: 'expense',
        icon: 'home',
        color: '#8B5CF6',
      });

      await expect(service.updateCategory(user1._id, created.id, { name: 'rent' })).rejects.toThrow(
        'A category with this name already exists for this type.',
      );
    });
  });

  describe('archive and unarchiveCategory', () => {
    test('toggles category archive status', async () => {
      const created = await service.createCategory(user1._id, {
        name: 'Old Project',
        type: 'income',
        icon: 'laptop',
        color: '#06B6D4',
      });

      const archived = await service.archiveCategory(user1._id, created.id);
      expect(archived.isArchived).toBe(true);

      const unarchived = await service.unarchiveCategory(user1._id, created.id);
      expect(unarchived.isArchived).toBe(false);
    });
  });

  describe('deleteCategory', () => {
    test('deletes an unused category successfully', async () => {
      const created = await service.createCategory(user1._id, {
        name: 'Temp Category',
        type: 'expense',
        icon: 'tag',
        color: '#6B7280',
      });

      const result = await service.deleteCategory(user1._id, created.id);
      expect(result.success).toBe(true);

      await expect(service.getCategoryById(user1._id, created.id)).rejects.toThrow(
        'Category not found.',
      );
    });

    test('rejects delete when category has transactions', async () => {
      const created = await service.createCategory(user1._id, {
        name: 'Coffee Shops',
        type: 'expense',
        icon: 'coffee',
        color: '#F59E0B',
      });

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        categoryId: new mongoose.Types.ObjectId(created.id),
        type: 'expense',
        amount: 25000,
        date: new Date(),
      });

      await expect(service.deleteCategory(user1._id, created.id)).rejects.toThrow(
        'Cannot delete a category that has transactions. Archive it instead.',
      );
    });
  });

  describe('getCategoryTotals', () => {
    test('calculates net expense (expenses minus refunds) and income totals', async () => {
      const food = await service.createCategory(user1._id, {
        name: 'Food & Dining',
        type: 'expense',
        icon: 'utensils',
        color: '#F97316',
      });

      const travel = await service.createCategory(user1._id, {
        name: 'Travel Flights',
        type: 'expense',
        icon: 'plane',
        color: '#3B82F6',
      });

      const salary = await service.createCategory(user1._id, {
        name: 'Primary Salary',
        type: 'income',
        icon: 'briefcase',
        color: '#10B981',
      });

      // Insert transactions
      await mongoose.connection.collection('transactions').insertMany([
        {
          userId: user1._id,
          categoryId: new mongoose.Types.ObjectId(food.id),
          type: 'expense',
          amount: 300000, // 3000.00
          date: new Date('2026-03-10T10:00:00.000Z'),
        },
        {
          userId: user1._id,
          categoryId: new mongoose.Types.ObjectId(travel.id),
          type: 'expense',
          amount: 500000, // 5000.00
          date: new Date('2026-03-15T10:00:00.000Z'),
        },
        {
          userId: user1._id,
          categoryId: new mongoose.Types.ObjectId(travel.id),
          type: 'refund',
          amount: 100000, // 1000.00 refund
          date: new Date('2026-03-16T10:00:00.000Z'),
        },
        {
          userId: user1._id,
          categoryId: new mongoose.Types.ObjectId(salary.id),
          type: 'income',
          amount: 10000000, // 100,000.00
          date: new Date('2026-03-01T10:00:00.000Z'),
        },
      ]);

      // Query expense totals
      const expenseTotals = await service.getCategoryTotals(user1._id, {
        startDate: '2026-03-01',
        endDate: '2026-03-31',
        type: 'expense',
      });

      // Travel net = 500000 - 100000 = 400000
      // Food net = 300000
      // Overall expense total = 700000
      expect(expenseTotals.overallTotal).toBe(700000);
      const travelResult = expenseTotals.totals.find((c) => c.id === travel.id);
      const foodResult = expenseTotals.totals.find((c) => c.id === food.id);

      expect(travelResult.total).toBe(400000);
      expect(travelResult.percentage).toBe(57.1);
      expect(foodResult.total).toBe(300000);
      expect(foodResult.percentage).toBe(42.9);

      // Query income totals
      const incomeTotals = await service.getCategoryTotals(user1._id, {
        startDate: '2026-03-01',
        endDate: '2026-03-31',
        type: 'income',
      });

      expect(incomeTotals.overallTotal).toBe(10000000);
      const salaryResult = incomeTotals.totals.find((c) => c.id === salary.id);
      expect(salaryResult.total).toBe(10000000);
      expect(salaryResult.percentage).toBe(100);
    });
  });
});
