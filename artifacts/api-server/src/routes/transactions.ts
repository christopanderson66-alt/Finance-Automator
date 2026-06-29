import { Router, type IRouter } from "express";
import { db, transactionsTable, accountsTable, plaidItemsTable, categoriesTable } from "@workspace/db";
import { eq, desc, and, gte, lte, ilike, sql, inArray } from "drizzle-orm";
import {
  ListTransactionsQueryParams,
  UpdateTransactionParams,
  UpdateTransactionBody,
  UpdateTransactionResponse,
  ListTransactionsResponse,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";

const router: IRouter = Router();

// --- Shared select shape ---
function txSelect() {
  return {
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
  };
}

function mapTx(r: ReturnType<typeof txSelect> & Record<string, unknown>) {
  return {
    ...r,
    amount: parseFloat(r.amount as string),
    categoryId: (r.categoryId as number | null) ?? null,
    categoryName: (r.categoryName as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    accountName: (r.accountName as string | null) ?? null,
    institutionName: (r.institutionName as string | null) ?? null,
  };
}

// --- List transactions ---
router.get("/transactions", async (req, res): Promise<void> => {
  const query = ListTransactionsQueryParams.safeParse(req.query);
  if (!query.success) { res.status(400).json({ error: query.error.message }); return; }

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
      .select(txSelect())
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

  res.json(ListTransactionsResponse.parse({ transactions: rows.map(mapTx), total: countRow[0]?.count ?? 0 }));
});

// --- Export CSV ---
router.get("/transactions/export", async (req, res): Promise<void> => {
  const { type, dateFrom, dateTo } = req.query as Record<string, string | undefined>;

  const conditions = [];
  if (type) conditions.push(eq(transactionsTable.type, type as "home" | "business" | "uncategorized"));
  if (dateFrom) conditions.push(gte(transactionsTable.date, dateFrom));
  if (dateTo) conditions.push(lte(transactionsTable.date, dateTo));

  const rows = await db
    .select(txSelect())
    .from(transactionsTable)
    .leftJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
    .leftJoin(plaidItemsTable, eq(accountsTable.plaidItemId, plaidItemsTable.id))
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(transactionsTable.date));

  const headers = ["Date", "Merchant", "Amount", "Type", "Category", "Account", "Note", "Pending"];
  const csvRows = [
    headers.join(","),
    ...rows.map((r) => {
      const amount = parseFloat(r.amount as string);
      return [
        r.date,
        `"${(r.merchantName as string).replace(/"/g, '""')}"`,
        (amount < 0 ? -amount : amount).toFixed(2),
        r.type,
        r.categoryName ? `"${(r.categoryName as string).replace(/"/g, '""')}"` : "",
        r.accountName ? `"${(r.accountName as string).replace(/"/g, '""')}"` : "",
        r.note ? `"${(r.note as string).replace(/"/g, '""')}"` : "",
        r.pending ? "Yes" : "No",
      ].join(",");
    }),
  ].join("\n");

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="transactions-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(csvRows);
});

// --- Bulk update ---
router.post("/transactions/bulk-update", async (req, res): Promise<void> => {
  const { ids, type, categoryId } = req.body as { ids: number[]; type?: string; categoryId?: number | null };

  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "ids must be a non-empty array" });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (type !== undefined) updates.type = type;
  if (categoryId !== undefined) updates.categoryId = categoryId;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const updated = await db
    .update(transactionsTable)
    .set(updates)
    .where(inArray(transactionsTable.id, ids))
    .returning({ id: transactionsTable.id });

  res.json({ updated: updated.length });
});

// --- Auto-categorize with AI ---
router.post("/transactions/auto-categorize", async (req, res): Promise<void> => {
  // Get all categories
  const categories = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  if (categories.length === 0) { res.json({ categorized: 0, skipped: 0 }); return; }

  // Get uncategorized transactions (no category assigned)
  const uncategorized = await db
    .select({ id: transactionsTable.id, merchantName: transactionsTable.merchantName })
    .from(transactionsTable)
    .where(sql`${transactionsTable.categoryId} IS NULL`)
    .orderBy(desc(transactionsTable.date))
    .limit(200);

  if (uncategorized.length === 0) { res.json({ categorized: 0, skipped: 0 }); return; }

  const categoryList = categories.map((c) => `${c.id}: ${c.name}`).join(", ");
  const prompt = `You are a financial transaction categorizer. Given a merchant name, choose the most appropriate category ID from this list:
${categoryList}

Respond with ONLY the category ID as a number, or 0 if none fits. No explanation.`;

  let categorized = 0;
  let skipped = 0;

  // Deduplicate by merchant name to reduce AI calls
  const merchantMap = new Map<string, number>();
  for (const tx of uncategorized) {
    if (!merchantMap.has(tx.merchantName)) {
      merchantMap.set(tx.merchantName, 0);
    }
  }

  const merchants = Array.from(merchantMap.keys());

  await batchProcess(
    merchants,
    async (merchant) => {
      try {
        const response = await openai.chat.completions.create({
          model: "gpt-5-nano",
          max_completion_tokens: 10,
          messages: [
            { role: "system", content: prompt },
            { role: "user", content: merchant },
          ],
        });
        const raw = (response.choices[0]?.message?.content ?? "0").trim();
        const catId = parseInt(raw, 10);
        merchantMap.set(merchant, isNaN(catId) ? 0 : catId);
      } catch {
        merchantMap.set(merchant, 0);
      }
      return merchantMap.get(merchant) ?? 0;
    },
    { concurrency: 5, retries: 2 }
  );

  // Apply results
  for (const tx of uncategorized) {
    const catId = merchantMap.get(tx.merchantName) ?? 0;
    if (catId > 0 && categories.some((c) => c.id === catId)) {
      await db.update(transactionsTable).set({ categoryId: catId }).where(eq(transactionsTable.id, tx.id));
      categorized++;
    } else {
      skipped++;
    }
  }

  req.log.info({ categorized, skipped }, "Auto-categorization complete");
  res.json({ categorized, skipped });
});

