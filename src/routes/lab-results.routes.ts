import { Hono } from "hono";
import { z } from "zod";
import { stream } from "hono/streaming";
import { createReadStream } from "node:fs";
import type { Variables } from "../types";
import { authMiddleware } from "../middleware/auth";
import {
  uploadPatientLabFile,
  listPatientLabFiles,
  getPatientLabFile,
  getPatientLabFileForStream,
  correctLabValue,
  deletePatientLabFile,
} from "../services/lab-results.service";
import { ALLOWED_LAB_MIME_TYPES, MAX_LAB_FILE_SIZE } from "../services/local-file.service";
import { parsePagination } from "../utils/pagination";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("lab-results-routes");

const labResultsRouter = new Hono<{ Variables: Variables }>();

labResultsRouter.use("*", authMiddleware);

labResultsRouter.post("/upload", async (c) => {
  const user = c.get("user");

  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;

  if (!file || file.size === 0) {
    return c.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: "Lab file is required" } },
      400,
    );
  }

  if (!ALLOWED_LAB_MIME_TYPES.includes(file.type.toLowerCase())) {
    return c.json(
      {
        success: false,
        error: {
          code: "INVALID_FILE_TYPE",
          message: "Only PDFs and images (JPEG, PNG, HEIC, WebP) are allowed",
        },
      },
      400,
    );
  }

  if (file.size > MAX_LAB_FILE_SIZE) {
    return c.json(
      {
        success: false,
        error: {
          code: "FILE_TOO_LARGE",
          message: `Lab file must be smaller than ${MAX_LAB_FILE_SIZE / 1024 / 1024} MB`,
        },
      },
      400,
    );
  }

  const result = await uploadPatientLabFile(user.id, file);

  log.info(
    { userId: user.id, fileId: result.file.id, dedup: result.deduplicated },
    "Lab file uploaded",
  );

  return c.json({
    success: true,
    data: {
      ...result.file,
      deduplicated: result.deduplicated,
    },
  });
});

labResultsRouter.get("/", async (c) => {
  const user = c.get("user");
  const pagination = parsePagination(c.req.query());
  const result = await listPatientLabFiles(user.id, pagination);

  return c.json({
    success: true,
    data: result.files,
    pagination: result.meta,
  });
});

labResultsRouter.get("/:id", async (c) => {
  const user = c.get("user");
  const detail = await getPatientLabFile(user.id, c.req.param("id"));
  return c.json({ success: true, data: detail });
});

labResultsRouter.get("/:id/file", async (c) => {
  const user = c.get("user");
  const file = await getPatientLabFileForStream(user.id, c.req.param("id"));

  c.header("Content-Type", file.mimeType);
  c.header(
    "Content-Disposition",
    `inline; filename="${encodeURIComponent(file.originalFilename)}"`,
  );

  return stream(c, async (s) => {
    const readable = createReadStream(file.storagePath);
    for await (const chunk of readable as AsyncIterable<Buffer>) {
      await s.write(chunk);
    }
  });
});

const correctSchema = z.object({
  value: z.string().regex(/^-?\d+(\.\d+)?$/, "Value must be a number"),
});

labResultsRouter.put("/:id/values/:valueId", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const parsed = correctSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid value" } },
      400,
    );
  }

  const updated = await correctLabValue(
    user.id,
    c.req.param("id"),
    c.req.param("valueId"),
    parsed.data.value,
  );

  return c.json({ success: true, data: updated });
});

labResultsRouter.delete("/:id", async (c) => {
  const user = c.get("user");
  await deletePatientLabFile(user.id, c.req.param("id"));
  return c.json({ success: true, message: "Lab file deleted" });
});

export default labResultsRouter;
