---
name: Plaid integration pattern
description: How Plaid is set up in this project — guard, env, token storage.
---

- `artifacts/api-server/src/lib/plaid.ts` exports `plaidClient` and `isPlaidConfigured`
- `isPlaidConfigured` is false when PLAID_CLIENT_ID or PLAID_SECRET is missing — routes return 503
- Default env: `PLAID_ENV=sandbox` (set via process.env fallback, not required)
- Access tokens stored in `plaid_items` table (never the user's bank credentials)
- Plaid amount sign: negative = credit/income, positive = debit/expense — matches Plaid's API convention

**Why:** The app is fully functional without Plaid keys — all non-Plaid routes (categories, budgets, reports, dashboard) work normally. Plaid routes simply 503 until keys are provided.
