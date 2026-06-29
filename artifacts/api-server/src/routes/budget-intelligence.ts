import { Router, type IRouter } from "express";
import { db, transactionsTable, budgetsTable, categoriesTable, accountsTable } from "@workspace/db";
import { eq, gte, lte, and, sql, lt, isNotNull } from "drizzle-orm";

const router: IRouter = Router();

// --- Spending Velocity per Category ---
// Returns: how much of each budget has been spent, at what daily rate, and a projection
router.get("/budget-intelligence/velocity", async (req, res): Promise<void> => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const today = now.toISOString().slice(0, 10);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const daysLeft = daysInMonth - dayOfMonth;

  // Get all monthly budgets
  const budgets = await db
    .select({
      id: budgetsTable.id,
      categoryId: budgetsTable.categoryId,
      amount: budgetsTable.amount,
      period: budgetsTable.period,
      categoryName: categoriesTable.name,
      categoryColor: categoriesTable.color,
    })
    .from(budgetsTable)
    .leftJoin(categoriesTable, eq(budgetsTable.categoryId, categoriesTable.id))
    .where(eq(budgetsTable.period, "monthly"));

  if (budgets.length === 0) {
    res.json([]);
    return;
  }

  // Get spending per category for current month
  const spending = await db
    .select({
      categoryId: transactionsTable.categoryId,
      spent: sql<string>`sum(${transactionsTable.amount})`,
    })
    .from(transactionsTable)
    .where(
      and(
        gte(transactionsTable.date, monthStart),
        lte(transactionsTable.date, today),
        sql`${transactionsTable.amount} > 0` // expenses only
      )
    )
    .groupBy(transactionsTable.categoryId);

  const spendingMap = new Map<number, number>();
  for (const row of spending) {
    if (row.categoryId != null) {
      spendingMap.set(row.categoryId, parseFloat(row.spent ?? "0"));
    }
  }

  const results = budgets.map((budget) => {
    const budgetAmount = parseFloat(budget.amount);
    const spent = spendingMap.get(budget.categoryId ?? -1) ?? 0;
    const remaining = Math.max(0, budgetAmount - spent);
    const pctUsed = budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0;
    const dailyRate = dayOfMonth > 0 ? spent / dayOfMonth : 0;
    const projectedMonthEnd = spent + dailyRate * daysLeft;
    const projectedPct = budgetAmount > 0 ? (projectedMonthEnd / budgetAmount) * 100 : 0;

    let status: "ok" | "warning" | "over";
    if (pctUsed >= 100) status = "over";
    else if (pctUsed >= 75 || projectedPct >= 100) status = "warning";
    else status = "ok";

    return {
      budgetId: budget.id,
      categoryId: budget.categoryId,
      categoryName: budget.categoryName ?? "Unknown",
      categoryColor: budget.categoryColor ?? "#64748b",
      budgetAmount,
      spent,
      remaining,
      pctUsed: Math.round(pctUsed * 10) / 10,
      dailyRate: Math.round(dailyRate * 100) / 100,
      projectedMonthEnd: Math.round(projectedMonthEnd * 100) / 100,
      projectedPct: Math.round(projectedPct * 10) / 10,
      daysLeft,
      dayOfMonth,
      daysInMonth,
      status,
    };
  });

  // Sort: over > warning > ok, then by pctUsed desc
  results.sort((a, b) => {
    const order = { over: 0, warning: 1, ok: 2 };
    const diff = order[a.status] - order[b.status];
    if (diff !== 0) return diff;
    return b.pctUsed - a.pctUsed;
  });

  res.json(results);
});

// --- 90-Day Cash Flow Forecast ---
// Uses last 90 days of actual income/expense patterns to project next 90 days
router.get("/budget-intelligence/forecast", async (req, res): Promise<void> => {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  // Last 90 days actuals
  const past90Start = new Date(today);
  past90Start.setDate(past90Start.getDate() - 90);
  const past90Str = past90Start.toISOString().slice(0, 10);

  const historical = await db
    .select({
      month: sql<string>`to_char(${transactionsTable.date}::date, 'YYYY-MM')`,
      income: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
      expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
    })
    .from(transactionsTable)
    .where(and(gte(transactionsTable.date, past90Str), lte(transactionsTable.date, todayStr)))
    .groupBy(sql`to_char(${transactionsTable.date}::date, 'YYYY-MM')`)
    .orderBy(sql`to_char(${transactionsTable.date}::date, 'YYYY-MM')`);

  // Get current balance across all accounts
  const balanceResult = await db
    .select({ totalBalance: sql<string>`sum(${accountsTable.currentBalance})` })
    .from(accountsTable);
  const currentBalance = parseFloat(balanceResult[0]?.totalBalance ?? "0");

  // Average monthly income and expenses over last 90 days
  const totalMonths = Math.max(1, historical.length);
  const avgMonthlyIncome = historical.reduce((s, r) => s + parseFloat(r.income ?? "0"), 0) / totalMonths;
  const avgMonthlyExpenses = historical.reduce((s, r) => s + parseFloat(r.expenses ?? "0"), 0) / totalMonths;
  const avgMonthlyNet = avgMonthlyIncome - avgMonthlyExpenses;

  // Build 90-day daily forecast (simplified: distribute monthly avg evenly)
  const dailyNet = avgMonthlyNet / 30.44;
  const forecast: Array<{ date: string; projectedBalance: number; income: number; expenses: number }> = [];

  let runningBalance = currentBalance;
  for (let i = 1; i <= 90; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    // Only project on weekdays for business, but simplify to daily avg
    const dailyIncome = avgMonthlyIncome / 30.44;
    const dailyExpenses = avgMonthlyExpenses / 30.44;
    runningBalance += dailyNet;
    forecast.push({
      date: d.toISOString().slice(0, 10),
      projectedBalance: Math.round(runningBalance * 100) / 100,
      income: Math.round(dailyIncome * 100) / 100,
      expenses: Math.round(dailyExpenses * 100) / 100,
    });
  }

  // Weekly aggregation for chart
  const weeklyForecast: Array<{ week: string; projectedBalance: number; income: number; expenses: number }> = [];
  for (let i = 0; i < 13; i++) {
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() + i * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const weekStr = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const weekBalance = forecast[Math.min(i * 7 + 6, forecast.length - 1)]?.projectedBalance ?? currentBalance;
    weeklyForecast.push({
      week: weekStr,
      projectedBalance: weekBalance,
      income: avgMonthlyIncome / 4.33,
      expenses: avgMonthlyExpenses / 4.33,
    });
  }

  const balance90Days = forecast[89]?.projectedBalance ?? currentBalance;
  const willGoNegative = forecast.some((d) => d.projectedBalance < 0);
  const negativeDate = willGoNegative ? forecast.find((d) => d.projectedBalance < 0)?.date ?? null : null;

  res.json({
    currentBalance,
    avgMonthlyIncome: Math.round(avgMonthlyIncome * 100) / 100,
    avgMonthlyExpenses: Math.round(avgMonthlyExpenses * 100) / 100,
    avgMonthlyNet: Math.round(avgMonthlyNet * 100) / 100,
    balance90Days: Math.round(balance90Days * 100) / 100,
    willGoNegative,
    negativeDate,
    weeklyForecast,
    historicalMonths: historical.length,
  });
});

export default router;
