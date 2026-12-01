/** Forwards rejected promises from async route handlers to the error handler (Express 4). */
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
