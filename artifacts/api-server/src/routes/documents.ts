import { Router, type IRouter } from "express";
import { db, documentsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

router.get("/documents", async (_req, res): Promise<void> => {
  const rows = await db.select().from(documentsTable).orderBy(documentsTable.category, desc(documentsTable.taxYear));
  res.json(rows);
});

router.post("/documents", requireAdmin, async (req, res): Promise<void> => {
  const { title, category, taxYear, location, entityId, notes, lastVerifiedDate } = req.body as Record<string, unknown>;
  const [row] = await db.insert(documentsTable).values({
    title: String(title),
    category: String(category),
    taxYear: taxYear ? Number(taxYear) : null,
    location: String(location ?? ""),
    entityId: entityId ? Number(entityId) : null,
    notes: notes ? String(notes) : null,
    lastVerifiedDate: lastVerifiedDate ? String(lastVerifiedDate) : null,
  }).returning();
  res.status(201).json(row);
});

router.patch("/documents/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  const fields = ["title", "category", "taxYear", "location", "entityId", "notes", "lastVerifiedDate"];
  for (const f of fields) if (body[f] !== undefined) updates[f] = body[f];
  const [row] = await db.update(documentsTable).set(updates).where(eq(documentsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/documents/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(documentsTable).where(eq(documentsTable.id, id));
  res.json({ ok: true });
});

export default router;
