import { Router, type IRouter } from "express";
import { db, transactionsTable, entitiesTable } from "@workspace/db";
import { eq, gte, lte, and, sql, isNotNull } from "drizzle-orm";

const router: IRouter = Router();

router.get("/reports/pl", async (req, res): Promise<void> => {
  const { months = "12" } = req.query as { months?: string };
  const numMonths = Math.min(24, Math.max(1, parseInt(months as string) || 12));

  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - numMonths + 1);
  startDate.setDate(1);
  const startStr = startDate.toISOString().slice(0, 10);
  const endStr = new Date().toISOString().slice(0, 10);

  const entities = await db.select().from(entitiesTable).orderBy(entitiesTable.name);

  const rows = await db
    .select({
      entityId: transactionsTable.entityId,
      month: sql<string>`to_char(${transactionsTable.date}::date, 'YYYY-MM')`,
      revenue: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
      expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
      txCount: sql<number>`count(*)::int`,
    })
    .from(transactionsTable)
    .where(
      and(
        isNotNull(transactionsTable.entityId),
        gte(transactionsTable.date, startStr),
        lte(transactionsTable.date, endStr)
      )
    )
    .groupBy(transactionsTable.entityId, sql`to_char(${transactionsTable.date}::date, 'YYYY-MM')`)
    .orderBy(sql`to_char(${transactionsTable.date}::date, 'YYYY-MM')`);

  const byEntity: Record<number, { entityId: number; entityName: string; months: Array<{ month: string; revenue: number; expenses: number; net: number; txCount: number }> }> = {};

  for (const entity of entities) {
    byEntity[entity.id] = { entityId: entity.id, entityName: entity.name, months: [] };
  }

  for (const row of rows) {
    if (row.entityId == null) continue;
    if (!byEntity[row.entityId]) continue;
    const revenue = parseFloat(row.revenue ?? "0");
    const expenses = parseFloat(row.expenses ?? "0");
    byEntity[row.entityId].months.push({
      month: row.month,
      revenue,
      expenses,
      net: revenue - expenses,
      txCount: row.txCount,
    });
  }

  const result = Object.values(byEntity).filter((e) => e.months.length > 0 || entities.find((ent) => ent.id === e.entityId));

  res.json({ entities: Object.values(byEntity), months: numMonths });
});

export default router;
