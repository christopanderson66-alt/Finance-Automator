import { Router, type IRouter } from "express";
import { db, budgetsTable, categoriesTable, transactionsTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import {
  ListBudgetsResponse,
  CreateBudgetBody,
  CreateBudgetResponse,
  UpdateBudgetParams,
  UpdateBudgetBody,
  UpdateBudgetResponse,
  DeleteBudgetParams,
  DeleteBudgetResponse,
  GetBudgetStatusQueryParams,
  GetBudgetStatusResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/budgets", async (_req, res): Promise<void> => {
  const budgets = await db
    .select({
      id: budgetsTable.id,
      categoryId: budgetsTable.categoryId,
      categoryName: categoriesTable.name,
      amount: budgetsTable.amount,
      period: budgetsTable.period,
      startDate: budgetsTable.startDate,
      type: budgetsTable.type,
    })
    .from(budgetsTable)
    .innerJoin(categoriesTable, eq(budgetsTable.categoryId, categoriesTable.id))
    .orderBy(categoriesTable.name);

  const mapped = budgets.map((b) => ({
    ...b,
    amount: parseFloat(b.amount),
    type: b.type ?? null,
  }));

  res.json(ListBudgetsResponse.parse(mapped));
});

router.get("/budgets/status", async (req, res): Promise<void> => {
  const query = GetBudgetStatusQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const monthStr = query.data.month ?? new Date().toISOString().slice(0, 7);
  const [year, month] = monthStr.split("-").map(Number);
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0).toISOString().split("T")[0];

  const budgets = await db
    .select({
      id: budgetsTable.id,
      categoryId: budgetsTable.categoryId,
      categoryName: categoriesTable.name,
      categoryColor: categoriesTable.color,
      amount: budgetsTable.amount,
      period: budgetsTable.period,
      type: budgetsTable.type,
      rolloverEnabled: budgetsTable.rolloverEnabled,
    })
    .from(budgetsTable)
    .innerJoin(categoriesTable, eq(budgetsTable.categoryId, categoriesTable.id));

  // Prior month range for rollover calculation
  const priorMonth = month - 1 <= 0 ? 12 : month - 1;
  const priorYear = month - 1 <= 0 ? year - 1 : year;
  const priorStart = `${priorYear}-${String(priorMonth).padStart(2, "0")}-01`;
  const priorEnd = new Date(priorYear, priorMonth, 0).toISOString().split("T")[0];

  const results = await Promise.all(
    budgets.map(async (b) => {
      const conditions = [
        eq(transactionsTable.categoryId, b.categoryId),
        gte(transactionsTable.date, startDate),
        lte(transactionsTable.date, endDate),
      ];
      if (b.type) conditions.push(eq(transactionsTable.type, b.type));

      const [row] = await db
        .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
        .from(transactionsTable)
        .where(and(...conditions));

      // Compute rollover from prior month if enabled
      let rolloverAmount = 0;
      if (b.rolloverEnabled === "true" && b.period === "monthly") {
        const priorConds = [
          eq(transactionsTable.categoryId, b.categoryId),
          gte(transactionsTable.date, priorStart),
          lte(transactionsTable.date, priorEnd),
        ];
        if (b.type) priorConds.push(eq(transactionsTable.type, b.type));
        const [priorRow] = await db
          .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
          .from(transactionsTable)
          .where(and(...priorConds));
        const priorSpent = Math.abs(parseFloat(priorRow?.total ?? "0"));
        const priorAmount = parseFloat(b.amount);
        rolloverAmount = Math.max(0, priorAmount - priorSpent);
      }

      const spent = Math.abs(parseFloat(row?.total ?? "0"));
      const amount = parseFloat(b.amount);
      const effectiveAmount = amount + rolloverAmount;
      const remaining = Math.max(0, effectiveAmount - spent);
      const percentUsed = effectiveAmount > 0 ? Math.round((spent / effectiveAmount) * 100) : 0;

      return {
        id: b.id,
        categoryId: b.categoryId,
        categoryName: b.categoryName,
        categoryColor: b.categoryColor,
        amount,
        period: b.period,
        spent,
        remaining,
        percentUsed,
        type: b.type ?? null,
        rolloverEnabled: b.rolloverEnabled === "true",
        rolloverAmount,
        effectiveAmount,
      };
    })
  );

  res.json(GetBudgetStatusResponse.parse(results));
});

router.post("/budgets", async (req, res): Promise<void> => {
  const parsed = CreateBudgetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [budget] = await db
    .insert(budgetsTable)
    .values({
      categoryId: parsed.data.categoryId,
      amount: parsed.data.amount.toString(),
      period: parsed.data.period,
      startDate: parsed.data.startDate,
      type: parsed.data.type ?? null,
    })
    .returning();

  const [category] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, budget.categoryId));

  res.status(201).json(CreateBudgetResponse.parse({
    id: budget.id,
    categoryId: budget.categoryId,
    categoryName: category?.name ?? "",
    amount: parseFloat(budget.amount),
    period: budget.period,
    startDate: budget.startDate,
    type: budget.type ?? null,
  }));
});

router.patch("/budgets/:id/rollover", async (req, res): Promise<void> => {
  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id, 10);
  const { enabled } = req.body as { enabled: boolean };
  const [updated] = await db
    .update(budgetsTable)
    .set({ rolloverEnabled: enabled ? "true" : "false" })
    .where(eq(budgetsTable.id, id))
    .returning();
  res.json({ id: updated.id, rolloverEnabled: updated.rolloverEnabled === "true" });
});

router.patch("/budgets/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateBudgetParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateBudgetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.amount !== undefined) updates.amount = parsed.data.amount.toString();
  if (parsed.data.period !== undefined) updates.period = parsed.data.period;
  if (parsed.data.startDate !== undefined) updates.startDate = parsed.data.startDate;
  if (parsed.data.type !== undefined) updates.type = parsed.data.type;

  const [budget] = await db
    .update(budgetsTable)
    .set(updates)
    .where(eq(budgetsTable.id, params.data.id))
    .returning();

  if (!budget) {
    res.status(404).json({ error: "Budget not found" });
    return;
  }

  const [category] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, budget.categoryId));

  res.json(UpdateBudgetResponse.parse({
    id: budget.id,
    categoryId: budget.categoryId,
    categoryName: category?.name ?? "",
    amount: parseFloat(budget.amount),
    period: budget.period,
    startDate: budget.startDate,
    type: budget.type ?? null,
  }));
});

router.delete("/budgets/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteBudgetParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(budgetsTable)
    .where(eq(budgetsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Budget not found" });
    return;
  }

  res.json(DeleteBudgetResponse.parse({ success: true }));
});

export default router;
