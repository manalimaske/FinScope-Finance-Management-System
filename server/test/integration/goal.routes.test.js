import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { SavingsGoal } from '../../src/models/SavingsGoal.js';
import { GoalContribution } from '../../src/models/GoalContribution.js';

describe('Goal Integration Routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;
  let unauthClient;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    user1 = await createUser({
      email: 'goal_integ_u1@example.com',
      preferences: { timezone: 'UTC' },
    });
    user2 = await createUser({
      email: 'goal_integ_u2@example.com',
      preferences: { timezone: 'UTC' },
    });

    client1 = new TestClient(app);
    client2 = new TestClient(app);
    unauthClient = new TestClient(app);

    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await SavingsGoal.deleteMany({});
    await GoalContribution.deleteMany({});
  });

  describe('Authentication protection', () => {
    it('returns 401 for unauthenticated requests', async () => {
      const res = await unauthClient.get('/api/goals');
      expect(res.status).toBe(401);
    });
  });

  describe('Goal CRUD & lifecycle', () => {
    it('creates, reads, updates status, and deletes a savings goal', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      // 1. Create Goal
      const createRes = await client1.post('/api/goals', {
        name: 'New Car',
        targetAmount: 50000000, // 500,000 INR
        targetDate: futureDate.toISOString(),
        initialSavedAmount: 5000000,
        notes: 'Down payment',
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      const goal = createRes.body.data.goal;
      expect(goal.name).toBe('New Car');
      expect(goal.savedAmount).toBe(5000000);
      expect(goal.remainingAmount).toBe(45000000);
      expect(goal.status).toBe('active');

      // 2. List Goals
      const listRes = await client1.get('/api/goals');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.goals).toHaveLength(1);

      // 3. Summary
      const summaryRes = await client1.get('/api/goals/summary');
      expect(summaryRes.status).toBe(200);
      expect(summaryRes.body.data.totalTarget).toBe(50000000);
      expect(summaryRes.body.data.totalSaved).toBe(5000000);
      expect(summaryRes.body.data.counts.active).toBe(1);

      // 4. Update Status (pause goal)
      const statusRes = await client1.patch(`/api/goals/${goal.id}/status`, {
        status: 'paused',
      });
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.goal.status).toBe('paused');

      // 5. Delete Goal
      const deleteRes = await client1.delete(`/api/goals/${goal.id}`);
      expect(deleteRes.status).toBe(200);

      const verifyRes = await client1.get(`/api/goals/${goal.id}`);
      expect(verifyRes.status).toBe(404);
    });

    it('rejects past target date on creation with 400', async () => {
      const pastDate = new Date(Date.now() - 1000 * 60 * 60 * 24);
      const res = await client1.post('/api/goals', {
        name: 'Past Goal',
        targetAmount: 100000,
        targetDate: pastDate.toISOString(),
      });

      expect(res.status).toBe(400);
    });
  });

  describe('Contribution operations', () => {
    it('adds, lists, updates, and deletes contributions', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const goalRes = await client1.post('/api/goals', {
        name: 'House Renovation',
        targetAmount: 20000000,
        targetDate: futureDate.toISOString(),
      });
      const goalId = goalRes.body.data.goal.id;

      // Add Contribution
      const addRes = await client1.post(`/api/goals/${goalId}/contributions`, {
        amount: 2500000,
        notes: 'Bonus received',
      });
      expect(addRes.status).toBe(201);
      const contrib = addRes.body.data.contribution;
      expect(contrib.amount).toBe(2500000);
      expect(addRes.body.data.goal.savedAmount).toBe(2500000);

      // List Contributions
      const listRes = await client1.get(`/api/goals/${goalId}/contributions`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.contributions).toHaveLength(1);

      // Update Contribution
      const updateRes = await client1.put(`/api/goals/${goalId}/contributions/${contrib.id}`, {
        amount: 3000000,
        notes: 'Updated bonus',
      });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.contribution.amount).toBe(3000000);
      expect(updateRes.body.data.goal.savedAmount).toBe(3000000);

      // Delete Contribution
      const deleteRes = await client1.delete(`/api/goals/${goalId}/contributions/${contrib.id}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data.goal.savedAmount).toBe(0);
    });
  });

  describe('Cross-user isolation', () => {
    it('prevents user2 from reading or modifying user1 goal', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const goalRes = await client1.post('/api/goals', {
        name: 'User 1 Goal',
        targetAmount: 1000000,
        targetDate: futureDate.toISOString(),
      });
      const goalId = goalRes.body.data.goal.id;

      // User 2 GET -> 404
      const getRes = await client2.get(`/api/goals/${goalId}`);
      expect(getRes.status).toBe(404);

      // User 2 PUT -> 404
      const putRes = await client2.put(`/api/goals/${goalId}`, { name: 'Hacked' });
      expect(putRes.status).toBe(404);

      // User 2 DELETE -> 404
      const delRes = await client2.delete(`/api/goals/${goalId}`);
      expect(delRes.status).toBe(404);
    });
  });
});
