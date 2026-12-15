import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Transaction } from '../../src/models/Transaction.js';
import { Category } from '../../src/models/Category.js';
import { Account } from '../../src/models/Account.js';
import { monthRange } from '@finscope/shared/dates';

describe('Report Integration Routes', () => {
  let app;
  let user1;
  let client1;
  let unauthClient;
  let account;
  let category;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    user1 = await createUser({
      email: 'report_integ_u1@example.com',
      preferences: { timezone: 'UTC', currency: 'INR' },
    });

    client1 = new TestClient(app);
    unauthClient = new TestClient(app);

    await client1.login(user1.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Transaction.deleteMany({});
    await Category.deleteMany({});
    await Account.deleteMany({});

    account = await Account.create({
      userId: user1._id,
      name: 'Primary Checking',
      type: 'Bank',
      openingBalance: 100000,
    });

    category = await Category.create({
      userId: user1._id,
      name: 'Food & Dining',
      type: 'expense',
      color: '#EF4444',
      icon: 'food',
    });

    // Dated inside the current month (user timezone UTC) so the 'this_month' preset always
    // covers them, whenever the suite runs. Seconds after the month starts, so never future.
    const { start: monthStart } = monthRange(new Date(), 'UTC');
    const inThisMonth = (seconds) => new Date(monthStart.getTime() + seconds * 1000);

    await Transaction.create([
      {
        userId: user1._id,
        accountId: account._id,
        amount: 50000,
        type: 'income',
        description: 'Monthly Pay',
        date: inThisMonth(1),
      },
      {
        userId: user1._id,
        accountId: account._id,
        categoryId: category._id,
        amount: 15000,
        type: 'expense',
        description: 'Dinner with friends',
        date: inThisMonth(2),
      },
    ]);
  });

  it('requires authentication on report endpoints', async () => {
    const res1 = await unauthClient.get('/api/reports');
    expect(res1.status).toBe(401);

    const res2 = await unauthClient.get('/api/reports/export/csv');
    expect(res2.status).toBe(401);

    const res3 = await unauthClient.get('/api/reports/export/pdf');
    expect(res3.status).toBe(401);

    const res4 = await unauthClient.get('/api/reports/export/summary-pdf');
    expect(res4.status).toBe(401);
  });

  it('gets financial report data with preset', async () => {
    const res = await client1.get('/api/reports?preset=this_month');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totals.income).toBe(50000);
    expect(res.body.data.totals.expense).toBe(15000);
    expect(res.body.data.totals.netSavings).toBe(35000);
    expect(res.body.data.categoryBreakdown).toHaveLength(1);
    expect(res.body.data.categoryBreakdown[0].categoryName).toBe('Food & Dining');
  });

  it('validates date range query parameters', async () => {
    const res = await client1.get('/api/reports?startDate=2026-11-20&endDate=2026-11-10');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('exports transactions to CSV file', async () => {
    const res = await client1.get('/api/reports/export/csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain(
      'attachment; filename="finscope-transactions-',
    );
    expect(res.text).toContain('Date,Description,Amount,Type,Category,Account');
    expect(res.text).toContain('Dinner with friends');
  });

  it('exports statement PDF document', async () => {
    const res = await client1.get('/api/reports/export/pdf?preset=this_month');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain(
      'attachment; filename="finscope-statement-',
    );
    expect(res.body).toBeDefined();
  });

  it('exports executive summary financial report PDF document', async () => {
    const res = await client1.get('/api/reports/export/summary-pdf?preset=this_month');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment; filename="finscope-report-');
    expect(res.body).toBeDefined();
  });
});
