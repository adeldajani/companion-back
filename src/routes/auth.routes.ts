import { Hono } from "hono";
import type { Variables } from "../types";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { authRateLimit } from "../middleware/rate-limit";
import {
  signupUser,
  loginUser,
  verifyOtpAndGenerateTokens,
  refreshAuthTokens,
  logoutUser,
  resendOtp,
} from "../services/auth.service";
import {
  requestPasswordReset,
  resetPassword,
  getCurrentUser,
} from "../services/auth-password.service";

const auth = new Hono<{ Variables: Variables }>();

// Schemas
const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1).max(200),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const verifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  purpose: z.enum(["login", "signup", "reset_password", "delete_account"]),
});

const resetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  newPassword: z.string().min(8),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

// POST /signup
auth.post("/signup", authRateLimit, async (c) => {
  const body = await c.req.json();
  const input = signupSchema.parse(body);

  const result = await signupUser(input);

  return c.json({
    success: true,
    message: "Account created. Please verify your email with the OTP sent.",
    data: { email: result.email },
  });
});

// POST /login
auth.post("/login", authRateLimit, async (c) => {
  const body = await c.req.json();
  const input = loginSchema.parse(body);

  const result = await loginUser(input);

  return c.json({
    success: true,
    message: "OTP sent to your email",
    data: { email: result.email },
  });
});

// POST /verify-otp
auth.post("/verify-otp", authRateLimit, async (c) => {
  const body = await c.req.json();
  const input = verifyOtpSchema.parse(body);

  const result = await verifyOtpAndGenerateTokens(input);

  return c.json({
    success: true,
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    },
  });
});

// POST /refresh
auth.post("/refresh", authRateLimit, async (c) => {
  const body = await c.req.json();
  const { refreshToken: token } = refreshTokenSchema.parse(body);

  const result = await refreshAuthTokens(token);

  return c.json({
    success: true,
    data: {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    },
  });
});

// POST /logout
auth.post("/logout", authMiddleware, async (c) => {
  const user = c.get("user");

  await logoutUser(user.id);

  return c.json({
    success: true,
    message: "Logged out successfully",
  });
});

// POST /resend-otp
auth.post("/resend-otp", authRateLimit, async (c) => {
  const body = await c.req.json();
  const input = z
    .object({
      email: z.string().email(),
      purpose: z.enum(["login", "signup", "reset_password", "delete_account"]),
    })
    .parse(body);

  await resendOtp(input);

  return c.json({
    success: true,
    message: "A new OTP has been sent to your email",
  });
});

// POST /forgot-password
auth.post("/forgot-password", authRateLimit, async (c) => {
  const body = await c.req.json();
  const { email } = z.object({ email: z.string().email() }).parse(body);

  await requestPasswordReset(email);

  return c.json({
    success: true,
    message: "If an account exists with this email, you will receive a password reset code",
  });
});

// POST /reset-password
auth.post("/reset-password", authRateLimit, async (c) => {
  const body = await c.req.json();
  const input = resetPasswordSchema.parse(body);

  await resetPassword(input);

  return c.json({
    success: true,
    message: "Password reset successfully. Please login with your new password.",
  });
});

// GET /me
auth.get("/me", authMiddleware, async (c) => {
  const user = c.get("user");

  const result = await getCurrentUser(user.id);

  return c.json({
    success: true,
    data: result,
  });
});

export default auth;
