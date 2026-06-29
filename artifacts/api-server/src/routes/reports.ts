import { Router, type IRouter } from "express";
import { db, transactionsTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import {
  GetMonthlyReportQueryParams,
  GetMonthlyReportResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/reports/monthly", async (req, res): Promise<void> => {
  const query = GetMonthlyReportQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const numMonths = query.data.months ?? 6;
  const typeFilter = query.data.type;

  const results = [];
  const now = new Date();

  for (let i = numMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(year, month, 0).toISOString().split("T")[0];
    const monthLabel = `${year}-${String(month).padStart(2, "0")}`;

    const conditions = [
      gte(transactionsTable.date, startDate),
      lte(transactionsTable.date, endDate),
    ];
    if (typeFilter) conditions.push(eq(transactionsTable.type, typeFilter));

    const [incomeRow] = await db
      .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
      .from(transactionsTable)
      .where(and(...conditions, sql`${transactionsTable.amount} < 0`));

    const [expensesRow] = await db
      .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
      .from(transactionsTable)
      .where(and(...conditions, sql`${transactionsTable.amount} > 0`));

    const income = Math.abs(parseFloat(incomeRow?.total ?? "0"));
    const expenses = parseFloat(expensesRow?.total ?? "0");

    results.push({
      month: monthLabel,
      income,
      expenses,
      net: income - expenses,
    });
  }

  res.json(GetMonthlyReportResponse.parse(results));
});

export default router;
