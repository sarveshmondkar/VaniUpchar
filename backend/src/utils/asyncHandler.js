// Wraps async route/controller functions so rejected promises are
// forwarded to Express's centralized error-handling middleware.
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
