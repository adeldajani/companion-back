import type { Context, Next } from "hono";
import * as jose from "jose";
import { env } from "../config/env";
import { AppError } from "./error";

const secret = new TextEncoder().encode(env.PATIENT_SECRET_KEY);

export interface JWTPayload {
  sub: string;
  email: string;
  type: "access" | "refresh";
  iat: number;
  exp: number;
}

export async function generateAccessToken(userId: string, email: string): Promise<string> {
  const expiresIn = env.ACCESS_TOKEN_EXPIRE_MINUTES * 60;

  return await new jose.SignJWT({ email, type: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(secret);
}

export async function generateRefreshToken(userId: string, email: string): Promise<string> {
  const expiresIn = env.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60;

  return await new jose.SignJWT({ email, type: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<JWTPayload> {
  try {
    const { payload } = await jose.jwtVerify(token, secret);
    return payload as unknown as JWTPayload;
  } catch (error) {
    if (error instanceof jose.errors.JWTExpired) {
      throw new AppError(401, "TOKEN_EXPIRED", "Token has expired");
    }
    throw new AppError(401, "TOKEN_INVALID", "Invalid token");
  }
}

export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(401, "UNAUTHORIZED", "No token provided");
  }

  const token = authHeader.substring(7);

  try {
    const payload = await verifyToken(token);

    if (payload.type !== "access") {
      throw new AppError(401, "TOKEN_INVALID", "Invalid token type");
    }

    c.set("user", {
      id: payload.sub,
      email: payload.email,
    });

    await next();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, "TOKEN_INVALID", "Invalid token");
  }
};

export const optionalAuthMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header("Authorization");

  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);

    try {
      const payload = await verifyToken(token);

      if (payload.type === "access") {
        c.set("user", {
          id: payload.sub,
          email: payload.email,
        });
      }
    } catch {
      // Ignore invalid tokens for optional auth
    }
  }

  await next();
};
