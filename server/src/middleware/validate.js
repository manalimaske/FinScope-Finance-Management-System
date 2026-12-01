import { AppError } from '../utils/AppError.js';

const PARTS = ['params', 'query', 'body'];

function describeIssues(part, error) {
  return error.issues
    .slice(0, 5)
    .map((issue) => `${[part, ...issue.path].join('.')}: ${issue.message}`)
    .join('; ');
}

/**
 * Validates req.params / req.query / req.body against Zod schemas and replaces them with
 * the parsed values. Use strict schemas (z.strictObject) so unknown fields are rejected.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        return next(new AppError(400, 'VALIDATION_ERROR', describeIssues(part, result.error)));
      }
      req[part] = result.data;
    }
    return next();
  };
}
