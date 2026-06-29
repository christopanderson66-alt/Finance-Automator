# FinanceTracker

A full-stack home & business finance tracker with Plaid bank account sync, transaction classification, budget management, and financial reports.

## Run & Operate

- `PORT=8080 pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `PORT=19051 BASE_PATH=/ pnpm --filter @workspace/finance-tracker run dev` — run the frontend (port 19051)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Optional env: `PLAID_CLIENT_ID`, `PLAID_SECRET` — Plaid API credentials (app runs in degraded mode without them)
- Optional env: `PLAID_ENV` — defaults to "sandbox"

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5, pino logging
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite, Wouter (routing), Recharts (charts), react-plaid-link, shadcn/ui, Tailwind CSS v4
- Theme: Dark navy — forced dark via `className="dark"` on root layout div

## Where things live

- `lib/db/src/schema/` — DB schema (plaid-items, accounts, categories, transactions, budgets)
- `lib/api-spec/` — OpenAPI YAML spec (source of truth for API contract)
- `lib/api-zod/src/generated/api.ts` — Zod schemas generated from OpenAPI
- `lib/api-client-react/src/generated/api.ts` — React Query hooks generated from OpenAPI
- `artifacts/api-server/src/routes/` — Backend route handlers (plaid, accounts, transactions, categories, budgets, dashboard, reports)
- `artifacts/api-server/src/lib/plaid.ts` — Plaid client (guarded by isPlaidConfigured)
- `artifacts/finance-tracker/src/pages/` — All 6 frontend pages
- `artifacts/finance-tracker/src/App.tsx` — App shell, sidebar, mobile nav, routing

## Architecture decisions

- Plaid is read-only: we never store user bank credentials; only access tokens (encrypted by Plaid)
- Transactions use `amount` sign convention: negative = income/credit, positive = expense/debit (matches Plaid's convention)
- All API endpoints use Zod schemas from `@workspace/api-zod` for input/output validation
- `type` field on transactions is home/business/uncategorized (user-classified)
- Dashboard summary uses SQL aggregates; reports loop month-by-month for the last N months
- The API server workflow is managed by the artifact system (`artifacts/api-server: API Server`); PORT is injected automatically

## Product

- Dashboard: monthly financial overview with summary cards, spending donut chart, budget status bars, recent transactions; Home/Business/All filter
- Accounts: connect bank accounts via Plaid Link (OAuth); view balances per account; sync/disconnect
- Transactions: paginated filterable list; click any row to edit type (home/business) and category
- Budgets: monthly/weekly/yearly budgets per category; color-coded progress bars (green/amber/red)
- Reports: 6-month income vs expenses bar chart + spending breakdown pie; Home/Business/All filter
- Settings: manage custom categories with color picker; Plaid info section

## Gotchas

- Workflows: The artifact-managed workflows (`artifacts/api-server: API Server`, `Finance Tracker`) are the correct ones to use. Do not create conflicting manual workflows for these services.
- PORT env var must be passed to both services — the artifact system injects it automatically for the artifact-managed workflows
- After code changes to `api-server`, restart `artifacts/api-server: API Server` workflow
- `pnpm --filter @workspace/db run push` to push schema changes; use `push-force` if there are column conflicts
- Run `pnpm --filter @workspace/api-spec run codegen` after changing the OpenAPI spec

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
