import { Hono } from "hono";
import type { Variables } from "../types";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import {
  listAllergies,
  createAllergy,
  updateAllergy,
  deleteAllergy,
} from "../services/allergies.service";

const allergies = new Hono<{ Variables: Variables }>();

allergies.use("*", authMiddleware);

const createAllergySchema = z.object({
  name: z.string().min(1).max(500),
  severity: z.enum(["mild", "moderate", "severe"]).optional(),
  reaction: z.string().max(2000).optional(),
});

const updateAllergySchema = z.object({
  name: z.string().min(1).max(500).optional(),
  severity: z.enum(["mild", "moderate", "severe"]).optional(),
  reaction: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
});

// GET / — List allergies
allergies.get("/", async (c) => {
  const user = c.get("user");
  const result = await listAllergies(user.id);
  return c.json({ success: true, data: result });
});

// POST / — Create allergy
allergies.post("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const input = createAllergySchema.parse(body);
  const result = await createAllergy(user.id, input);
  return c.json({ success: true, data: result });
});

// PUT /:id — Update allergy
allergies.put("/:id", async (c) => {
  const user = c.get("user");
  const allergyId = c.req.param("id");
  const body = await c.req.json();
  const input = updateAllergySchema.parse(body);
  const result = await updateAllergy(user.id, allergyId, input);
  return c.json({ success: true, data: result });
});

// DELETE /:id — Delete allergy
allergies.delete("/:id", async (c) => {
  const user = c.get("user");
  const allergyId = c.req.param("id");
  await deleteAllergy(user.id, allergyId);
  return c.json({ success: true, message: "Allergy deleted" });
});

export default allergies;
