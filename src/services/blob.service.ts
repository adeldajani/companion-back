import { env } from "../config/env";
import { AppError } from "../middleware/error";
import { getMedicationCount } from "./medications.service";
import { createChildLogger } from "../config/logger";

const log = createChildLogger("blob");

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_IMAGES_PER_PATIENT = 20;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif"];

interface UploadResult {
  url: string;
  blobName: string;
}

/**
 * Upload a medication image to Azure Blob Storage.
 * Falls back to a simple file-based approach if Azure is not configured.
 */
export async function uploadMedicationImage(
  userId: string,
  file: File
): Promise<UploadResult> {
  // Validate file size
  if (file.size > MAX_IMAGE_SIZE) {
    throw new AppError(400, "FILE_TOO_LARGE", "Image must be less than 10MB");
  }

  // Validate MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new AppError(400, "INVALID_FILE_TYPE", "Only JPEG, PNG, and HEIC images are allowed");
  }

  // Check image count limit
  const currentCount = await getMedicationCount(userId);
  if (currentCount >= MAX_IMAGES_PER_PATIENT) {
    throw new AppError(400, "IMAGE_LIMIT_REACHED", `Maximum of ${MAX_IMAGES_PER_PATIENT} medication images allowed`);
  }

  const blobName = `medications/${userId}/${Date.now()}-${file.name}`;

  if (!env.AZURE_STORAGE_CONNECTION_STRING) {
    log.warn("Azure Blob Storage not configured, skipping image upload");
    throw new AppError(500, "STORAGE_NOT_CONFIGURED", "Image storage is not configured");
  }

  try {
    // Dynamic import to avoid errors when Azure SDK is not installed
    const { BlobServiceClient } = await import("@azure/storage-blob");
    const blobServiceClient = BlobServiceClient.fromConnectionString(env.AZURE_STORAGE_CONNECTION_STRING);
    const containerClient = blobServiceClient.getContainerClient(env.AZURE_CONTAINER_NAME);
    await containerClient.createIfNotExists({ access: "blob" });

    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    const buffer = Buffer.from(await file.arrayBuffer());

    await blockBlobClient.uploadData(buffer, {
      blobHTTPHeaders: { blobContentType: file.type },
    });

    return {
      url: blockBlobClient.url,
      blobName,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    log.error({ err: error }, "Failed to upload image to Azure Blob Storage");
    throw new AppError(500, "UPLOAD_FAILED", "Failed to upload image");
  }
}

/**
 * Upload a patient audio recording to Azure Blob Storage.
 */
export async function uploadPatientAudio(
  userId: string,
  file: File
): Promise<UploadResult> {
  const MAX_AUDIO_SIZE = 50 * 1024 * 1024; // 50MB
  if (file.size > MAX_AUDIO_SIZE) {
    throw new AppError(400, "FILE_TOO_LARGE", "Audio file must be less than 50MB");
  }

  const blobName = `patients-notes/${userId}/${Date.now()}-${file.name}`;

  if (!env.AZURE_STORAGE_CONNECTION_STRING) {
    log.warn("Azure Blob Storage not configured, skipping audio upload");
    throw new AppError(500, "STORAGE_NOT_CONFIGURED", "Audio storage is not configured");
  }

  try {
    const { BlobServiceClient } = await import("@azure/storage-blob");
    const blobServiceClient = BlobServiceClient.fromConnectionString(env.AZURE_STORAGE_CONNECTION_STRING);
    const containerClient = blobServiceClient.getContainerClient(env.AZURE_CONTAINER_NAME);
    await containerClient.createIfNotExists({ access: "blob" });

    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    const buffer = Buffer.from(await file.arrayBuffer());

    await blockBlobClient.uploadData(buffer, {
      blobHTTPHeaders: { blobContentType: file.type || "audio/wav" },
    });

    return {
      url: blockBlobClient.url,
      blobName,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    log.error({ err: error }, "Failed to upload audio to Azure Blob Storage");
    throw new AppError(500, "UPLOAD_FAILED", "Failed to upload audio");
  }
}

/**
 * Upload a chat image attachment to Azure Blob Storage.
 */
export async function uploadChatImage(
  userId: string,
  file: File
): Promise<UploadResult> {
  if (file.size > MAX_IMAGE_SIZE) {
    throw new AppError(400, "FILE_TOO_LARGE", "Image must be less than 10MB");
  }

  const blobName = `chat-images/${userId}/${Date.now()}-${file.name}`;

  if (!env.AZURE_STORAGE_CONNECTION_STRING) {
    log.warn("Azure Blob Storage not configured, skipping chat image upload");
    throw new AppError(500, "STORAGE_NOT_CONFIGURED", "Image storage is not configured");
  }

  try {
    const { BlobServiceClient } = await import("@azure/storage-blob");
    const blobServiceClient = BlobServiceClient.fromConnectionString(env.AZURE_STORAGE_CONNECTION_STRING);
    const containerClient = blobServiceClient.getContainerClient(env.AZURE_CONTAINER_NAME);
    await containerClient.createIfNotExists({ access: "blob" });

    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    const buffer = Buffer.from(await file.arrayBuffer());

    await blockBlobClient.uploadData(buffer, {
      blobHTTPHeaders: { blobContentType: file.type },
    });

    return {
      url: blockBlobClient.url,
      blobName,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    log.error({ err: error }, "Failed to upload chat image to Azure Blob Storage");
    throw new AppError(500, "UPLOAD_FAILED", "Failed to upload image");
  }
}

/**
 * Delete a blob from Azure Blob Storage
 */
export async function deleteBlobIfExists(blobName: string): Promise<void> {
  if (!env.AZURE_STORAGE_CONNECTION_STRING || !blobName) return;

  try {
    const { BlobServiceClient } = await import("@azure/storage-blob");
    const blobServiceClient = BlobServiceClient.fromConnectionString(env.AZURE_STORAGE_CONNECTION_STRING);
    const containerClient = blobServiceClient.getContainerClient(env.AZURE_CONTAINER_NAME);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.deleteIfExists();
  } catch (error) {
    log.error({ err: error, blobName }, "Failed to delete blob");
  }
}
