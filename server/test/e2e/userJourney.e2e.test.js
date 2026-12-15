import {
  buildTestApp,
  connectTestDb,
  createMemoryMailer,
  disconnectTestDb,
} from '../helpers/app.js';
import { PASSWORD, TestClient, tokenFromEmail, uniqueEmail } from '../helpers/auth.js';
import { USER_OWNED_MODELS } from '../../src/models/userDataRegistry.js';
import { User } from '../../src/models/User.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { daysAgo, daysFromNow } from '../helpers/dates.js';

describe('Module 15: E2E Complete User Lifecycle & Cascade Purge', () => {
  let app;
  let mailer;

  beforeAll(async () => {
    await connectTestDb();
    mailer = createMemoryMailer();
    app = buildTestApp({}, { mailer });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  test('Full User Journey: Registration -> Onboarding -> Operations -> Reporting -> Account Purge', async () => {
    const client = new TestClient(app);
    const email = uniqueEmail('journey');
    const userPassword = PASSWORD;

    // 1. Registration
    const registerRes = await client.post('/api/auth/register', {
      name: 'Priya Sharma',
      email,
      password: userPassword,
    });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);

    const emailMsg = mailer.lastTo(email);
    expect(emailMsg).toBeDefined();
    const verifyToken = tokenFromEmail(emailMsg);
    expect(verifyToken).toBeTruthy();

    // 2. Email Verification
    const verifyRes = await client.post('/api/auth/verify-email', {
      token: verifyToken,
    });
    expect(verifyRes.status).toBe(200);

    // 3. Login
    const loginRes = await client.login(email, userPassword);
    expect(loginRes.status).toBe(200);
    const userId = loginRes.body.data.user.id;
    expect(userId).toBeTruthy();

    // 4. Initial Setup Wizard
    const setupRes = await client.post('/api/setup', {
      preferences: {
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        monthlyIncome: 15000000, // 150,000 INR
        budgetStartDay: 1,
        reportingPeriod: 'calendar_month',
        theme: 'system',
      },
      account: {
        name: 'HDFC Salary Bank',
        type: 'Bank',
        openingBalance: 5000000, // 50,000 INR
      },
    });
    expect(setupRes.status).toBe(200);
    const primaryAccountId = setupRes.body.data.account.id || setupRes.body.data.account._id;
    expect(primaryAccountId).toBeTruthy();

    // 5. Create Second Financial Account
    const acc2Res = await client.post('/api/accounts', {
      name: 'Emergency Cash',
      type: 'Cash',
      openingBalance: 1000000, // 10,000 INR
    });
    expect(acc2Res.status).toBe(201);
    const cashAccountId = acc2Res.body.data.account.id || acc2Res.body.data.account._id;

    // 6. Create Custom Category
    const catRes = await client.post('/api/categories', {
      name: 'Electronics & Tech',
      type: 'expense',
      icon: 'cpu',
      color: '#6366F1',
    });
    expect(catRes.status).toBe(201);
    const customCatId = catRes.body.data.category.id || catRes.body.data.category._id;

    // Fetch seeded salary category
    const catListRes = await client.get('/api/categories');
    expect(catListRes.status).toBe(200);
    const categories = catListRes.body.data.categories;
    const salaryCat = categories.find((c) => c.type === 'income');
    expect(salaryCat).toBeDefined();
    const salaryCatId = salaryCat.id || salaryCat._id;

    // 7. Record Income Transaction
    const incRes = await client.sendWithHeaders(
      'post',
      '/api/transactions',
      {
        accountId: primaryAccountId,
        categoryId: salaryCatId,
        type: 'income',
        amount: 10000000, // 100,000 INR
        date: daysAgo(3),
        description: 'Monthly Salary',
      },
      { 'Idempotency-Key': `e2e-inc-${Date.now()}` },
    );
    expect(incRes.status).toBe(201);

    // 8. Record Expense Transaction
    const expRes = await client.sendWithHeaders(
      'post',
      '/api/transactions',
      {
        accountId: primaryAccountId,
        categoryId: customCatId,
        type: 'expense',
        amount: 2500000, // 25,000 INR
        date: daysAgo(2),
        description: 'Mechanical Keyboard and Mouse',
      },
      { 'Idempotency-Key': `e2e-exp-${Date.now()}` },
    );
    expect(expRes.status).toBe(201);

    // 9. Record Inter-Account Transfer
    const trfRes = await client.sendWithHeaders(
      'post',
      '/api/transactions',
      {
        accountId: primaryAccountId,
        toAccountId: cashAccountId,
        type: 'transfer',
        amount: 500000, // 5,000 INR
        date: daysAgo(1),
        description: 'ATM Cash Withdrawal',
      },
      { 'Idempotency-Key': `e2e-trf-${Date.now()}` },
    );
    expect(trfRes.status).toBe(201);

    // 10. Create Monthly Budget
    const budgetRes = await client.post('/api/budgets', {
      periodStart: daysAgo(20),
      periodEnd: daysFromNow(10).toISOString().slice(0, 10),
      overallLimit: 5000000, // 50,000 INR
      categoryLimits: [{ categoryId: customCatId, limit: 3000000 }],
    });
    expect(budgetRes.status).toBe(201);

    // 11. Create Savings Goal and Contribute
    const goalRes = await client.post('/api/goals', {
      name: 'MacBook Pro M4',
      targetAmount: 20000000, // 200,000 INR
      targetDate: daysFromNow(200).toISOString().slice(0, 10),
      initialSavedAmount: 2000000, // 20,000 INR
    });
    expect(goalRes.status).toBe(201);
    const goalId = goalRes.body.data.goal.id || goalRes.body.data.goal._id;

    const contribRes = await client.post(`/api/goals/${goalId}/contributions`, {
      amount: 1000000, // 10,000 INR
      date: daysAgo(1),
      notes: 'Mid-month savings allocation',
    });
    expect(contribRes.status).toBe(201);

    // 12. Create Recurring Rule
    const ruleRes = await client.post('/api/recurring', {
      accountId: primaryAccountId,
      categoryId: customCatId,
      type: 'expense',
      amount: 150000, // 1,500 INR
      frequency: 'monthly',
      startDate: daysAgo(20),
      description: 'Cloud Server VPS Hosting',
    });
    expect(ruleRes.status).toBe(201);

    // 13. Notifications Retrieval & Read Mark
    const notifsRes = await client.get('/api/notifications');
    expect(notifsRes.status).toBe(200);

    // 14. Financial Reports & Exports
    const csvRes = await client.get('/api/reports/export/csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Monthly Salary');

    const pdfRes = await client.get('/api/reports/export/pdf');
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toBe('application/pdf');

    const summaryPdfRes = await client.get('/api/reports/export/summary-pdf');
    expect(summaryPdfRes.status).toBe(200);
    expect(summaryPdfRes.headers['content-type']).toBe('application/pdf');

    const gdprRes = await client.get('/api/profile/export');
    expect(gdprRes.status).toBe(200);
    expect(gdprRes.body.user.email).toBe(email);
    expect(gdprRes.body.accounts.length).toBe(2);

    // 15. Permanent Account Deletion
    const deleteRes = await client.delete('/api/auth/account', {
      password: userPassword,
      confirmation: 'DELETE',
    });
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);

    // 16. Verify Total Cascade Purge
    // User doc itself must be deleted
    const userDoc = await User.findById(userId);
    expect(userDoc).toBeNull();

    // Every single model in USER_OWNED_MODELS must have strictly 0 documents linked to this userId
    for (const Model of USER_OWNED_MODELS) {
      const remainingDocs = await Model.countDocuments({ userId });
      expect(remainingDocs).toBe(0);
    }

    // Verify the single anonymous deletion entry exists
    const anonLog = await ActivityLog.findOne({ event: 'account_deleted' });
    expect(anonLog).not.toBeNull();
    expect(anonLog.userId).toBeNull();
  });
});
