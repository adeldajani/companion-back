/**
 * Local-disk file storage for patient lab uploads.
 *
 * Layout: <LAB_FILES_DIR>/<patient_user_id>/<file_id>.<ext>
 *
 * Mirrors the public surface of blob.service so a future Azure swap is
 * mechanical. Stays read/write-only — extraction logic lives in
 * lab-extraction services and never touches disk directly.
 */

import { mkdir, writeFile, readFile, unlink, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname } from "node:path";
import { createHash } from "node:crypto";
import { env } from "../config/env";
import { AppError } from "../middleware/error";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("local-file");

const ALLOWED_LAB_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
];

const MAX_LAB_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

export interface SaveResult {
  storagePath: string;
  fileHash: string;
  fileSize: number;
  mimeType: string;
}

function patientDir(patientUserId: string): string {
  return join(env.LAB_FILES_DIR, patientUserId);
}

function ensureMimeAllowed(mimeType: string) {
  if (!ALLOWED_LAB_MIME_TYPES.includes(mimeType.toLowerCase())) {
    throw new AppError(
      400,
      "INVALID_FILE_TYPE",
      "Only PDFs and images (JPEG, PNG, HEIC, WebP) are allowed",
    );
  }
}

function ensureSize(size: number) {
  if (size > MAX_LAB_FILE_SIZE) {
    throw new AppError(
      400,
      "FILE_TOO_LARGE",
      `Lab file must be smaller than ${MAX_LAB_FILE_SIZE / 1024 / 1024} MB`,
    );
  }
  if (size === 0) {
    throw new AppError(400, "EMPTY_FILE", "Uploaded file is empty");
  }
}

function pickExtension(originalName: string, mimeType: string): string {
  const fromName = extname(originalName).toLowerCase();
  if (fromName) return fromName;
  switch (mimeType.toLowerCase()) {
    case "application/pdf": return ".pdf";
    case "image/jpeg":
    case "image/jpg": return ".jpg";
    case "image/png": return ".png";
    case "image/heic":
    case "image/heif": return ".heic";
    case "image/webp": return ".webp";
    default: return "";
  }
}

export async function saveLabFile(
  patientUserId: string,
  fileId: string,
  file: File,
): Promise<SaveResult> {
  ensureMimeAllowed(file.type);
  ensureSize(file.size);

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileHash = createHash("sha256").update(buffer).digest("hex");

  const ext = pickExtension(file.name, file.type);
  const dir = patientDir(patientUserId);
  await mkdir(dir, { recursive: true });

  const storagePath = join(dir, `${fileId}${ext}`);
  await writeFile(storagePath, buffer);

  log.info(
    { patientUserId, fileId, size: file.size, mime: file.type },
    "Saved lab file to disk",
  );

  return {
    storagePath,
    fileHash,
    fileSize: file.size,
    mimeType: file.type,
  };
}

export async function readLabFile(storagePath: string): Promise<Buffer> {
  if (!existsSync(storagePath)) {
    throw new AppError(404, "FILE_NOT_FOUND", "Lab file is missing on disk");
  }
  return await readFile(storagePath);
}

export async function deleteLabFile(storagePath: string): Promise<void> {
  try {
    if (existsSync(storagePath)) {
      await unlink(storagePath);
    }
  } catch (err) {
    log.error({ err, storagePath }, "Failed to delete lab file");
  }
}

export async function statLabFile(storagePath: string) {
  return await stat(storagePath);
}

export { ALLOWED_LAB_MIME_TYPES, MAX_LAB_FILE_SIZE };
