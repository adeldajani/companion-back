import { z } from "zod";

const envSchema = z.object({
  // App
  APP_NAME: z.string().default("Dawn"),
  ENVIRONMENT: z.enum(["development", "staging", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).optional(),
  BACKEND_CORS_ORIGINS: z.string().transform((val) => {
    try {
      return JSON.parse(val) as string[];
    } catch {
      return [val];
    }
  }),
  PORT: z.coerce.number().default(3001),

  // Database (PostgreSQL) — shared with doctor backend
  POSTGRES_HOST: z.string(),
  POSTGRES_PORT: z.coerce.number().default(5432),
  POSTGRES_DB: z.string(),
  POSTGRES_USER: z.string(),
  POSTGRES_PASSWORD: z.string(),
  POSTGRES_SSL_MODE: z.string().default("require"),
  DB_POOL_SIZE: z.coerce.number().min(1).max(100).default(20),
  DB_IDLE_TIMEOUT: z.coerce.number().min(10).max(600).default(300),

  // Redis
  REDIS_HOST: z.string(),
  REDIS_PORT: z.coerce.number().default(10000),
  REDIS_PASSWORD: z.string(),
  REDIS_SSL: z.string().transform((val) => val === "True" || val === "true"),
  REDIS_DB: z.coerce.number().default(0),

  // Auth (patient-specific, separate from doctor tokens)
  PATIENT_SECRET_KEY: z.string(),
  ACCESS_TOKEN_EXPIRE_MINUTES: z.coerce.number().default(5256000),
  REFRESH_TOKEN_EXPIRE_DAYS: z.coerce.number().default(3650),

  // Azure Communication/Email
  AZURE_COMMUNICATION_EMAIL_CONNECTION_STRING: z.string(),
  SENDER_ADDRESS: z.string(),

  // Azure OpenAI (for patient chat)
  AOAI_EP: z.string(),
  AOAI_KEY: z.string(),
  CHAT_DEP: z.string(),
  VISION_DEP: z.string().optional(),
  EMBEDDING_DEP: z.string().optional(),
  API_VER_OAI: z.string(),

  // Lab results — local file storage root (folder per patient_user_id under this).
  LAB_FILES_DIR: z.string().default("./lab_files"),

  // Soniox (speech-to-text transcription)
  SONIOX_API_KEY: z.string(),

  // Azure Blob Storage (for medication images & audio recordings)
  AZURE_STORAGE_CONNECTION_STRING: z.string().optional(),
  AZURE_CONTAINER_NAME: z.string().default("patient-app-storage"),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("❌ Invalid environment variables:");
    console.error(result.error.flatten().fieldErrors);
    throw new Error("Invalid environment variables");
  }

  return result.data;
}

const _env = validateEnv();

export const env = {
  ..._env,
  VISION_DEP: _env.VISION_DEP ?? _env.CHAT_DEP,
};
