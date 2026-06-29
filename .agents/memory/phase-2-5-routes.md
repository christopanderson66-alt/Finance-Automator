---
name: Phase 2-5 routes pattern
description: Patterns for the new feature routes (net-worth, retirement, goals, mileage, tagging-rules, pl-report, budget-intelligence, users) that aren't in the OpenAPI spec.
---

## New page fetch pattern
Pages outside the OpenAPI spec use direct `fetch()` with `credentials: "include"` rather than generated React Query hooks. `BASE = import.meta.env.BASE_URL.replace(/\/$/, "")`.

## Transaction editSheet — entityId + taxDeductible
The generated `useUpdateTransaction` hook only handles `type`, `categoryId`, `note`. For `entityId` and `taxDeductible`, call the generated mutate first, then make a raw `fetch` PATCH with all fields (including the extra ones) in the `onSuccess` callback. The backend PATCH `/transactions/:id` now accepts `entityId` and `taxDeductible` via raw body inspection (`"entityId" in body`).

**Why:** Generated Zod schema from OpenAPI doesn't include the new fields. Rather than regenerating or hacking the spec, the backend accepts extra fields gracefully and the frontend sends a second PATCH.

## Budget intelligence endpoints
- `GET /api/budget-intelligence/velocity` — spending velocity per category vs monthly budget, status: ok/warning/over
- `GET /api/budget-intelligence/forecast` — 90-day cash flow forecast using avg of last 90 days, returns weeklyForecast array for charting

Uses SQL aggregates directly (not Drizzle ORM `.with()` relations) for performance on large transaction sets.

## Role-based nav
Nav items with `roles: ["admin"]` are hidden from spouse accounts. Spouse sees: Dashboard, Accounts, Transactions, Budgets, Reports, Subscriptions, Loans, Net Worth, Retirement, Savings Goals, Settings.
