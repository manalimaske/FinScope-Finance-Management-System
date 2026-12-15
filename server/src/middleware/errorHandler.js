import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

function classify(error) {
  if (error instanceof AppError) {
    return { status: error.statusCode, code: error.code, message: error.message };
  }
  if (error instanceof ZodError) {
    return { status: 400, code: 'VALIDATION_ERROR', message: 'Request data is invalid' };
  }
  if (error?.type === 'entity.parse.failed') {
    return { status: 400, code: 'INVALID_JSON', message: 'Request body is not valid JSON' };
  }
  if (error?.type === 'entity.too.large') {
    return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
  }
  if (error?.name === 'MulterError') {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return {
        status: 400,
        code: 'FILE_TOO_LARGE',
        message: 'Uploaded file exceeds the 5 MB size limit.',
      };
    }
    return { status: 400, code: 'UPLOAD_ERROR', message: 'File upload is invalid.' };
  }
  if (error instanceof mongoose.Error.CastError) {
    return { status: 404, code: 'NOT_FOUND', message: 'Resource not found' };
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return { status: 400, code: 'VALIDATION_ERROR', message: 'Request data is invalid' };
  }
  if (
    error?.name === 'MongoServerSelectionError' ||
    error?.name === 'MongoNotConnectedError' ||
    error?.name === 'MongoNetworkError' ||
    error?.name === 'MongooseServerSelectionError'
  ) {
    return {
      status: 503,
      code: 'DB_UNAVAILABLE',
      message: 'Database service is temporarily unavailable',
    };
  }
  if (error?.code === 11000) {
    return {
      status: 409,
      code: 'DUPLICATE',
      message: 'A record with these details already exists',
    };
  }
  return null;
}

/**
 * Central error handler: every error leaves as { success: false, error: { code, message } }.
 * Unexpected errors are logged with their stack and answered with a generic 500, so stack
 * traces and internal messages never reach the client.
 */
export function createErrorHandler({ logger }) {
  // Express recognises error handlers by their four parameters.
  return (error, req, res, _next) => {
    const known = classify(error);
    if (known) {
      if (known.status >= 500) {
        logger.error(known.message, { code: known.code, method: req.method, path: req.path });
      } else if (error instanceof mongoose.Error.CastError) {
        logger.warn('CastError encountered', {
          method: req.method,
          path: req.path,
          error: error.message,
        });
      }
      return sendError(res, known.status, known.code, known.message);
    }
    logger.error('Unhandled error', {
      method: req.method,
      path: req.path,
      error: error?.message,
      stack: error?.stack,
    });
    return sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
  };
}
