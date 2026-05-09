import Redis from "ioredis";
import { env } from "./env";
import { createChildLogger } from "./logger";

const log = createChildLogger("redis");

// Use cluster mode for cloud providers (SSL=true), standalone for local Docker.
export const redis = env.REDIS_SSL
  ? new Redis.Cluster(
      [{ host: env.REDIS_HOST, port: env.REDIS_PORT }],
      {
        redisOptions: {
          password: env.REDIS_PASSWORD,
          tls: { rejectUnauthorized: false },
        },
        scaleReads: "slave",
        clusterRetryStrategy: (times: number) => {
          const baseDelay = Math.min(times * 50, 2000);
          const jitter = Math.random() * 100;
          return Math.floor(baseDelay + jitter);
        },
      }
    )
  : new Redis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      retryStrategy: (times: number) => Math.min(times * 50, 2000),
      enableOfflineQueue: false,
    });

redis.on("error", (err) => {
  log.error({ error: err }, "Redis connection error");
});

redis.on("connect", () => {
  log.info("Redis connected");
});

export async function pingRedis(): Promise<string> {
  if (redis instanceof Redis.Cluster) {
    const nodes = redis.nodes("master");
    if (nodes.length === 0) throw new Error("No master nodes available");
    return nodes[0].ping();
  }
  return (redis as InstanceType<typeof Redis>).ping();
}

// Keepalive: ping Redis every 30 seconds
const KEEPALIVE_INTERVAL = 30000;

setInterval(async () => {
  try {
    await pingRedis();
  } catch (error) {
    log.error({ error }, "Redis keepalive ping failed");
  }
}, KEEPALIVE_INTERVAL).unref();
