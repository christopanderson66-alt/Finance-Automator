import { Router, type IRouter } from "express";
import { db, transactionsTable, entitiesTable, categoriesTable } from "@workspace/db";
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

router.get("/reports/money-flow", async (req, res): Promise<void> => {
  const { month, type } = req.query as { month?: string; type?: string };

  const now = new Date();
  const targetMonth =
    month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [yearStr, monthStr] = targetMonth.split("-");
  const year = parseInt(yearStr);
  const monthNum = parseInt(monthStr);
  const startDate = `${year}-${String(monthNum).padStart(2, "0")}-01`;
  const endDate = new Date(year, monthNum, 0).toISOString().slice(0, 10);

  const baseConditions: ReturnType<typeof gte>[] = [
    gte(transactionsTable.date, startDate),
    lte(transactionsTable.date, endDate),
  ];
  if (type && type !== "all") {
    baseConditions.push(eq(transactionsTable.type, type) as ReturnType<typeof gte>);
  }

  const incomeByEntity = await db
    .select({
      entityId: transactionsTable.entityId,
      entityName: entitiesTable.name,
      entityColor: entitiesTable.color,
      total: sql<string>`sum(abs(${transactionsTable.amount}))`,
    })
    .from(transactionsTable)
    .leftJoin(entitiesTable, eq(transactionsTable.entityId, entitiesTable.id))
    .where(and(...baseConditions, sql`${transactionsTable.amount} < 0`))
    .groupBy(transactionsTable.entityId, entitiesTable.name, entitiesTable.color)
    .orderBy(sql`sum(abs(${transactionsTable.amount})) desc`);

  const expensesByCategory = await db
    .select({
      categoryId: transactionsTable.categoryId,
      categoryName: categoriesTable.name,
      categoryColor: categoriesTable.color,
      total: sql<string>`sum(${transactionsTable.amount})`,
    })
    .from(transactionsTable)
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(and(...baseConditions, sql`${transactionsTable.amount} > 0`))
    .groupBy(transactionsTable.categoryId, categoriesTable.name, categoriesTable.color)
    .orderBy(sql`sum(${transactionsTable.amount}) desc`);

  const sources = incomeByEntity
    .filter((r) => parseFloat(r.total) > 0)
    .map((r) => ({
      id: `inc_${r.entityId ?? "none"}`,
      name: r.entityName ?? "Personal / Other",
      amount: parseFloat(r.total),
      color: r.entityColor ?? "#6366f1",
    }));

  const totalIncome = sources.reduce((s, n) => s + n.amount, 0);
  const totalExpenses = expensesByCategory.reduce((s, r) => s + parseFloat(r.total), 0);
  const savings = totalIncome - totalExpenses;

  const expenseTargets = expensesByCategory
    .filter((r) => parseFloat(r.total) > 0)
    .map((r) => ({
      id: `exp_${r.categoryId ?? "none"}`,
      name: r.categoryName ?? "Uncategorized",
      amount: parseFloat(r.total),
      color: r.categoryColor ?? "#94a3b8",
    }));

  const targets = [...expenseTargets];
  if (savings > 0) {
    targets.push({
      id: "savings",
      name: "Savings / Invested",
      amount: savings,
      color: "#22c55e",
    });
  }

  const links: Array<{ source: string; target: string; value: number }> = [];
  if (totalIncome > 0 && sources.length > 0 && targets.length > 0) {
    for (const src of sources) {
      const srcShare = src.amount / totalIncome;
      for (const tgt of targets) {
        const linkValue = tgt.amount * srcShare;
        if (linkValue > 0.5) {
          links.push({ source: src.id, target: tgt.id, value: Math.round(linkValue * 100) / 100 });
        }
      }
    }
  }

  res.json({
    month: targetMonth,
    sources,
    targets,
    links,
    summary: {
      totalIncome,
      totalExpenses,
      savings: Math.max(0, savings),
    },
  });
});

export default router;
