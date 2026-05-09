import { Hono } from "hono";
import type { Variables } from "../types";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import {
  listMedications,
  createMedication,
  updateMedication,
  deleteMedication,
} from "../services/medications.service";
import { uploadMedicationImage, deleteBlobIfExists } from "../services/blob.service";

const medications = new Hono<{ Variables: Variables }>();

medications.use("*", authMiddleware);

const createMedicationSchema = z.object({
  name: z.string().min(1).max(500),
  notes: z.string().max(2000).optional(),
});

const updateMedicationSchema = z.object({
  name: z.string().min(1).max(500).optional(),
  notes: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
});

// GET / — List medications
medications.get("/", async (c) => {
  const user = c.get("user");
  const result = await listMedications(user.id);
  return c.json({ success: true, data: result });
});

// POST / — Create medication
medications.post("/", async (c) => {
  const user = c.get("user");
  const contentType = c.req.header("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await c.req.formData();
    const name = formData.get("name") as string;
    const notes = (formData.get("notes") as string) || undefined;
    const imageFile = formData.get("image") as File | null;

    if (!name || name.trim().length === 0) {
      return c.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Name is required" } }, 400);
    }

    let imageUrl: string | undefined;
    let imageBlobName: string | undefined;

    if (imageFile && imageFile.size > 0) {
      const uploadResult = await uploadMedicationImage(user.id, imageFile);
      imageUrl = uploadResult.url;
      imageBlobName = uploadResult.blobName;
    }

    const result = await createMedication(user.id, { name: name.trim(), notes, imageUrl, imageBlobName });
    return c.json({ success: true, data: result });
  }

  // JSON body
  const body = await c.req.json();
  const input = createMedicationSchema.parse(body);
  const result = await createMedication(user.id, input);
  return c.json({ success: true, data: result });
});

// PUT /:id — Update medication
medications.put("/:id", async (c) => {
  const user = c.get("user");
  const medicationId = c.req.param("id");
  const body = await c.req.json();
  const input = updateMedicationSchema.parse(body);
  const result = await updateMedication(user.id, medicationId, input);
  return c.json({ success: true, data: result });
});

// DELETE /:id — Delete medication
medications.delete("/:id", async (c) => {
  const user = c.get("user");
  const medicationId = c.req.param("id");
  await deleteMedication(user.id, medicationId);
  return c.json({ success: true, message: "Medication deleted" });
});

export default medications;
