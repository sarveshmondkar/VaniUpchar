import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "./env.js";

// Prisma ORM 7 needs a driver adapter for every relational database.
// @prisma/adapter-pg wraps the `pg` package, so `pg` must be installed
// alongside it (see package.json).
const adapter = new PrismaPg({
  connectionString: env.databaseUrl,
  ...(env.db.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
});

// Single shared Prisma instance across the app (avoids exhausting DB
// connections in dev with hot-reload).
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__prisma__ ||
  new PrismaClient({
    adapter,
    log: env.nodeEnv === "development" ? ["warn", "error"] : ["error"],
  });

if (env.nodeEnv === "development") {
  globalForPrisma.__prisma__ = prisma;
}

export default prisma;
