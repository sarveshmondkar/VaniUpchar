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

const isProduction = process.env.NODE_ENV === "production";

// In production, refuse to boot with missing or weak signing secrets.
function secret(name, devFallback) {
  const value = process.env[name];
  if (!isProduction) return value || devFallback;
  if (!value || value.length < 32 || value.startsWith("dev_")) {
    throw new Error(`[env] ${name} must be set to a random value of at least 32 characters in production`);
  }
  return value;
}

if (isProduction && !process.env.DATABASE_URL) throw new Error("[env] DATABASE_URL is required in production");
if (isProduction && process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) {
  throw new Error("[env] JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ");
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  // Number of reverse proxies in front of the app (for correct req.ip). 0 = none.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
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

  // Email through Resend (https://resend.com). With RESEND_API_KEY set, institute sign-ups must verify their email.
  // EMAIL_FROM must use a domain verified in Resend; onboarding@resend.dev only delivers to your own Resend account address.
  email: {
    resendApiKey: process.env.RESEND_API_KEY || "",
    from: process.env.EMAIL_FROM || "VaniUpchar <onboarding@resend.dev>",
    // Where links in emails point: the web app's address.
    appUrl: (process.env.APP_URL || process.env.CORS_ORIGIN || "http://localhost:5173").replace(/\/$/, ""),
  },

  // Set S3_BUCKET to keep uploads in an S3-compatible bucket (AWS S3, Cloudflare R2, MinIO) instead of CHAT_UPLOAD_DIR.
  storage: {
    s3: {
      bucket: process.env.S3_BUCKET || "",
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined, // R2: https://<account>.r2.cloudflarestorage.com
      forcePathStyle: toBool(process.env.S3_FORCE_PATH_STYLE, false), // true for MinIO
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    },
  },

  jwt: {
    accessSecret: secret("JWT_ACCESS_SECRET", "dev_access_secret"),
    refreshSecret: secret("JWT_REFRESH_SECRET", "dev_refresh_secret"),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },
};

export default env;
