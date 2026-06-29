import { Router, type IRouter } from "express";
import {
  isQBConfigured,
  getQBStatus,
  buildAuthUrl,
  exchangeCodeForTokens,
  pullTransactions,
  pushPurchase,
  disconnectQB,
  QB_ENV,
} from "../lib/quickbooks";
import { isTelegramConfigured } from "../lib/telegram";
import { db, transactionsTable, accountsTable, appSettingsTable } from "@workspace/db";
import { eq, and, gte, lte, sql, isNotNull } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

function getRedirectUri(req: { headers: Record<string, string | string[] | undefined>; protocol: string }): string {
  const host = req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost";
  const proto = req.headers["x-forwarded-proto"] ?? req.protocol ?? "https";
  return `${proto}://${host}/api/integrations/quickbooks/callback`;
}

router.get("/integrations/status", async (_req, res): Promise<void> => {
  const qb = await getQBStatus();
  const telegramChats = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(appSettingsTable)
    .where(sql`${appSettingsTable.key} LIKE 'telegram_chat_%'`);

  res.json({
    quickbooks: qb,
    telegram: {
      configured: isTelegramConfigured,
      chatCount: telegramChats[0]?.count ?? 0,
    },
  });
});

router.get("/integrations/quickbooks/connect", (req, res): void => {
  if (!isQBConfigured) {
    res.status(400).json({ error: "QUICKBOOKS_CLIENT_ID / QUICKBOOKS_CLIENT_SECRET not set" });
    return;
  }
  const state = crypto.randomBytes(16).toString("hex");
  const redirectUri = getRedirectUri(req as Parameters<typeof getRedirectUri>[0]);
  const url = buildAuthUrl(redirectUri, state);
  res.redirect(url);
});

router.get("/integrations/quickbooks/callback", async (req, res): Promise<void> => {
  const { code, realmId, error } = req.query as Record<string, string>;
  if (error || !code || !realmId) {
    res.status(400).send(`QB auth error: ${error ?? "missing code or realmId"}`);
    return;
  }
  try {
    const redirectUri = getRedirectUri(req as Parameters<typeof getRedirectUri>[0]);
    await exchangeCodeForTokens(code, redirectUri, realmId);
    res.send(`
      <html><body style="font-family:sans-serif;text-align:center;padding:60px;background:#0f172a;color:#f8fafc">
        <h2>✅ QuickBooks Connected!</h2>
        <p>Realm ID: <code>${realmId}</code> (${QB_ENV})</p>
        <p><a href="/" style="color:#22d3ee">Back to FinanceTracker</a></p>
      </body></html>
    `);
  } catch (err) {
    res.status(500).send(`Error: ${(err as Error).message}`);
  }
});

router.delete("/integrations/quickbooks/disconnect", async (_req, res): Promise<void> => {
  await disconnectQB();
  res.json({ ok: true });
});

router.post("/integrations/quickbooks/pull", async (req, res): Promise<void> => {
  const { startDate, endDate } = req.body as { startDate?: string; endDate?: string };
  if (!startDate || !endDate) {
    res.status(400).json({ error: "startDate and endDate required" });
    return;
  }
  try {
    const purchases = await pullTransactions(startDate, endDate);
    const imported: string[] = [];
    for (const p of purchases) {
      const fakePlaidId = `qb_${p.Id}`;
      const [existing] = await db
        .select({ id: transactionsTable.id })
        .from(transactionsTable)
        .where(eq(transactionsTable.plaidTransactionId, fakePlaidId));
      if (existing) continue;

      const [firstAccount] = await db
        .select({ id: accountsTable.id })
        .from(accountsTable)
        .where(eq(accountsTable.isActive, true))
        .limit(1);
      if (!firstAccount) continue;

      await db.insert(transactionsTable).values({
        accountId: firstAccount.id,
        plaidTransactionId: fakePlaidId,
        merchantName: p.EntityRef?.name ?? p.PrivateNote ?? "QuickBooks Import",
        amount: String(p.TotalAmt),
        date: p.TxnDate,
        type: "business",
      });
      imported.push(p.Id);
    }
    res.json({ pulled: purchases.length, imported: imported.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/integrations/quickbooks/push", async (req, res): Promise<void> => {
  const { startDate, endDate } = req.body as { startDate?: string; endDate?: string };
  if (!startDate || !endDate) {
    res.status(400).json({ error: "startDate and endDate required" });
    return;
  }
  try {
    const txs = await db
      .select()
      .from(transactionsTable)
      .where(
        and(
          eq(transactionsTable.type, "business"),
          gte(transactionsTable.date, startDate),
          lte(transactionsTable.date, endDate),
          sql`${transactionsTable.amount} > 0`,
          sql`${transactionsTable.plaidTransactionId} NOT LIKE 'qb_%'`,
        ),
      );

    let pushed = 0;
    for (const tx of txs) {
      await pushPurchase({
        date: tx.date,
        amount: parseFloat(tx.amount),
        merchantName: tx.merchantName,
        memo: tx.note ?? undefined,
      });
      pushed++;
    }
    res.json({ pushed });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
