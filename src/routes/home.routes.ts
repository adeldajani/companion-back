import { Hono } from "hono";
import type { Variables } from "../types";
import { authMiddleware } from "../middleware/auth";
import { getDashboard, getLastVisitActionItems } from "../services/home.service";

const home = new Hono<{ Variables: Variables }>();

home.use("*", authMiddleware);

// GET /dashboard — Get home dashboard data
home.get("/dashboard", async (c) => {
  const user = c.get("user");
  const result = await getDashboard(user.id);
  return c.json({ success: true, data: result });
});

// GET /last-visit-action-items — Get action items from the most recent visit
home.get("/last-visit-action-items", async (c) => {
  const user = c.get("user");
  const result = await getLastVisitActionItems(user.id);
  return c.json({ success: true, data: result });
});

export default home;
