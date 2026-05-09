import type { PinoLogger } from "hono-pino";

export interface AuthUser {
  id: string;
  email: string;
}

export type Variables = {
  user: AuthUser;
  logger: PinoLogger;
};

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export type OtpPurpose = "login" | "signup" | "reset_password" | "delete_account";
