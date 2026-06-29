import { Router, type IRouter } from "express";
import { db, transactionsTable, accountsTable, plaidItemsTable, categoriesTable } from "@workspace/db";
import { eq, desc, and, gte, lte, ilike, sql, isNull, or } from "drizzle-orm";
import {
  ListTransactionsQueryParams,
  UpdateTransactionParams,
  UpdateTransactionBody,
  UpdateTransactionResponse,
  ListTransactionsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/transactions", async (req, res): Promise<void> => {
  const query = ListTransactionsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { type, categoryId, accountId, dateFrom, dateTo, search, limit = 50, offset = 0 } = query.data;

  const conditions = [];
  if (type) conditions.push(eq(transactionsTable.type, type));
  if (categoryId != null) conditions.push(eq(transactionsTable.categoryId, categoryId));
  if (accountId != null) conditions.push(eq(transactionsTable.accountId, accountId));
  if (dateFrom) conditions.push(gte(transactionsTable.date, dateFrom));
  if (dateTo) conditions.push(lte(transactionsTable.date, dateTo));
  if (search) conditions.push(ilike(transactionsTable.merchantName, `%${search}%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, countRow] = await Promise.all([
    db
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
        institutionName: plaidItemsTable.institutionName,
      })
      .from(transactionsTable)
      .leftJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
      .leftJoin(plaidItemsTable, eq(accountsTable.plaidItemId, plaidItemsTable.id))
      .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
      .where(whereClause)
      .orderBy(desc(transactionsTable.date))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(transactionsTable)
      .where(whereClause),
  ]);

  const mapped = rows.map((r) => ({
    ...r,
    amount: parseFloat(r.amount),
    categoryId: r.categoryId ?? null,
    categoryName: r.categoryName ?? null,
    note: r.note ?? null,
    accountName: r.accountName ?? null,
    institutionName: r.institutionName ?? null,
  }));

  res.json(ListTransactionsResponse.parse({ transactions: mapped, total: countRow[0]?.count ?? 0 }));
});

router.patch("/transactions/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateTransactionParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.type !== undefined) updates.type = parsed.data.type;
  if (parsed.data.categoryId !== undefined) updates.categoryId = parsed.data.categoryId;
  if (parsed.data.note !== undefined) updates.note = parsed.data.note;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db
    .update(transactionsTable)
    .set(updates)
    .where(eq(transactionsTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }

  const [row] = await db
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
      institutionName: plaidItemsTable.institutionName,
    })
    .from(transactionsTable)
    .leftJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
    .leftJoin(plaidItemsTable, eq(accountsTable.plaidItemId, plaidItemsTable.id))
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(eq(transactionsTable.id, params.data.id));

  res.json(UpdateTransactionResponse.parse({
    ...row,
    amount: parseFloat(row.amount),
    categoryId: row.categoryId ?? null,
    categoryName: row.categoryName ?? null,
    note: row.note ?? null,
    accountName: row.accountName ?? null,
    institutionName: row.institutionName ?? null,
  }));
});

export default router;
