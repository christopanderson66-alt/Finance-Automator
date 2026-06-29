import { Router, type IRouter } from "express";
import { CountryCode, Products } from "plaid";
import { db, plaidItemsTable, accountsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { plaidClient, isPlaidConfigured } from "../lib/plaid";
import {
  ExchangePublicTokenBody,
  ExchangePublicTokenResponse,
  CreateLinkTokenResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/plaid/link-token", async (req, res): Promise<void> => {
  if (!isPlaidConfigured) {
    res.status(503).json({ error: "Plaid is not configured. Please set PLAID_CLIENT_ID and PLAID_SECRET." });
    return;
  }

  const response = await plaidClient.linkTokenCreate({
    user: { client_user_id: "default-user" },
    client_name: "Finance Tracker",
    products: [Products.Transactions],
    country_codes: [CountryCode.Us],
    language: "en",
  });

  res.json(CreateLinkTokenResponse.parse({ linkToken: response.data.link_token }));
});

router.post("/plaid/exchange-token", async (req, res): Promise<void> => {
  if (!isPlaidConfigured) {
    res.status(503).json({ error: "Plaid is not configured." });
    return;
  }

  const parsed = ExchangePublicTokenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { publicToken, institutionId, institutionName } = parsed.data;

  const exchangeResponse = await plaidClient.itemPublicTokenExchange({ public_token: publicToken });
  const { access_token: accessToken, item_id: itemId } = exchangeResponse.data;

  const [plaidItem] = await db
    .insert(plaidItemsTable)
    .values({ accessToken, itemId, institutionId: institutionId ?? null, institutionName })
    .returning();

  const accountsResponse = await plaidClient.accountsGet({ access_token: accessToken });
  const accounts = accountsResponse.data.accounts;

  for (const acct of accounts) {
    await db
      .insert(accountsTable)
      .values({
        plaidItemId: plaidItem.id,
        plaidAccountId: acct.account_id,
        accountName: acct.name,
        accountType: acct.type,
        accountSubtype: acct.subtype ?? null,
        mask: acct.mask ?? null,
        currentBalance: acct.balances.current?.toString() ?? null,
        availableBalance: acct.balances.available?.toString() ?? null,
        isoCurrencyCode: acct.balances.iso_currency_code ?? "USD",
        isActive: true,
        lastSynced: new Date(),
      })
      .onConflictDoNothing();
  }

  req.log.info({ itemId, accountCount: accounts.length }, "Plaid item exchanged");
  res.json(ExchangePublicTokenResponse.parse({ success: true, accountCount: accounts.length }));
});

export default router;
