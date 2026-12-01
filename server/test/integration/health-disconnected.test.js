import request from 'supertest';
import { buildTestApp } from '../helpers/app.js';

// This file never connects to MongoDB, so the API must report the database as unavailable.
describe('GET /api/health without a database connection', () => {
  it('returns 503 DB_UNAVAILABLE', async () => {
    const res = await request(buildTestApp()).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'DB_UNAVAILABLE', message: 'Database is disconnected' },
    });
  });
});
