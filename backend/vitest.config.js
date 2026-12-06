import "dotenv/config";
import { defineConfig } from "vitest/config";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Tests run against a separate database: TEST_DATABASE_URL, or DATABASE_URL with "_test" appended to the db name.
function testDatabaseUrl() {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  if (!process.env.DATABASE_URL) throw new Error("Set TEST_DATABASE_URL or DATABASE_URL to run the tests");
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `${url.pathname}_test`;
  return url.toString();
}

const databaseUrl = testDatabaseUrl();
process.env.DATABASE_URL = databaseUrl; // for globalSetup (runs in this process)

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: "./test/globalSetup.js",
    // RESEND_API_KEY is blanked so tests never send real email with a developer's key; the email test sets a fake one.
    env: { NODE_ENV: "test", DATABASE_URL: databaseUrl, CHAT_UPLOAD_DIR: join(tmpdir(), "vaniupchar-test-uploads"), RESEND_API_KEY: "" },
    // Files share one database; each file creates its own institutes, so they only need to run one at a time.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
