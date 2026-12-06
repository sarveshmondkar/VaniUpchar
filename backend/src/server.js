import http from "http";
import app from "./app.js";
import { env } from "./config/env.js";
import { initSocket } from "./sockets/index.js";
import { syncDefaults } from "./utils/syncDefaults.js";
import { sendDueReminders } from "./modules/appointments/appointment.service.js";

async function bootstrap() {
  try {
    await syncDefaults();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[sync] could not sync defaults (is the migration applied?):", err.message);
  }

  const server = http.createServer(app);
  initSocket(server);

  // shortcut: in-process timer; move to a job queue when reminders need email/SMS or retries.
  const runReminders = () =>
    sendDueReminders().catch((err) => console.error("[reminders] failed:", err.message)); // eslint-disable-line no-console
  runReminders();
  setInterval(runReminders, 10 * 60 * 1000).unref();

  server.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`VaniUpchar backend listening on port ${env.port} [${env.nodeEnv}]`);
    if (env.nodeEnv === "production" && !env.email.resendApiKey) {
      // eslint-disable-next-line no-console
      console.warn("[email] RESEND_API_KEY is not set: new institutes are not asked to verify their email.");
    }
  });
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server:", err);
  process.exit(1);
});