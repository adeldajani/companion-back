import app from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { recoverPendingEmails } from "./services/email-queue.service";
import { recoverPendingLabExtractions } from "./services/lab-extraction/job-runner";

const port = env.PORT;

logger.info(
  { environment: env.ENVIRONMENT, port, apiBase: "/api/v1" },
  "Dawn Backend starting"
);

const server = Bun.serve({
  port,
  fetch: app.fetch,
});

logger.info(
  { port: server.port, url: `http://localhost:${server.port}` },
  "Server running"
);

// Recover pending OTP emails on startup (non-blocking)
recoverPendingEmails().catch((err) => {
  logger.error({ err }, "Failed to recover pending OTP emails on startup");
});

// Re-queue any lab extractions that were left pending or in-flight before a crash.
recoverPendingLabExtractions().catch((err) => {
  logger.error({ err }, "Failed to recover pending lab extractions on startup");
});
