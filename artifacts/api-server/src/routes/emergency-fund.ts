import { Router, type IRouter } from "express";
import { db, transactionsTable, accountsTable } from "@workspace/db";
import { gte, lte, and, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/emergency-fund", async (req, res): Promise<void> => {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  // Trailing 6 months for average
  const sixMonthsAgo = new Date(today);
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const sixMonthsStr = sixMonthsAgo.toISOString().slice(0, 10);

  const threeMonthsAgo = new Date(today);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
  const threeMonthsStr = threeMonthsAgo.toISOString().slice(0, 10);

  // Monthly expenses over last 6 months
  const expenseRows = await db
    .select({
      month: sql<string>`to_char(${transactionsTable.date}::date, 'YYYY-MM')`,
      expenses: sql<string>`sum(${transactionsTable.amount})`,
    })
    .from(transactionsTable)
    .where(and(
      gte(transactionsTable.date, sixMonthsStr),
      lte(transactionsTable.date, todayStr),
      sql`${transactionsTable.amount} > 0`,
    ))
    .groupBy(sql`to_char(${transactionsTable.date}::date, 'YYYY-MM')`)
    .orderBy(sql`to_char(${transactionsTable.date}::date, 'YYYY-MM')`);

  const months6 = expenseRows.length || 1;
  const totalExpenses6 = expenseRows.reduce((s, r) => s + parseFloat(r.expenses ?? "0"), 0);
  const avgMonthlyExpenses = totalExpenses6 / months6;

  // 3-month trailing
  const expense3Rows = await db
    .select({ expenses: sql<string>`sum(${transactionsTable.amount})` })
    .from(transactionsTable)
    .where(and(
      gte(transactionsTable.date, threeMonthsStr),
      lte(transactionsTable.date, todayStr),
      sql`${transactionsTable.amount} > 0`,
    ));
  const total3 = parseFloat(expense3Rows[0]?.expenses ?? "0");
  const avgMonthlyExpenses3 = total3 / 3;

  // Current liquid balance (all Plaid-connected accounts)
  const balanceResult = await db
    .select({ total: sql<string>`sum(${accountsTable.currentBalance})` })
    .from(accountsTable);
  const liquidBalance = parseFloat(balanceResult[0]?.total ?? "0");

  const target3Month = avgMonthlyExpenses * 3;
  const target6Month = avgMonthlyExpenses * 6;
  const coverageMonths = avgMonthlyExpenses > 0 ? liquidBalance / avgMonthlyExpenses : null;

  let status: "funded" | "underfunded" | "overfunded" | "no_data" = "no_data";
  let statusLabel = "No data";
  if (avgMonthlyExpenses > 0) {
    if (coverageMonths! >= 6) { status = "funded"; statusLabel = "Fully funded (6+ months)"; }
    else if (coverageMonths! >= 3) { status = "funded"; statusLabel = "Partially funded (3–6 months)"; }
    else { status = "underfunded"; statusLabel = "Underfunded (< 3 months)"; }
    if (coverageMonths! > 12) { status = "overfunded"; statusLabel = "Overfunded — consider investing excess"; }
  }

  res.json({
    avgMonthlyExpenses: Math.round(avgMonthlyExpenses * 100) / 100,
    avgMonthlyExpenses3: Math.round(avgMonthlyExpenses3 * 100) / 100,
    liquidBalance: Math.round(liquidBalance * 100) / 100,
    target3Month: Math.round(target3Month * 100) / 100,
    target6Month: Math.round(target6Month * 100) / 100,
    coverageMonths: coverageMonths != null ? Math.round(coverageMonths * 10) / 10 : null,
    pct3Month: target3Month > 0 ? Math.min(100, Math.round((liquidBalance / target3Month) * 1000) / 10) : null,
    pct6Month: target6Month > 0 ? Math.min(100, Math.round((liquidBalance / target6Month) * 1000) / 10) : null,
    status,
    statusLabel,
    dataMonths: expenseRows.length,
    monthlyBreakdown: expenseRows.map((r) => ({ month: r.month, expenses: parseFloat(r.expenses ?? "0") })),
  });
});

export default router;
