import type { Context, Next } from "hono";
import { redis } from "../config/redis";
import { AppError } from "./error";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("rate-limit");

interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}

export function rateLimit(options: RateLimitOptions) {
  const { windowMs, max, keyPrefix = "rl" } = options;

  return async (c: Context, next: Next) => {
    const ip = c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown";
    const key = `patient:${keyPrefix}:${ip}`;

    try {
      const current = await redis.incr(key);

      if (current === 1) {
        await redis.pexpire(key, windowMs);
      }

      if (current > max) {
        const ttl = await redis.pttl(key);
        throw new AppError(429, "RATE_LIMITED", `Too many requests. Try again in ${Math.ceil(ttl / 1000)} seconds.`);
      }

      c.header("X-RateLimit-Limit", String(max));
      c.header("X-RateLimit-Remaining", String(Math.max(0, max - current)));

      await next();
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      // If Redis is down, allow the request
      log.error({ err: error }, "Rate limit check failed");
      await next();
    }
  };
}

export const authRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyPrefix: "rl:auth",
});

export const chatRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyPrefix: "rl:chat",
});
