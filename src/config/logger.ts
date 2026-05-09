import pino from "pino";
import { env } from "./env";

const isDev = env.ENVIRONMENT !== "production";

export const logger = pino({
  level: env.LOG_LEVEL || (isDev ? "debug" : "info"),
  transport: isDev
    ? { target: "pino-pretty", options: { colorize: true } }
    : undefined,
  base: { service: "fjr-patients-backend" },
});

export function createChildLogger(name: string) {
  return logger.child({ component: name });
}
