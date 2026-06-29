import { Router, type IRouter } from "express";
import { db, transactionsTable, budgetsTable, categoriesTable, retirementAccountsTable, retirementProfileTable, entitiesTable } from "@workspace/db";
import { eq, and, gte, lte, sql, lt } from "drizzle-orm";

const router: IRouter = Router();

function fmtMonth(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

router.get("/scorecard", async (req, res): Promise<void> => {
  const monthStr = String(req.query.month ?? fmtMonth(new Date()));
  const [yearS, monS] = monthStr.split("-");
  const year = parseInt(yearS);
  const mon = parseInt(monS);

  const monthStart = `${year}-${String(mon).padStart(2, "0")}-01`;
  const lastDay = new Date(year, mon, 0).getDate();
  const monthEnd = `${year}-${String(mon).padStart(2, "0")}-${lastDay}`;

  // Prior month boundaries
  const priorDate = new Date(year, mon - 2, 1);
  const priorYear = priorDate.getFullYear();
  const priorMon = priorDate.getMonth() + 1;
  const priorStart = `${priorYear}-${String(priorMon).padStart(2, "0")}-01`;
  const priorLastDay = new Date(priorYear, priorMon, 0).getDate();
  const priorEnd = `${priorYear}-${String(priorMon).padStart(2, "0")}-${priorLastDay}`;

  // ── Transactions this month ──────────────────────────────────────────────────
  const txRows = await db
    .select({
      amount: sql<string>`sum(${transactionsTable.amount})`,
      type: transactionsTable.type,
    })
    .from(transactionsTable)
    .where(and(gte(transactionsTable.date, monthStart), lte(transactionsTable.date, monthEnd)))
    .groupBy(transactionsTable.type);

  let totalIncome = 0;
  let totalExpenses = 0;
  for (const row of txRows) {
    const amt = parseFloat(row.amount ?? "0");
    if (amt < 0) totalIncome += Math.abs(amt);
    else totalExpenses += amt;
  }
  const netCashFlow = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (netCashFlow / totalIncome) * 100 : 0;

  // ── Prior month income/expenses ──────────────────────────────────────────────
  const priorTxRows = await db
    .select({ amount: sql<string>`sum(${transactionsTable.amount})` })
    .from(transactionsTable)
    .where(and(gte(transactionsTable.date, priorStart), lte(transactionsTable.date, priorEnd)));
  const priorNet = parseFloat(priorTxRows[0]?.amount ?? "0");
  const priorIncome = priorNet < 0 ? Math.abs(priorNet) : 0;

  // ── Business entity P&L this month ──────────────────────────────────────────
  const entityTx = await db
    .select({
      entityId: transactionsTable.entityId,
      revenue: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
      expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
    })
    .from(transactionsTable)
    .where(and(
      gte(transactionsTable.date, monthStart),
      lte(transactionsTable.date, monthEnd),
      sql`${transactionsTable.entityId} is not null`,
    ))
    .groupBy(transactionsTable.entityId);

  const entities = await db.select().from(entitiesTable);
  const entityMap = new Map(entities.map((e) => [e.id, e]));

  const entityBreakdown = entityTx.map((e) => {
    const rev = parseFloat(e.revenue ?? "0");
    const exp = parseFloat(e.expenses ?? "0");
    return {
      entityId: e.entityId,
      entityName: e.entityId ? entityMap.get(e.entityId)?.name ?? "Unknown" : "Personal",
      entityColor: e.entityId ? entityMap.get(e.entityId)?.color ?? "#64748b" : "#64748b",
      revenue: rev,
      expenses: exp,
      netProfit: rev - exp,
    };
  });
  const totalBizProfit = entityBreakdown.reduce((s, e) => s + e.netProfit, 0);

  // ── Budget adherence ─────────────────────────────────────────────────────────
  const budgets = await db.select().from(budgetsTable).where(eq(budgetsTable.period, "monthly"));

  const catSpend = await db
    .select({
      categoryId: transactionsTable.categoryId,
      total: sql<string>`sum(${transactionsTable.amount})`,
    })
    .from(transactionsTable)
    .where(and(
      gte(transactionsTable.date, monthStart),
      lte(transactionsTable.date, monthEnd),
      sql`${transactionsTable.amount} > 0`,
    ))
    .groupBy(transactionsTable.categoryId);

  const spendMap = new Map(catSpend.map((r) => [r.categoryId, parseFloat(r.total ?? "0")]));

  let onTrack = 0;
  let overBudget = 0;
  const budgetDetails: Array<{ categoryId: number | null; budgetLimit: number; spent: number; pct: number; over: boolean }> = [];

  for (const b of budgets) {
    const spent = spendMap.get(b.categoryId) ?? 0;
    const limit = parseFloat(b.limitAmount);
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    const over = spent > limit;
    if (over) overBudget++;
    else onTrack++;
    budgetDetails.push({ categoryId: b.categoryId, budgetLimit: limit, spent, pct, over });
  }
  const totalBudgets = budgets.length;
  const budgetAdherence = totalBudgets > 0 ? Math.round((onTrack / totalBudgets) * 100) : null;

  // ── Retirement / FIRE progress ───────────────────────────────────────────────
  const retirementAccounts = await db.select().from(retirementAccountsTable).where(eq(retirementAccountsTable.includeInFireCalc, true));
  const currentSavingsTotal = retirementAccounts.reduce((s, a) => s + parseFloat(a.currentBalance), 0);

  const profileRows = await db.select().from(retirementProfileTable).limit(1);
  const profile = profileRows[0];
  let fireNumber = 0;
  let fireProgressPct = 0;
  let fireProgressDelta = 0;

  if (profile) {
    const annualSS = parseFloat(String(profile.socialSecurityMonthly ?? 0)) * 12;
    const incomeNeeded = Math.max(0, parseFloat(String(profile.targetAnnualIncome)) - annualSS);
    fireNumber = incomeNeeded * 25;
    // Use actual account balances if available, fall back to profile currentSavings
    const savingsBase = currentSavingsTotal > 0 ? currentSavingsTotal : parseFloat(String(profile.currentSavings));
    fireProgressPct = fireNumber > 0 ? Math.min(100, (savingsBase / fireNumber) * 100) : 0;
    // Approximate delta: one month of contributions / fire number * 100
    const monthlyContrib = parseFloat(String(profile.monthlyContribution ?? 0));
    fireProgressDelta = fireNumber > 0 ? (monthlyContrib / fireNumber) * 100 : 0;
  }

  // ── Verdict ──────────────────────────────────────────────────────────────────
  type Verdict = "on_track" | "keep_going" | "behind" | "no_data";
  let verdict: Verdict = "no_data";
  let verdictReason = "";

  if (totalIncome > 0) {
    if (savingsRate >= 20) {
      verdict = "on_track";
      verdictReason = `Saving ${savingsRate.toFixed(1)}% of income — great pace for FIRE`;
    } else if (savingsRate >= 10) {
      verdict = "keep_going";
      verdictReason = `Saving ${savingsRate.toFixed(1)}% — solid, but push toward 20%+ for faster FIRE`;
    } else {
      verdict = "behind";
      verdictReason = `Saving only ${savingsRate.toFixed(1)}% this month — expenses are outpacing the plan`;
    }
    if (overBudget > 0) {
      verdictReason += `. ${overBudget} budget${overBudget > 1 ? "s" : ""} over limit`;
    }
  }

  res.json({
    month: monthStr,
    income: totalIncome,
    expenses: totalExpenses,
    netCashFlow,
    savingsRate,
    priorMonthIncome: priorIncome,
    entityBreakdown,
    totalBizProfit,
    budgetAdherence,
    onTrack,
    overBudget,
    totalBudgets,
    budgetDetails,
    currentSavingsTotal,
    fireNumber,
    fireProgressPct,
    fireProgressDelta,
    accountCount: retirementAccounts.length,
    verdict,
    verdictReason,
  });
});

// 12-month savings rate history
router.get("/scorecard/history", async (req, res): Promise<void> => {
  const months = Math.min(24, parseInt(String(req.query.months ?? "12")));
  const results: Array<{ month: string; income: number; expenses: number; netCashFlow: number; savingsRate: number }> = [];

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const monthEnd = `${y}-${String(m).padStart(2, "0")}-${lastDay}`;

    const rows = await db
      .select({ amount: sql<string>`sum(${transactionsTable.amount})` })
      .from(transactionsTable)
      .where(and(gte(transactionsTable.date, monthStart), lte(transactionsTable.date, monthEnd)));

    let income = 0;
    let expenses = 0;
    // Re-query split
    const split = await db
      .select({
        income: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
        expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
      })
      .from(transactionsTable)
      .where(and(gte(transactionsTable.date, monthStart), lte(transactionsTable.date, monthEnd)));

    income = parseFloat(split[0]?.income ?? "0");
    expenses = parseFloat(split[0]?.expenses ?? "0");
    const netCashFlow = income - expenses;
    const savingsRate = income > 0 ? (netCashFlow / income) * 100 : 0;

    results.push({
      month: `${y}-${String(m).padStart(2, "0")}`,
      income: Math.round(income * 100) / 100,
      expenses: Math.round(expenses * 100) / 100,
      netCashFlow: Math.round(netCashFlow * 100) / 100,
      savingsRate: Math.round(savingsRate * 10) / 10,
    });
  }

  res.json(results);
});

export default router;
