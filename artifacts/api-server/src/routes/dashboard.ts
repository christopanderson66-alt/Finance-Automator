import { Router, type IRouter } from "express";
import { db, transactionsTable, accountsTable, categoriesTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import {
  GetDashboardSummaryQueryParams,
  GetDashboardSummaryResponse,
  GetSpendingByCategoryQueryParams,
  GetSpendingByCategoryResponse,
  GetRecentTransactionsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const query = GetDashboardSummaryQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const monthStr = query.data.month ?? new Date().toISOString().slice(0, 7);
  const [year, month] = monthStr.split("-").map(Number);
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0).toISOString().split("T")[0];

  const typeFilter = query.data.type;
  const txConditions = [
    gte(transactionsTable.date, startDate),
    lte(transactionsTable.date, endDate),
  ];
  if (typeFilter) txConditions.push(eq(transactionsTable.type, typeFilter));

  const [balanceRow] = await db
    .select({ total: sql<string>`coalesce(sum(${accountsTable.currentBalance}), 0)` })
    .from(accountsTable)
    .where(eq(accountsTable.isActive, true));

  const [incomeRow] = await db
    .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
    .from(transactionsTable)
    .where(and(...txConditions, sql`${transactionsTable.amount} < 0`));

  const [expensesRow] = await db
    .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
    .from(transactionsTable)
    .where(and(...txConditions, sql`${transactionsTable.amount} > 0`));

  const [accountCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(accountsTable)
    .where(eq(accountsTable.isActive, true));

  const [txCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(transactionsTable)
    .where(and(...txConditions));

  const totalBalance = parseFloat(balanceRow?.total ?? "0");
  const monthlyIncome = Math.abs(parseFloat(incomeRow?.total ?? "0"));
  const monthlyExpenses = parseFloat(expensesRow?.total ?? "0");
  const netCashFlow = monthlyIncome - monthlyExpenses;

  res.json(GetDashboardSummaryResponse.parse({
    totalBalance,
    monthlyIncome,
    monthlyExpenses,
    netCashFlow,
    accountCount: accountCountRow?.count ?? 0,
    transactionCount: txCountRow?.count ?? 0,
  }));
});

router.get("/dashboard/spending-by-category", async (req, res): Promise<void> => {
  const query = GetSpendingByCategoryQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const monthStr = query.data.month ?? new Date().toISOString().slice(0, 7);
  const [year, month] = monthStr.split("-").map(Number);
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0).toISOString().split("T")[0];

  const typeFilter = query.data.type;
  const txConditions = [
    gte(transactionsTable.date, startDate),
    lte(transactionsTable.date, endDate),
    sql`${transactionsTable.amount} > 0`,
  ];
  if (typeFilter) txConditions.push(eq(transactionsTable.type, typeFilter));

  const rows = await db
    .select({
      categoryId: transactionsTable.categoryId,
      categoryName: sql<string>`coalesce(${categoriesTable.name}, 'Uncategorized')`,
      categoryColor: sql<string>`coalesce(${categoriesTable.color}, '#94a3b8')`,
      amount: sql<string>`sum(${transactionsTable.amount})`,
      transactionCount: sql<number>`count(*)::int`,
    })
    .from(transactionsTable)
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(and(...txConditions))
    .groupBy(transactionsTable.categoryId, categoriesTable.name, categoriesTable.color)
    .orderBy(sql`sum(${transactionsTable.amount}) desc`);

  const totalAmount = rows.reduce((sum, r) => sum + parseFloat(r.amount), 0);

  const mapped = rows.map((r) => ({
    categoryId: r.categoryId ?? null,
    categoryName: r.categoryName,
    categoryColor: r.categoryColor,
    amount: parseFloat(r.amount),
    transactionCount: r.transactionCount,
    percentage: totalAmount > 0 ? Math.round((parseFloat(r.amount) / totalAmount) * 100) : 0,
  }));

  res.json(GetSpendingByCategoryResponse.parse(mapped));
});

router.get("/dashboard/recent-transactions", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      id: transactionsTable.id,
      accountId: transactionsTable.accountId,
      plaidTransactionId: transactionsTable.plaidTransactionId,
      merchantName: transactionsTable.merchantName,
      amount: transactionsTable.amount,
      date: transactionsTable.date,
      type: transactionsTable.type,
      categoryId: transactionsTable.categoryId,
      categoryName: categoriesTable.name,
      note: transactionsTable.note,
      isoCurrencyCode: transactionsTable.isoCurrencyCode,
      pending: transactionsTable.pending,
      accountName: accountsTable.accountName,
    })
    .from(transactionsTable)
    .leftJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .orderBy(sql`${transactionsTable.date} desc`)
    .limit(10);

  const mapped = rows.map((r) => ({
    ...r,
    amount: parseFloat(r.amount),
    categoryId: r.categoryId ?? null,
    categoryName: r.categoryName ?? null,
    note: r.note ?? null,
    accountName: r.accountName ?? null,
    institutionName: null,
  }));

  res.json(GetRecentTransactionsResponse.parse(mapped));
});

export default router;
