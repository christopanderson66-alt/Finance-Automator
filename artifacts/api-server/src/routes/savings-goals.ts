import { Router, type IRouter } from "express";
import { db, savingsGoalsTable, entitiesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

function mapGoal(g: typeof savingsGoalsTable.$inferSelect & { entityName?: string | null }) {
  return {
    ...g,
    targetAmount: parseFloat(g.targetAmount),
    currentAmount: parseFloat(g.currentAmount),
    progressPct: Math.min(100, (parseFloat(g.currentAmount) / parseFloat(g.targetAmount)) * 100),
  };
}

router.get("/savings-goals", async (req, res): Promise<void> => {
  const rows = await db
    .select({
      id: savingsGoalsTable.id,
      name: savingsGoalsTable.name,
      targetAmount: savingsGoalsTable.targetAmount,
      currentAmount: savingsGoalsTable.currentAmount,
      targetDate: savingsGoalsTable.targetDate,
      color: savingsGoalsTable.color,
      status: savingsGoalsTable.status,
      entityId: savingsGoalsTable.entityId,
      entityName: entitiesTable.name,
      notes: savingsGoalsTable.notes,
      createdAt: savingsGoalsTable.createdAt,
    })
    .from(savingsGoalsTable)
    .leftJoin(entitiesTable, eq(savingsGoalsTable.entityId, entitiesTable.id))
    .orderBy(desc(savingsGoalsTable.createdAt));

  res.json(rows.map(mapGoal));
});

router.post("/savings-goals", async (req, res): Promise<void> => {
  const { name, targetAmount, currentAmount, targetDate, color, entityId, notes } = req.body as {
    name: string;
    targetAmount: number;
    currentAmount?: number;
    targetDate?: string | null;
    color?: string;
    entityId?: number | null;
    notes?: string | null;
  };

  if (!name?.trim() || !targetAmount) {
    res.status(400).json({ error: "name and targetAmount required" });
    return;
  }

  const [goal] = await db
    .insert(savingsGoalsTable)
    .values({
      name: name.trim(),
      targetAmount: String(targetAmount),
      currentAmount: String(currentAmount ?? 0),
      targetDate: targetDate ?? null,
      color: color ?? "#6366f1",
      entityId: entityId ?? null,
      notes: notes ?? null,
    })
    .returning();
  res.status(201).json(mapGoal({ ...goal!, entityName: null }));
});

router.patch("/savings-goals/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { name, targetAmount, currentAmount, targetDate, color, status, entityId, notes } = req.body as Record<string, unknown>;

  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = (name as string).trim();
  if (targetAmount !== undefined) updates.targetAmount = String(targetAmount);
  if (currentAmount !== undefined) updates.currentAmount = String(currentAmount);
  if (targetDate !== undefined) updates.targetDate = targetDate;
  if (color !== undefined) updates.color = color;
  if (status !== undefined) updates.status = status;
  if (entityId !== undefined) updates.entityId = entityId;
  if (notes !== undefined) updates.notes = notes;

  const [goal] = await db.update(savingsGoalsTable).set(updates).where(eq(savingsGoalsTable.id, id)).returning();
  if (!goal) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapGoal({ ...goal, entityName: null }));
});

router.delete("/savings-goals/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(savingsGoalsTable).where(eq(savingsGoalsTable.id, id));
  res.json({ ok: true });
});

export default router;
