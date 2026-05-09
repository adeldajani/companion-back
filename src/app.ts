import { Hono } from "hono";
import type { Variables } from "./types";
import { cors } from "hono/cors";
import { compress } from "hono/compress";
import { pinoLogger } from "hono-pino";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { db } from "./config/database";
import { pingRedis } from "./config/redis";
import { AppError } from "./middleware/error";
import authRoutes from "./routes/auth.routes";
import profileRoutes from "./routes/profile.routes";
import visitsRoutes from "./routes/visits.routes";
import chatRoutes from "./routes/chat.routes";
import medicationsRoutes from "./routes/medications.routes";
import allergiesRoutes from "./routes/allergies.routes";
import homeRoutes from "./routes/home.routes";
import patientNotesRoutes from "./routes/patient-notes.routes";
import labResultsRoutes from "./routes/lab-results.routes";

const startTime = Date.now();

const app = new Hono<{ Variables: Variables }>();

// Global middleware
app.use(
  pinoLogger({
    pino: logger,
    http: {
      reqId: () => crypto.randomUUID(),
    },
  })
);
app.use(compress());
app.use("*", cors({
  origin: "*",
  credentials: true,
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
}));

// Error handler
app.onError((err, c) => {
  const log = c.var?.logger || logger;
  log.error({ err, path: c.req.path, method: c.req.method }, "Request error");

  if (err instanceof AppError) {
    return c.json(
      {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      },
      err.statusCode as 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500
    );
  }

  // Handle Zod validation errors
  if (err instanceof z.ZodError) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request data",
          details: { errors: err.flatten().fieldErrors },
        },
      },
      400
    );
  }

  return c.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: err.message || "An unexpected error occurred",
      },
    },
    500
  );
});

// Health check
app.get("/", (c) => {
  return c.json({
    success: true,
    message: "Dawn Backend API",
    version: "1.0.0",
    environment: env.ENVIRONMENT,
  });
});

app.get("/health", (c) => {
  return c.json({
    success: true,
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: Date.now() - startTime,
  });
});

app.get("/health/ready", async (c) => {
  const checks: {
    database: { status: "ok" | "error"; latencyMs?: number; error?: string };
    redis: { status: "ok" | "error"; latencyMs?: number; error?: string };
  } = {
    database: { status: "ok" },
    redis: { status: "ok" },
  };

  const dbStart = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    checks.database.latencyMs = Date.now() - dbStart;
  } catch (err) {
    checks.database.status = "error";
    checks.database.error = err instanceof Error ? err.message : "Unknown error";
  }

  const redisStart = Date.now();
  try {
    await pingRedis();
    checks.redis.latencyMs = Date.now() - redisStart;
  } catch (err) {
    checks.redis.status = "error";
    checks.redis.error = err instanceof Error ? err.message : "Unknown error";
  }

  const allHealthy = checks.database.status === "ok" && checks.redis.status === "ok";

  return c.json(
    {
      success: allHealthy,
      status: allHealthy ? "ready" : "unhealthy",
      timestamp: new Date().toISOString(),
      checks,
    },
    allHealthy ? 200 : 503
  );
});

// API routes
const api = new Hono<{ Variables: Variables }>();
api.route("/auth", authRoutes);
api.route("/profile", profileRoutes);
api.route("/visits", visitsRoutes);
api.route("/chat", chatRoutes);
api.route("/medications", medicationsRoutes);
api.route("/allergies", allergiesRoutes);
api.route("/home", homeRoutes);
api.route("/patient-notes", patientNotesRoutes);
api.route("/lab-results", labResultsRoutes);

// Mount API under /api/v1
app.route("/api/v1", api);

// 404 handler
app.notFound((c) => {
  return c.json(
    {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Endpoint not found",
      },
    },
    404
  );
});

export default app;
