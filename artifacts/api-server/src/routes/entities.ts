import { Router, type IRouter } from "express";
import { db, entitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth";
import { isAdmin, getVisibleEntityIds } from "../middleware/auth";

const router: IRouter = Router();

router.get("/entities", async (req, res) => {
  if (isAdmin(req)) {
    const entities = await db.select().from(entitiesTable).orderBy(entitiesTable.id);
    res.json(entities);
  } else {
    const ids = getVisibleEntityIds(req);
    if (!ids || ids.length === 0) {
      res.json([]);
      return;
    }
    const entities = await db.select().from(entitiesTable).orderBy(entitiesTable.id);
    res.json(entities.filter((e) => ids.includes(e.id)));
  }
});

router.post("/entities", requireAdmin, async (req, res) => {
  const { name, color, spouseVisible } = req.body as {
    name?: string;
    color?: string;
    spouseVisible?: boolean;
  };
  if (!name?.trim()) {
    res.status(400).json({ error: "name is required" });
    return;
  }
  const [entity] = await db
    .insert(entitiesTable)
    .values({ name: name.trim(), color: color ?? "#6366f1", spouseVisible: spouseVisible ?? false })
    .returning();
  res.status(201).json(entity);
});

router.patch("/entities/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params["id"]);
  const { name, color, spouseVisible } = req.body as {
    name?: string;
    color?: string;
    spouseVisible?: boolean;
  };
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates["name"] = name.trim();
  if (color !== undefined) updates["color"] = color;
  if (spouseVisible !== undefined) updates["spouseVisible"] = spouseVisible;
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  const [entity] = await db.update(entitiesTable).set(updates).where(eq(entitiesTable.id, id)).returning();
  if (!entity) {
    res.status(404).json({ error: "Entity not found" });
    return;
  }
  res.json(entity);
});

router.delete("/entities/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params["id"]);
  await db.delete(entitiesTable).where(eq(entitiesTable.id, id));
  res.json({ ok: true });
});

export default router;
