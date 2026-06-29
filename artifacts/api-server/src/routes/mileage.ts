import { Router, type IRouter } from "express";
import { db, mileageLogsTable, entitiesTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

function mapLog(r: typeof mileageLogsTable.$inferSelect & { entityName?: string | null }) {
  return {
    ...r,
    miles: parseFloat(r.miles),
    deductionRatePerMile: parseFloat(r.deductionRatePerMile),
    deductionAmount: parseFloat(r.miles) * parseFloat(r.deductionRatePerMile),
  };
}

router.get("/mileage", async (req, res): Promise<void> => {
  const { entityId } = req.query as { entityId?: string };

  let query = db
    .select({
      id: mileageLogsTable.id,
      entityId: mileageLogsTable.entityId,
      entityName: entitiesTable.name,
      tripDate: mileageLogsTable.tripDate,
      startLocation: mileageLogsTable.startLocation,
      endLocation: mileageLogsTable.endLocation,
      miles: mileageLogsTable.miles,
      purpose: mileageLogsTable.purpose,
      deductionRatePerMile: mileageLogsTable.deductionRatePerMile,
      createdAt: mileageLogsTable.createdAt,
    })
    .from(mileageLogsTable)
    .leftJoin(entitiesTable, eq(mileageLogsTable.entityId, entitiesTable.id))
    .$dynamic();

  if (entityId) {
    query = query.where(eq(mileageLogsTable.entityId, parseInt(entityId)));
  }

  const rows = await query.orderBy(desc(mileageLogsTable.tripDate));
  res.json(rows.map(mapLog));
});

router.get("/mileage/summary", async (req, res): Promise<void> => {
  const rows = await db
    .select({
      entityId: mileageLogsTable.entityId,
      entityName: entitiesTable.name,
      totalMiles: sql<string>`sum(${mileageLogsTable.miles})`,
      totalDeduction: sql<string>`sum(${mileageLogsTable.miles} * ${mileageLogsTable.deductionRatePerMile})`,
      tripCount: sql<number>`count(*)::int`,
    })
    .from(mileageLogsTable)
    .leftJoin(entitiesTable, eq(mileageLogsTable.entityId, entitiesTable.id))
    .groupBy(mileageLogsTable.entityId, entitiesTable.name);

  res.json(
    rows.map((r) => ({
      entityId: r.entityId,
      entityName: r.entityName,
      totalMiles: parseFloat(r.totalMiles ?? "0"),
      totalDeduction: parseFloat(r.totalDeduction ?? "0"),
      tripCount: r.tripCount,
    }))
  );
});

router.post("/mileage", async (req, res): Promise<void> => {
  const { entityId, tripDate, startLocation, endLocation, miles, purpose, deductionRatePerMile } = req.body as {
    entityId: number;
    tripDate: string;
    startLocation?: string;
    endLocation?: string;
    miles: number;
    purpose: string;
    deductionRatePerMile?: number;
  };

  if (!entityId || !tripDate || !miles || !purpose) {
    res.status(400).json({ error: "entityId, tripDate, miles, purpose required" });
    return;
  }

  const [log] = await db
    .insert(mileageLogsTable)
    .values({
      entityId,
      tripDate,
      startLocation: startLocation ?? "",
      endLocation: endLocation ?? "",
      miles: String(miles),
      purpose,
      deductionRatePerMile: String(deductionRatePerMile ?? 0.67),
    })
    .returning();
  res.status(201).json(mapLog({ ...log!, entityName: null }));
});

router.patch("/mileage/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { entityId, tripDate, startLocation, endLocation, miles, purpose, deductionRatePerMile } = req.body as Record<string, unknown>;

  const updates: Record<string, unknown> = {};
  if (entityId !== undefined) updates.entityId = entityId;
  if (tripDate !== undefined) updates.tripDate = tripDate;
  if (startLocation !== undefined) updates.startLocation = startLocation;
  if (endLocation !== undefined) updates.endLocation = endLocation;
  if (miles !== undefined) updates.miles = String(miles);
  if (purpose !== undefined) updates.purpose = purpose;
  if (deductionRatePerMile !== undefined) updates.deductionRatePerMile = String(deductionRatePerMile);

  const [log] = await db.update(mileageLogsTable).set(updates).where(eq(mileageLogsTable.id, id)).returning();
  if (!log) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapLog({ ...log, entityName: null }));
});

router.delete("/mileage/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(mileageLogsTable).where(eq(mileageLogsTable.id, id));
  res.json({ ok: true });
});

export default router;
