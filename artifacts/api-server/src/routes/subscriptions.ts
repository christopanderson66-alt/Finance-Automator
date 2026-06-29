import { Router, type IRouter } from "express";
import { db, subscriptionTrackingTable, transactionsTable } from "@workspace/db";
import { eq, sql, and, lte } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const CANCEL_URLS: Record<string, string> = {
  Netflix: "https://www.netflix.com/cancelplan",
  Spotify: "https://www.spotify.com/account/subscription/",
  Hulu: "https://secure.hulu.com/account/cancel",
  "Disney+": "https://www.disneyplus.com/account",
  "Disney Plus": "https://www.disneyplus.com/account",
  "Amazon Prime": "https://www.amazon.com/mc/pipelines/cancellation",
  Amazon: "https://www.amazon.com/mc/pipelines/cancellation",
  "Apple Music": "https://support.apple.com/en-us/HT202039",
  "Apple TV": "https://support.apple.com/en-us/HT202039",
  "YouTube Premium": "https://www.youtube.com/paid_memberships",
  Max: "https://www.max.com/settings",
  "HBO Max": "https://www.hbomax.com/settings",
  "Paramount+": "https://www.paramountplus.com/account/",
  Peacock: "https://www.peacocktv.com/account",
  "ESPN+": "https://plus.espn.com/account",
  ChatGPT: "https://chat.openai.com/manage-subscription",
  OpenAI: "https://platform.openai.com/account/billing",
  LinkedIn: "https://www.linkedin.com/premium/manage-subscription/",
  Dropbox: "https://www.dropbox.com/account/plan",
  Adobe: "https://account.adobe.com/plans",
  Microsoft: "https://account.microsoft.com/services/",
  Google: "https://myaccount.google.com/subscriptions",
  "Planet Fitness": "https://www.planetfitness.com/contact-us",
  Peloton: "https://members.onepeloton.com/settings/subscription",
  Duolingo: "https://www.duolingo.com/settings/subscription",
  Headspace: "https://www.headspace.com/billing",
  Calm: "https://www.calm.com/account",
  Notion: "https://www.notion.so/profile/billing",
  Slack: "https://slack.com/account/billing",
  Zoom: "https://zoom.us/billing",
  Grammarly: "https://account.grammarly.com/subscription",
  Canva: "https://www.canva.com/account/billing/",
  QuickBooks: "https://accounts.intuit.com/app/account-manager/billing",
  NordVPN: "https://my.nordaccount.com/subscriptions",
  GitHub: "https://github.com/settings/billing",
  Figma: "https://www.figma.com/settings/billing",
  "1Password": "https://my.1password.com/profile",
  Dashlane: "https://app.dashlane.com/settings/billing",
  Shopify: "https://www.shopify.com/admin/settings/plan",
  Squarespace: "https://account.squarespace.com/billing",
  Wix: "https://manage.wix.com/premium-purchase-plan/",
  Webflow: "https://webflow.com/dashboard/account/billing",
};

function findCancelUrl(merchantName: string): string | null {
  const lower = merchantName.toLowerCase();
  for (const [key, url] of Object.entries(CANCEL_URLS)) {
    if (lower.includes(key.toLowerCase())) return url;
  }
  return null;
}

router.get("/subscriptions", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(subscriptionTrackingTable)
    .orderBy(sql`${subscriptionTrackingTable.status} asc, ${subscriptionTrackingTable.estimatedMonthlyAmount} desc nulls last`);
  res.json(rows);
});

router.post("/subscriptions/sync", async (_req, res): Promise<void> => {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 45);
  const cutoffStr = cutoff.toISOString().split("T")[0];

  const rows = await db
    .select({
      merchantName: transactionsTable.merchantName,
      count: sql<number>`count(*)::int`,
      avgAmount: sql<string>`avg(${transactionsTable.amount})`,
      lastDate: sql<string>`max(${transactionsTable.date})`,
    })
    .from(transactionsTable)
    .where(and(sql`${transactionsTable.amount} > 0`))
    .groupBy(transactionsTable.merchantName)
    .having(sql`count(*) >= 2`);

  const recurring = rows.filter((r) => r.lastDate >= cutoffStr);

  let synced = 0;
  for (const r of recurring) {
    const avgMonthly = Math.abs(parseFloat(r.avgAmount));
    const cancelUrl = findCancelUrl(r.merchantName);

    const existing = await db
      .select({ status: subscriptionTrackingTable.status })
      .from(subscriptionTrackingTable)
      .where(eq(subscriptionTrackingTable.merchantName, r.merchantName));

    if (existing.length > 0) {
      await db
        .update(subscriptionTrackingTable)
        .set({
          estimatedMonthlyAmount: String(avgMonthly),
          ...(cancelUrl && !existing[0].status ? { cancelUrl } : {}),
        })
        .where(eq(subscriptionTrackingTable.merchantName, r.merchantName));
    } else {
      await db.insert(subscriptionTrackingTable).values({
        merchantName: r.merchantName,
        estimatedMonthlyAmount: String(avgMonthly),
        status: "active",
        cancelUrl: cancelUrl ?? null,
      });
      synced++;
    }
  }

  res.json({ total: recurring.length, new: synced });
});

const UpdateSubscriptionBody = z.object({
  status: z.enum(["active", "cancel_requested", "cancelled", "paused"]).optional(),
  cancelUrl: z.string().url().nullable().optional(),
  notes: z.string().nullable().optional(),
  estimatedMonthlyAmount: z.string().optional(),
});

router.patch("/subscriptions/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const body = UpdateSubscriptionBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const updates: Record<string, unknown> = { ...body.data };
  if (body.data.status === "cancelled") {
    updates.cancelledAt = new Date();
  }

  const [updated] = await db
    .update(subscriptionTrackingTable)
    .set(updates)
    .where(eq(subscriptionTrackingTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(updated);
});

router.delete("/subscriptions/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(subscriptionTrackingTable).where(eq(subscriptionTrackingTable.id, id));
  res.status(204).send();
});

export default router;
