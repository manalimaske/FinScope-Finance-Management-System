import mongoose from 'mongoose';
import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Category } from '../../src/models/Category.js';

describe('Category routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();
    user1 = await createUser({ email: 'cat_client1_integ@example.com' });
    user2 = await createUser({ email: 'cat_client2_integ@example.com' });
    client1 = new TestClient(app);
    client2 = new TestClient(app);
    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Category.deleteMany({});
    await mongoose.connection.collection('transactions').deleteMany({});
  });

  describe('POST /api/categories', () => {
    test('requires authentication', async () => {
      const anon = new TestClient(app);
      const res = await anon.post('/api/categories', {
        name: 'Dining',
        type: 'expense',
        icon: 'utensils',
        color: '#F97316',
      });
      expect(res.status).toBe(401);
    });

    test('creates category successfully', async () => {
      const res = await client1.post('/api/categories', {
        name: 'Fine Dining',
        type: 'expense',
        icon: 'utensils',
        color: '#F97316',
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.category.name).toBe('Fine Dining');
      expect(res.body.data.category.type).toBe('expense');
      expect(res.body.data.category.icon).toBe('utensils');
      expect(res.body.data.category.color).toBe('#F97316');
      expect(res.body.data.category.isArchived).toBe(false);
      expect(res.body.data.category.isDefault).toBe(false);
      expect(res.body.data.category.transactionCount).toBe(0);
    });

    test('validates payload schema', async () => {
      const res = await client1.post('/api/categories', {
        name: '',
        type: 'invalid',
        icon: '',
        color: '',
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('rejects duplicate category name per type case-insensitively', async () => {
      await client1.post('/api/categories', {
        name: 'Gadgets',
        type: 'expense',
        icon: 'smartphone',
        color: '#3B82F6',
      });

      const res = await client1.post('/api/categories', {
        name: 'gadgets',
        type: 'expense',
        icon: 'smartphone',
        color: '#3B82F6',
      });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CATEGORY_ALREADY_EXISTS');
    });
  });

  describe('GET /api/categories', () => {
    test('auto-seeds default categories on first listing', async () => {
      const res = await client1.get('/api/categories');
      expect(res.status).toBe(200);
      expect(res.body.data.categories.length).toBe(15);
    });

    test('filters by type and archived status', async () => {
      const listRes = await client1.get('/api/categories?type=expense');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.categories.length).toBe(9);
      expect(listRes.body.data.categories.every((c) => c.type === 'expense')).toBe(true);

      const targetCat = listRes.body.data.categories[0];
      await client1.patch(`/api/categories/${targetCat.id}/archive`);

      const activeRes = await client1.get('/api/categories?archived=false');
      expect(activeRes.body.data.categories.length).toBe(14);

      const archivedRes = await client1.get('/api/categories?archived=true');
      expect(archivedRes.body.data.categories.length).toBe(1);
      expect(archivedRes.body.data.categories[0].id).toBe(targetCat.id);
    });
  });

  describe('GET /api/categories/:id', () => {
    test('returns category details', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Groceries',
        type: 'expense',
        icon: 'shopping-bag',
        color: '#10B981',
      });
      const catId = createRes.body.data.category.id;

      const res = await client1.get(`/api/categories/${catId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.category.name).toBe('Groceries');
    });

    test('returns 404 for category belonging to another user', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Private Expense',
        type: 'expense',
        icon: 'tag',
        color: '#6B7280',
      });
      const catId = createRes.body.data.category.id;

      const res = await client2.get(`/api/categories/${catId}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('CATEGORY_NOT_FOUND');
    });
  });

  describe('PATCH /api/categories/:id', () => {
    test('updates name, icon, and color', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Internet',
        type: 'expense',
        icon: 'wifi',
        color: '#3B82F6',
      });
      const catId = createRes.body.data.category.id;

      const res = await client1.patch(`/api/categories/${catId}`, {
        name: 'Broadband & Fiber',
        icon: 'zap',
        color: '#F59E0B',
      });
      expect(res.status).toBe(200);
      expect(res.body.data.category.name).toBe('Broadband & Fiber');
      expect(res.body.data.category.icon).toBe('zap');
      expect(res.body.data.category.color).toBe('#F59E0B');
    });

    test('rejects duplicate name on rename', async () => {
      await client1.post('/api/categories', {
        name: 'Fuel',
        type: 'expense',
        icon: 'car',
        color: '#F97316',
      });

      const createRes = await client1.post('/api/categories', {
        name: 'Gas',
        type: 'expense',
        icon: 'car',
        color: '#F97316',
      });
      const catId = createRes.body.data.category.id;

      const res = await client1.patch(`/api/categories/${catId}`, {
        name: 'fuel',
      });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CATEGORY_ALREADY_EXISTS');
    });
  });

  describe('PATCH /api/categories/:id/archive and unarchive', () => {
    test('archives and unarchives successfully', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Side Hustle',
        type: 'income',
        icon: 'laptop',
        color: '#06B6D4',
      });
      const catId = createRes.body.data.category.id;

      const archiveRes = await client1.patch(`/api/categories/${catId}/archive`);
      expect(archiveRes.status).toBe(200);
      expect(archiveRes.body.data.category.isArchived).toBe(true);

      const unarchiveRes = await client1.patch(`/api/categories/${catId}/unarchive`);
      expect(unarchiveRes.status).toBe(200);
      expect(unarchiveRes.body.data.category.isArchived).toBe(false);
    });
  });

  describe('DELETE /api/categories/:id', () => {
    test('deletes unused category', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Temporary Cat',
        type: 'expense',
        icon: 'tag',
        color: '#6B7280',
      });
      const catId = createRes.body.data.category.id;

      const res = await client1.delete(`/api/categories/${catId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);

      const verifyRes = await client1.get(`/api/categories/${catId}`);
      expect(verifyRes.status).toBe(404);
    });

    test('rejects delete when category has transactions', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Snacks',
        type: 'expense',
        icon: 'utensils',
        color: '#F97316',
      });
      const catId = createRes.body.data.category.id;

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        categoryId: new mongoose.Types.ObjectId(catId),
        type: 'expense',
        amount: 15000,
        date: new Date(),
      });

      const res = await client1.delete(`/api/categories/${catId}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CATEGORY_IN_USE');
    });
  });

  describe('GET /api/categories/totals', () => {
    test('returns totals for categories across date range', async () => {
      const createRes = await client1.post('/api/categories', {
        name: 'Movies',
        type: 'expense',
        icon: 'film',
        color: '#6366F1',
      });
      const catId = createRes.body.data.category.id;

      await mongoose.connection.collection('transactions').insertOne({
        userId: user1._id,
        categoryId: new mongoose.Types.ObjectId(catId),
        type: 'expense',
        amount: 80000,
        date: new Date('2026-04-10T12:00:00.000Z'),
      });

      const res = await client1.get(
        '/api/categories/totals?startDate=2026-04-01&endDate=2026-04-30&type=expense',
      );
      expect(res.status).toBe(200);
      expect(res.body.data.overallTotal).toBe(80000);
      const movieItem = res.body.data.totals.find((t) => t.id === catId);
      expect(movieItem).toBeDefined();
      expect(movieItem.total).toBe(80000);
      expect(movieItem.percentage).toBe(100);
    });
  });
});
