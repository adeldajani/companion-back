import { Hono } from "hono";
import type { Variables } from "../types";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import {
  getProfileWithLinkedDoctors,
  updateProfile,
  rerunAutoMatch,
  confirmAccountDeletion,
} from "../services/profile.service";
import { requestAccountDeletion } from "../services/auth-password.service";

const profile = new Hono<{ Variables: Variables }>();

// All routes require auth
profile.use("*", authMiddleware);

// GET / — Profile + linked doctors
profile.get("/", async (c) => {
  const user = c.get("user");
  const result = await getProfileWithLinkedDoctors(user.id);

  return c.json({
    success: true,
    data: result,
  });
});

// PUT / — Update profile
const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(200).optional(),
  phoneNumber: z.string().min(1).max(20).optional(),
});

profile.put("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const input = updateProfileSchema.parse(body);

  const result = await updateProfile(user.id, input);

  return c.json({
    success: true,
    data: result,
  });
});

// POST /re-match — Re-run auto-match
profile.post("/re-match", async (c) => {
  const user = c.get("user");
  const result = await rerunAutoMatch(user.id);

  return c.json({
    success: true,
    message: result.newLinks > 0
      ? `Found ${result.newLinks} new doctor link(s)`
      : "No new doctor links found",
    data: result,
  });
});

// POST /request-delete — Send deletion OTP
profile.post("/request-delete", async (c) => {
  const user = c.get("user");
  await requestAccountDeletion(user.id);

  return c.json({
    success: true,
    message: "A verification code has been sent to your email",
  });
});

// POST /confirm-delete — Verify OTP + soft-delete
const confirmDeleteSchema = z.object({
  code: z.string().length(6),
});

profile.post("/confirm-delete", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const { code } = confirmDeleteSchema.parse(body);

  await confirmAccountDeletion(user.id, user.email, code);

  return c.json({
    success: true,
    message: "Account deleted successfully",
  });
});

export default profile;
