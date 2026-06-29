import { Router, type IRouter } from "express";
import { db, netWorthEntriesTable, entitiesTable, accountsTable, retirementAccountsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/net-worth/entries", async (req, res): Promise<void> => {
  const rows = await db
    .select({
      id: netWorthEntriesTable.id,
      entryDate: netWorthEntriesTable.entryDate,
      entryType: netWorthEntriesTable.entryType,
      category: netWorthEntriesTable.category,
      name: netWorthEntriesTable.name,
      value: netWorthEntriesTable.value,
      entityId: netWorthEntriesTable.entityId,
      entityName: entitiesTable.name,
      notes: netWorthEntriesTable.notes,
      createdAt: netWorthEntriesTable.createdAt,
    })
    .from(netWorthEntriesTable)
    .leftJoin(entitiesTable, eq(netWorthEntriesTable.entityId, entitiesTable.id))
    .orderBy(desc(netWorthEntriesTable.entryDate), desc(netWorthEntriesTable.createdAt));

  const entries = rows.map((r) => ({ ...r, value: parseFloat(r.value) }));
  res.json(entries);
});

router.get("/net-worth/summary", async (req, res): Promise<void> => {
  const rows = await db
    .select({
      entryType: netWorthEntriesTable.entryType,
      totalValue: sql<string>`sum(${netWorthEntriesTable.value})`,
    })
    .from(netWorthEntriesTable)
    .groupBy(netWorthEntriesTable.entryType);

  const totalAssets = parseFloat(rows.find((r) => r.entryType === "asset")?.totalValue ?? "0");
  const totalLiabilities = parseFloat(rows.find((r) => r.entryType === "liability")?.totalValue ?? "0");
  const netWorth = totalAssets - totalLiabilities;

  const history = await db
    .select({
      month: sql<string>`to_char(${netWorthEntriesTable.entryDate}::date, 'YYYY-MM')`,
      assets: sql<string>`sum(case when ${netWorthEntriesTable.entryType} = 'asset' then ${netWorthEntriesTable.value} else 0 end)`,
      liabilities: sql<string>`sum(case when ${netWorthEntriesTable.entryType} = 'liability' then ${netWorthEntriesTable.value} else 0 end)`,
    })
    .from(netWorthEntriesTable)
    .groupBy(sql`to_char(${netWorthEntriesTable.entryDate}::date, 'YYYY-MM')`)
    .orderBy(sql`to_char(${netWorthEntriesTable.entryDate}::date, 'YYYY-MM')`);

  res.json({
    totalAssets,
    totalLiabilities,
    netWorth,
    history: history.map((h) => ({
      month: h.month,
      assets: parseFloat(h.assets ?? "0"),
      liabilities: parseFloat(h.liabilities ?? "0"),
      netWorth: parseFloat(h.assets ?? "0") - parseFloat(h.liabilities ?? "0"),
    })),
  });
});

router.post("/net-worth/entries", async (req, res): Promise<void> => {
  const { entryDate, entryType, category, name, value, entityId, notes } = req.body as {
    entryDate: string;
    entryType: string;
    category: string;
    name: string;
    value: number;
    entityId?: number | null;
    notes?: string | null;
  };

  if (!entryDate || !entryType || !category || !name || value == null) {
    res.status(400).json({ error: "entryDate, entryType, category, name, value required" });
    return;
  }

  const [entry] = await db
    .insert(netWorthEntriesTable)
    .values({ entryDate, entryType, category, name, value: String(value), entityId: entityId ?? null, notes: notes ?? null })
    .returning();
  res.status(201).json({ ...entry, value: parseFloat(entry.value) });
});

router.patch("/net-worth/entries/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { entryDate, entryType, category, name, value, entityId, notes } = req.body as Record<string, unknown>;

  const updates: Record<string, unknown> = {};
  if (entryDate !== undefined) updates.entryDate = entryDate;
  if (entryType !== undefined) updates.entryType = entryType;
  if (category !== undefined) updates.category = category;
  if (name !== undefined) updates.name = name;
  if (value !== undefined) updates.value = String(value);
  if (entityId !== undefined) updates.entityId = entityId;
  if (notes !== undefined) updates.notes = notes;

  const [entry] = await db.update(netWorthEntriesTable).set(updates).where(eq(netWorthEntriesTable.id, id)).returning();
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...entry, value: parseFloat(entry.value) });
});

router.delete("/net-worth/entries/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(netWorthEntriesTable).where(eq(netWorthEntriesTable.id, id));
  res.json({ ok: true });
});

// Auto-snapshot: pull Plaid account balances + retirement accounts and create NW entries
router.post("/net-worth/auto-snapshot", async (req, res): Promise<void> => {
  const today = new Date().toISOString().slice(0, 10);

  const plaidAccounts = await db.select().from(accountsTable);
  const retAccounts = await db.select().from(retirementAccountsTable);

  const created: unknown[] = [];

  for (const acct of plaidAccounts) {
    const balance = parseFloat(String(acct.currentBalance ?? "0"));
    if (balance === 0) continue;
    const entryType = balance >= 0 ? "asset" : "liability";
    const subtype = acct.subtype ?? acct.type ?? "checking";
    const category = subtype.includes("credit") || subtype.includes("loan") ? "credit_card" :
      subtype.includes("investment") || subtype.includes("brokerage") ? "investment" :
      subtype.includes("savings") ? "savings" : "checking";

    const [entry] = await db.insert(netWorthEntriesTable).values({
      entryDate: today,
      entryType,
      category,
      name: acct.name ?? "Bank Account",
      value: String(Math.abs(balance)),
      entityId: null,
      notes: `Auto-snapshot from Plaid`,
    }).returning();
    created.push({ ...entry, value: parseFloat(entry.value) });
  }

  for (const acct of retAccounts) {
    const balance = parseFloat(acct.currentBalance);
    if (balance === 0) continue;
    const [entry] = await db.insert(netWorthEntriesTable).values({
      entryDate: today,
      entryType: "asset",
      category: "retirement_account",
      name: acct.accountName,
      value: String(balance),
      entityId: null,
      notes: `Auto-snapshot — ${acct.accountType}`,
    }).returning();
    created.push({ ...entry, value: parseFloat(entry.value) });
  }

  res.status(201).json({ created: created.length, entries: created });
});

export default router;
