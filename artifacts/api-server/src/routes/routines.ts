import { Router, type IRouter } from "express";
import { db, routinesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { scheduleRoutine, unscheduleRoutine, runRoutineNow } from "../lib/routine-runner";

const router: IRouter = Router();

const CreateRoutineBody = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  routineType: z.enum([
    "budget_alert",
    "uncategorized_review",
    "weekly_summary",
    "monthly_report",
    "subscription_review",
  ]),
  scheduleType: z.enum(["daily", "weekly", "monthly"]).default("daily"),
  scheduleConfig: z
    .object({
      hour: z.number().int().min(0).max(23).optional(),
      minute: z.number().int().min(0).max(59).optional(),
      dayOfWeek: z.number().int().min(0).max(6).optional(),
      dayOfMonth: z.number().int().min(1).max(28).optional(),
    })
    .default({}),
  config: z.record(z.string(), z.unknown()).default({}),
  enabled: z.boolean().default(true),
});

router.get("/routines", async (_req, res): Promise<void> => {
  const rows = await db.select().from(routinesTable).orderBy(routinesTable.createdAt);
  res.json(rows);
});

router.post("/routines", async (req, res): Promise<void> => {
  const body = CreateRoutineBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [routine] = await db
    .insert(routinesTable)
    .values(body.data)
    .returning();
  scheduleRoutine(routine);
  res.status(201).json(routine);
});

router.patch("/routines/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = CreateRoutineBody.partial().safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  const [updated] = await db
    .update(routinesTable)
    .set(body.data)
    .where(eq(routinesTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  scheduleRoutine(updated);
  res.json(updated);
});

router.post("/routines/:id/run", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const result = await runRoutineNow(id);
    res.json({ result });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.delete("/routines/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  unscheduleRoutine(id);
  await db.delete(routinesTable).where(eq(routinesTable.id, id));
  res.status(204).send();
});

export default router;
