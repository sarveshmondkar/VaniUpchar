import http from "http";
import app from "./app.js";
import { env } from "./config/env.js";
import { initSocket } from "./sockets/index.js";
import { syncDefaults } from "./utils/syncDefaults.js";

async function bootstrap() {
  try {
    await syncDefaults();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[sync] could not sync defaults (is the migration applied?):", err.message);
  }

  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`VaniUpchar backend listening on port ${env.port} [${env.nodeEnv}]`);
  });
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server:", err);
  process.exit(1);
});