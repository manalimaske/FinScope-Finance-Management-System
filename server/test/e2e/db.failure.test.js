import request from 'supertest';
import express from 'express';
import { buildTestApp } from '../helpers/app.js';
import { createErrorHandler } from '../../src/middleware/errorHandler.js';
import { createLogger } from '../../src/utils/logger.js';

describe('Module 15: DB Failure Handling & Resilience', () => {
  let app;

  beforeAll(() => {
    app = buildTestApp();
  });

  test('GET /api/health reports 503 DB_UNAVAILABLE when database is disconnected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'DB_UNAVAILABLE', message: 'Database is disconnected' },
    });
  });

  test('Central error handler transforms MongoDB disconnection errors into 503 DB_UNAVAILABLE', async () => {
    const disconnectedError = new Error('Client must be connected before running operations');
    disconnectedError.name = 'MongoNotConnectedError';

    const testApp = express();
    testApp.get('/test-db-drop', () => {
      throw disconnectedError;
    });
    testApp.use(createErrorHandler({ logger: createLogger({ level: 'silent' }) }));

    const res = await request(testApp).get('/test-db-drop');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DB_UNAVAILABLE');
    expect(res.body.error.message).toBe('Database service is temporarily unavailable');
  });
});
