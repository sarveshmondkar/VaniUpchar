// Generic Zod validation middleware.
// Usage: validate({ body: createPatientSchema, query: listQuerySchema, params: idParamSchema })
export const validate = (schemas = {}) => (req, res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) req.query = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params);
    next();
  } catch (err) {
    next(err); // ZodError is handled centrally in error.middleware.js
  }
};

export default validate;
