import { createChildLogger } from "../config/logger";

const log = createChildLogger("async");

export function fireAndForget(operation: Promise<unknown>, context?: string): void {
  operation.catch((error) => {
    log.error({ err: error, context }, "Fire-and-forget operation failed");
  });
}
