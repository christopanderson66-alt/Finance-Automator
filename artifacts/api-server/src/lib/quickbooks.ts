import { logger } from "./logger";
import { db, appSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const CLIENT_ID = process.env["QUICKBOOKS_CLIENT_ID"];
const CLIENT_SECRET = process.env["QUICKBOOKS_CLIENT_SECRET"];
export const QB_ENV = (process.env["QUICKBOOKS_ENV"] ?? "sandbox") as "sandbox" | "production";

export const isQBConfigured = Boolean(CLIENT_ID && CLIENT_SECRET);

const API_BASE =
  QB_ENV === "production"
    ? "https://quickbooks.api.intuit.com"
    : "https://sandbox-quickbooks.api.intuit.com";

const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
const REVOKE_URL = "https://developer.api.intuit.com/v2/oauth2/tokens/revoke";
const AUTH_URL = "https://appcenter.intuit.com/connect/oauth2";
const SCOPES = "com.intuit.quickbooks.accounting";

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db
    .select({ value: appSettingsTable.value })
    .from(appSettingsTable)
    .where(eq(appSettingsTable.key, key));
  return row?.value ?? null;
}

async function setSetting(key: string, value: string | null): Promise<void> {
  await db
    .insert(appSettingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettingsTable.key, set: { value } });
}

export async function getQBStatus(): Promise<{
  connected: boolean;
  realmId: string | null;
  environment: string;
  expiresAt: string | null;
  configured: boolean;
}> {
  const realmId = await getSetting("qb_realm_id");
  const accessToken = await getSetting("qb_access_token");
  const expiresAt = await getSetting("qb_token_expires_at");
  return {
    configured: isQBConfigured,
    connected: Boolean(realmId && accessToken),
    realmId,
    environment: QB_ENV,
    expiresAt,
  };
}

export function buildAuthUrl(redirectUri: string, state: string): string {
  if (!CLIENT_ID) throw new Error("QUICKBOOKS_CLIENT_ID not set");
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    scope: SCOPES,
    redirect_uri: redirectUri,
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

function basicAuth(): string {
  return Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string,
  realmId: string,
): Promise<void> {
  const resp = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth()}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }).toString(),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`QB token exchange failed ${resp.status}: ${text}`);
  }

  const data = (await resp.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };
  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();
  await setSetting("qb_access_token", data.access_token);
  await setSetting("qb_refresh_token", data.refresh_token);
  await setSetting("qb_token_expires_at", expiresAt);
  await setSetting("qb_realm_id", realmId);
  logger.info({ realmId, env: QB_ENV }, "QB tokens stored");
}

async function getValidToken(): Promise<string> {
  const accessToken = await getSetting("qb_access_token");
  const refreshToken = await getSetting("qb_refresh_token");
  const expiresAt = await getSetting("qb_token_expires_at");

  if (!accessToken || !refreshToken) throw new Error("QuickBooks not connected");

  const expiresMs = expiresAt ? new Date(expiresAt).getTime() : 0;
  if (Date.now() > expiresMs - 5 * 60 * 1000) {
    const resp = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth()}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }).toString(),
    });
    if (!resp.ok) throw new Error("QB token refresh failed");
    const data = (await resp.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
    const newExpiry = new Date(Date.now() + data.expires_in * 1000).toISOString();
    await setSetting("qb_access_token", data.access_token);
    await setSetting("qb_refresh_token", data.refresh_token);
    await setSetting("qb_token_expires_at", newExpiry);
    return data.access_token;
  }

  return accessToken;
}

async function qbFetch(path: string, options?: RequestInit): Promise<unknown> {
  const token = await getValidToken();
  const realmId = await getSetting("qb_realm_id");
  if (!realmId) throw new Error("QB realm ID not set");
  const url = `${API_BASE}/v3/company/${realmId}${path}`;
  const resp = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`QB API ${resp.status}: ${text.slice(0, 500)}`);
  }
  return resp.json();
}

export interface QBPurchase {
  Id: string;
  TxnDate: string;
  TotalAmt: number;
  PaymentType: string;
  EntityRef?: { value: string; name: string };
  PrivateNote?: string;
}

export async function pullTransactions(
  startDate: string,
  endDate: string,
): Promise<QBPurchase[]> {
  const query = `SELECT * FROM Purchase WHERE TxnDate >= '${startDate}' AND TxnDate <= '${endDate}' MAXRESULTS 500`;
  const result = (await qbFetch(
    `/query?query=${encodeURIComponent(query)}&minorversion=65`,
  )) as { QueryResponse?: { Purchase?: QBPurchase[] } };
  return result.QueryResponse?.Purchase ?? [];
}

export async function pushPurchase(params: {
  date: string;
  amount: number;
  merchantName: string;
  memo?: string;
}): Promise<string> {
  const body = {
    TxnDate: params.date,
    TotalAmt: Math.abs(params.amount),
    PaymentType: "Cash",
    AccountRef: { value: "1" },
    PrivateNote: params.memo ?? params.merchantName,
    Line: [
      {
        Amount: Math.abs(params.amount),
        DetailType: "AccountBasedExpenseLineDetail",
        AccountBasedExpenseLineDetail: { AccountRef: { value: "1" } },
      },
    ],
  };
  const result = (await qbFetch("/purchase?minorversion=65", {
    method: "POST",
    body: JSON.stringify(body),
  })) as { Purchase?: { Id: string } };
  return result.Purchase?.Id ?? "";
}

export async function disconnectQB(): Promise<void> {
  try {
    const token = await getSetting("qb_refresh_token");
    if (token) {
      await fetch(REVOKE_URL, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token }),
      });
    }
  } catch (err) {
    logger.warn({ err }, "QB revoke failed — clearing tokens anyway");
  }
  for (const key of ["qb_access_token", "qb_refresh_token", "qb_token_expires_at", "qb_realm_id"]) {
    await setSetting(key, null);
  }
  logger.info("QB disconnected");
}
