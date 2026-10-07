import swaggerUi from "swagger-ui-express";
import { buildOpenApiSpec } from "./openapi.js";

// Serves Swagger UI at /api/docs and the raw OpenAPI document at /api/docs.json.
export function mountSwagger(app) {
  const spec = buildOpenApiSpec();

  app.get("/api/docs.json", (req, res) => res.json(spec));
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: "VaniUpchar API Docs",
      swaggerOptions: { persistAuthorization: true, docExpansion: "none", tagsSorter: "alpha", operationsSorter: "alpha" },
    })
  );
}
