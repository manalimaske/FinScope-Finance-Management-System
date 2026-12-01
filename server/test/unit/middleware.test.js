import { jest } from '@jest/globals';
import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { z } from 'zod';
import { asyncHandler } from '../../src/middleware/asyncHandler.js';
import { createErrorHandler } from '../../src/middleware/errorHandler.js';
import { validate } from '../../src/middleware/validate.js';
import { AppError } from '../../src/utils/AppError.js';
import { createLogger } from '../../src/utils/logger.js';
import { sendSuccess } from '../../src/utils/response.js';
import {
  objectIdSchema,
  positivePaiseSchema,
  timeZoneSchema,
} from '../../src/validators/common.js';

function appThrowing(error, logger = createLogger({ level: 'silent' })) {
  const app = express();
  app.get(
    '/boom',
    asyncHandler(async () => {
      throw error;
    }),
  );
  app.use(createErrorHandler({ logger }));
  return app;
}

describe('error handler', () => {
  const duplicateKey = Object.assign(new Error('E11000 duplicate key'), { code: 11000 });

  it.each([
    [new AppError(422, 'UNPROCESSABLE', 'Nope'), 422, 'UNPROCESSABLE', 'Nope'],
    [z.string().safeParse(1).error, 400, 'VALIDATION_ERROR', 'Request data is invalid'],
    [
      new mongoose.Error.CastError('ObjectId', 'abc', '_id'),
      404,
      'NOT_FOUND',
      'Resource not found',
    ],
    [new mongoose.Error.ValidationError(), 400, 'VALIDATION_ERROR', 'Request data is invalid'],
    [duplicateKey, 409, 'DUPLICATE', 'A record with these details already exists'],
  ])('maps %p to %p %p', async (error, status, code, message) => {
    const res = await request(appThrowing(error)).get('/boom');
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ success: false, error: { code, message } });
  });

  it('hides unexpected errors behind a generic 500 and logs the details', async () => {
    const logger = { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const res = await request(
      appThrowing(new Error('connection string mongodb://user:secret@host leaked'), logger),
    ).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/secret|stack|at /);
    expect(logger.error).toHaveBeenCalledWith(
      'Unhandled error',
      expect.objectContaining({ stack: expect.any(String) }),
    );
  });

  it('never sends a stack trace in production', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await request(appThrowing(new TypeError('x is undefined'))).get('/boom');
      expect(res.status).toBe(500);
      expect(Object.keys(res.body.error)).toEqual(['code', 'message']);
      expect(res.text).not.toContain('TypeError');
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

describe('validate middleware', () => {
  const app = express();
  app.use(express.json());
  app.post(
    '/items/:id',
    validate({
      params: z.strictObject({ id: objectIdSchema }),
      query: z.strictObject({ dryRun: z.enum(['true', 'false']).optional() }),
      body: z.strictObject({ amount: positivePaiseSchema, timeZone: timeZoneSchema }),
    }),
    (req, res) => sendSuccess(res, { params: req.params, query: req.query, body: req.body }, 201),
  );
  app.use(createErrorHandler({ logger: createLogger({ level: 'silent' }) }));

  const id = '6560f1f0c2a4b1a2b3c4d5e6';
  const validBody = { amount: 1999, timeZone: 'Asia/Kolkata' };

  it('passes parsed values through on success', async () => {
    const res = await request(app).post(`/items/${id}?dryRun=true`).send(validBody);
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ params: { id }, query: { dryRun: 'true' }, body: validBody });
  });

  it('rejects unknown body fields', async () => {
    const res = await request(app)
      .post(`/items/${id}`)
      .send({ ...validBody, userId: '6560f1f0c2a4b1a2b3c4d5e7' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain('userId');
  });

  it('rejects unknown query fields and bad params', async () => {
    const badQuery = await request(app).post(`/items/${id}?admin=true`).send(validBody);
    expect(badQuery.status).toBe(400);
    const badParam = await request(app).post('/items/not-an-id').send(validBody);
    expect(badParam.status).toBe(400);
    expect(badParam.body.error.message).toContain('params.id');
  });

  it.each([
    [{ amount: 19.99, timeZone: 'UTC' }, 'body.amount'],
    [{ amount: 0, timeZone: 'UTC' }, 'body.amount'],
    [{ amount: -5, timeZone: 'UTC' }, 'body.amount'],
    [{ amount: '1999', timeZone: 'UTC' }, 'body.amount'],
    [{ amount: 1e14, timeZone: 'UTC' }, 'body.amount'],
    [{ amount: 100, timeZone: 'Mars/Base' }, 'body.timeZone'],
    [{ timeZone: 'UTC' }, 'body.amount'],
  ])('rejects invalid body %o', async (body, field) => {
    const res = await request(app).post(`/items/${id}`).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain(field);
  });
});