// --- Detect recurring transactions ---
router.get("/transactions/recurring", async (_req, res): Promise<void> => {
  // Get last 13 months of transactions to detect patterns
  const since = new Date();
  since.setMonth(since.getMonth() - 13);
  const sinceStr = since.toISOString().slice(0, 10);

  const rows = await db
    .select({
      merchantName: transactionsTable.merchantName,
      amount: transactionsTable.amount,
      date: transactionsTable.date,
      categoryName: categoriesTable.name,
      categoryColor: categoriesTable.color,
    })
    .from(transactionsTable)
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(and(
      gte(transactionsTable.date, sinceStr),
      sql`${transactionsTable.amount} > 0`, // expenses only
    ))
    .orderBy(transactionsTable.merchantName, transactionsTable.date);

  // Group by merchant + approximate amount (within 10%)
  type Group = { merchantName: string; amounts: number[]; dates: string[]; categoryName: string | null; categoryColor: string | null };
  const groups = new Map<string, Group>();

  for (const row of rows) {
    const amount = parseFloat(row.amount);
    // Key: merchant + amount bucket (rounded to nearest 5%)
    const bucket = Math.round(amount / (Math.max(amount * 0.1, 0.5))) * Math.round(Math.max(amount * 0.1, 0.5));
    const key = `${row.merchantName}::${bucket}`;

    if (!groups.has(key)) {
      groups.set(key, {
        merchantName: row.merchantName,
        amounts: [],
        dates: [],
        categoryName: row.categoryName ?? null,
        categoryColor: row.categoryColor ?? null,
      });
    }
    const g = groups.get(key)!;
    g.amounts.push(amount);
    g.dates.push(row.date);
  }

  const recurring = [];

  for (const g of groups.values()) {
    if (g.dates.length < 2) continue;

    // Sort dates
    g.dates.sort();
    const last = g.dates[g.dates.length - 1];

    // Check if last occurrence is within 45 days
    const daysSinceLast = (Date.now() - new Date(last).getTime()) / 86400000;
    if (daysSinceLast > 45) continue;

    // Calculate average days between occurrences
    const gaps: number[] = [];
    for (let i = 1; i < g.dates.length; i++) {
      const gap = (new Date(g.dates[i]).getTime() - new Date(g.dates[i - 1]).getTime()) / 86400000;
      gaps.push(gap);
    }
    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;

    let frequency = "";
    if (avgGap <= 9) frequency = "weekly";
    else if (avgGap <= 20) frequency = "biweekly";
    else if (avgGap <= 45) frequency = "monthly";
    else if (avgGap <= 100) frequency = "quarterly";
    else frequency = "yearly";

    const avgAmount = g.amounts.reduce((a, b) => a + b, 0) / g.amounts.length;

    recurring.push({
      merchantName: g.merchantName,
      amount: Math.round(avgAmount * 100) / 100,
      frequency,
      lastDate: last,
      count: g.dates.length,
      categoryName: g.categoryName,
      categoryColor: g.categoryColor,
    });
  }

  // Sort by most expensive monthly cost
  recurring.sort((a, b) => {
    const toMonthly = (r: typeof a) => {
      const m: Record<string, number> = { weekly: 4.33, biweekly: 2.17, monthly: 1, quarterly: 0.33, yearly: 0.083 };
      return r.amount * (m[r.frequency] ?? 1);
    };
    return toMonthly(b) - toMonthly(a);
  });

  res.json(recurring.slice(0, 20));
});

// --- Update single transaction ---
router.patch("/transactions/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateTransactionParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateTransactionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const body = req.body as Record<string, unknown>;

  const updates: Record<string, unknown> = {};
  if (parsed.data.type !== undefined) updates.type = parsed.data.type;
  if (parsed.data.categoryId !== undefined) updates.categoryId = parsed.data.categoryId;
  if (parsed.data.note !== undefined) updates.note = parsed.data.note;
  if ("entityId" in body) updates.entityId = body.entityId ?? null;
  if ("taxDeductible" in body) updates.taxDeductible = Boolean(body.taxDeductible);

  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }

  const [updated] = await db
    .update(transactionsTable)
    .set(updates)
    .where(eq(transactionsTable.id, params.data.id))
    .returning();

  if (!updated) { res.status(404).json({ error: "Transaction not found" }); return; }

  const [row] = await db
    .select(txSelect())
    .from(transactionsTable)
    .leftJoin(accountsTable, eq(transactionsTable.accountId, accountsTable.id))
    .leftJoin(plaidItemsTable, eq(accountsTable.plaidItemId, plaidItemsTable.id))
    .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
    .where(eq(transactionsTable.id, params.data.id));

  res.json(UpdateTransactionResponse.parse(mapTx(row)));
});

export default router;
