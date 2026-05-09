import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { env } from "./env";
import * as schema from "../db/schema";
import { createChildLogger } from "./logger";

const log = createChildLogger("database");

const connectionString = `postgresql://${env.POSTGRES_USER}:${encodeURIComponent(env.POSTGRES_PASSWORD)}@${env.POSTGRES_HOST}:${env.POSTGRES_PORT}/${env.POSTGRES_DB}?sslmode=${env.POSTGRES_SSL_MODE}`;

const client = postgres(connectionString, {
  max: env.DB_POOL_SIZE,
  idle_timeout: env.DB_IDLE_TIMEOUT,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });

export type Database = typeof db;

// Keepalive: ping database every 30 seconds to keep pool warm
const KEEPALIVE_INTERVAL = 30000;

setInterval(async () => {
  try {
    await db.execute(sql`SELECT 1`);
  } catch (error) {
    log.error({ error }, "Database keepalive ping failed");
  }
}, KEEPALIVE_INTERVAL).unref();
