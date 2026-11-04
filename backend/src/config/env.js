import dotenv from "dotenv";
dotenv.config();

function required(name, fallback = undefined) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    // eslint-disable-next-line no-console
    console.warn(`[env] Missing environment variable: ${name}`);
  }
  return value;
}

function toBool(value, fallback) {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === "true";
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 9082,
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  // Swagger UI at /api/docs. On by default outside production.
  swaggerEnabled: toBool(process.env.SWAGGER_ENABLED, (process.env.NODE_ENV || "development") !== "production"),
  authCookies: {
    accessName: process.env.AUTH_ACCESS_COOKIE_NAME || "vaniupchar_access",
    refreshName: process.env.AUTH_REFRESH_COOKIE_NAME || "vaniupchar_refresh",
    sameSite: process.env.AUTH_COOKIE_SAME_SITE || "lax",
    secure: toBool(process.env.AUTH_COOKIE_SECURE, (process.env.NODE_ENV || "development") === "production"),
    accessMaxAge: Number(process.env.AUTH_ACCESS_COOKIE_MAX_AGE_MS) || 15 * 60 * 1000,
    refreshMaxAge: Number(process.env.AUTH_REFRESH_COOKIE_MAX_AGE_MS) || 7 * 24 * 60 * 60 * 1000,
  },

  // PostgreSQL connection string, used by both the Prisma CLI
  // (prisma.config.js) and the runtime driver adapter (src/config/prisma.js).
  databaseUrl: required("DATABASE_URL"),

  db: {
    // Set DB_SSL=true for managed Postgres that requires TLS (Neon, Supabase, RDS...).
    ssl: toBool(process.env.DB_SSL, false),
  },

  chat: {
    uploadDir: process.env.CHAT_UPLOAD_DIR || "uploads/chat",
    maxUploadMb: Number(process.env.CHAT_MAX_UPLOAD_MB) || 10,
  },

  jwt: {
    accessSecret: required("JWT_ACCESS_SECRET", "dev_access_secret"),
    refreshSecret: required("JWT_REFRESH_SECRET", "dev_refresh_secret"),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },
};

export default env;
