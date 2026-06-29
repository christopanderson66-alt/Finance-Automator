import { Configuration, PlaidApi, PlaidEnvironments } from "plaid";
import { logger } from "./logger";

const plaidEnv = process.env.PLAID_ENV ?? "sandbox";
const clientId = process.env.PLAID_CLIENT_ID;
const secret = process.env.PLAID_SECRET;

if (!clientId || !secret) {
  logger.warn("PLAID_CLIENT_ID or PLAID_SECRET not set — Plaid features will be unavailable");
}

const configuration = new Configuration({
  basePath: PlaidEnvironments[plaidEnv as keyof typeof PlaidEnvironments] ?? PlaidEnvironments.sandbox,
  baseOptions: {
    headers: {
      "PLAID-CLIENT-ID": clientId ?? "",
      "PLAID-SECRET": secret ?? "",
    },
  },
});

export const plaidClient = new PlaidApi(configuration);
export const isPlaidConfigured = !!(clientId && secret);
