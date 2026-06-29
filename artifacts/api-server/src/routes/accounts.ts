import { Router, type IRouter } from "express";
import { db, accountsTable, plaidItemsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { plaidClient, isPlaidConfigured } from "../lib/plaid";
import {
  DeleteAccountParams,
  DeleteAccountResponse,
  ListAccountsResponse,
  SyncAccountParams,
  SyncAccountResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/accounts", async (_req, res): Promise<void> => {
  const accounts = await db
    .select({
      id: accountsTable.id,
      plaidItemId: accountsTable.plaidItemId,
      institutionName: plaidItemsTable.institutionName,
      accountName: accountsTable.accountName,
      accountType: accountsTable.accountType,
      mask: accountsTable.mask,
      currentBalance: accountsTable.currentBalance,
      availableBalance: accountsTable.availableBalance,
      isActive: accountsTable.isActive,
      lastSynced: accountsTable.lastSynced,
    })
    .from(accountsTable)
    .innerJoin(plaidItemsTable, eq(accountsTable.plaidItemId, plaidItemsTable.id))
    .where(eq(accountsTable.isActive, true))
    .orderBy(plaidItemsTable.institutionName);

  const mapped = accounts.map((a) => ({
    ...a,
    currentBalance: a.currentBalance ? parseFloat(a.currentBalance) : null,
    availableBalance: a.availableBalance ? parseFloat(a.availableBalance) : null,
    lastSynced: a.lastSynced ? a.lastSynced.toISOString() : null,
  }));

  res.json(ListAccountsResponse.parse(mapped));
});

router.delete("/accounts/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteAccountParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [account] = await db
    .select()
    .from(accountsTable)
    .where(eq(accountsTable.id, params.data.id));

  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  await db.delete(transactionsTable).where(eq(transactionsTable.accountId, params.data.id));
  await db.delete(accountsTable).where(eq(accountsTable.id, params.data.id));

  const remaining = await db
    .select()
    .from(accountsTable)
    .where(eq(accountsTable.plaidItemId, account.plaidItemId));

  if (remaining.length === 0 && isPlaidConfigured) {
    const [item] = await db.select().from(plaidItemsTable).where(eq(plaidItemsTable.id, account.plaidItemId));
    if (item) {
      try {
        await plaidClient.itemRemove({ access_token: item.accessToken });
      } catch (_e) {
        // Best effort
      }
      await db.delete(plaidItemsTable).where(eq(plaidItemsTable.id, item.id));
    }
  }

  res.json(DeleteAccountResponse.parse({ success: true }));
});

router.post("/accounts/:id/sync", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = SyncAccountParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  if (!isPlaidConfigured) {
    res.status(503).json({ error: "Plaid not configured" });
    return;
  }

  const [account] = await db
    .select()
    .from(accountsTable)
    .where(eq(accountsTable.id, params.data.id));

  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  const [item] = await db
    .select()
    .from(plaidItemsTable)
    .where(eq(plaidItemsTable.id, account.plaidItemId));

  if (!item) {
    res.status(404).json({ error: "Plaid item not found" });
    return;
  }

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const txResponse = await plaidClient.transactionsGet({
    access_token: item.accessToken,
    start_date: startDate,
    end_date: endDate,
    options: { account_ids: [account.plaidAccountId] },
  });

  let newCount = 0;
  for (const tx of txResponse.data.transactions) {
    const inserted = await db
      .insert(transactionsTable)
      .values({
        accountId: account.id,
        plaidTransactionId: tx.transaction_id,
        merchantName: tx.merchant_name ?? tx.name ?? "Unknown",
        amount: tx.amount.toString(),
        date: tx.date,
        type: "uncategorized",
        isoCurrencyCode: tx.iso_currency_code ?? "USD",
        pending: tx.pending,
        plaidCategory: tx.personal_finance_category?.primary ?? null,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) newCount++;
  }

  await db.update(accountsTable).set({ lastSynced: new Date() }).where(eq(accountsTable.id, params.data.id));

  req.log.info({ newCount }, "Account synced");
  res.json(SyncAccountResponse.parse({ success: true, newTransactions: newCount }));
});

export default router;
