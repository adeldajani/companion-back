import { Hono } from "hono";
import type { Variables } from "../types";
import { authMiddleware } from "../middleware/auth";
import { listVisits, getVisitDetail } from "../services/visits.service";
import { parsePagination } from "../utils/pagination";

const visits = new Hono<{ Variables: Variables }>();

// All routes require auth
visits.use("*", authMiddleware);

// GET / — Paginated visit list
visits.get("/", async (c) => {
  const user = c.get("user");
  const pagination = parsePagination({
    page: c.req.query("page"),
    limit: c.req.query("limit"),
  });

  const result = await listVisits(user.id, pagination);

  return c.json({
    success: true,
    data: result.data,
    pagination: result.pagination,
  });
});

// GET /:id — Single visit detail
visits.get("/:id", async (c) => {
  const user = c.get("user");
  const visitId = c.req.param("id");

  const result = await getVisitDetail(user.id, visitId);

  return c.json({
    success: true,
    data: result,
  });
});

export default visits;
