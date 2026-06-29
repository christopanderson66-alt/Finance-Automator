---
name: FinanceTracker workflows
description: The artifact-managed workflows are canonical; manual duplicates conflict with them.
---

The artifact system creates its own workflows for each service:
- `artifacts/api-server: API Server` — runs on port 8080, PORT injected automatically
- `Finance Tracker` — runs on port 19051, PORT=19051 BASE_PATH=/ must be in command

**Why:** When a manual workflow was created for the API server (without PORT), the first attempt caused a stale process on port 8080. The second attempt then failed with EADDRINUSE. The artifact-managed `artifacts/api-server: API Server` was already running the whole time — it just needed a restart to pick up new code.

**How to apply:** After code changes, restart `artifacts/api-server: API Server` (not a custom workflow). Never create a workflow named `API Server` — it conflicts. Use `restartWorkflow({ workflowName: "artifacts/api-server: API Server" })`.
