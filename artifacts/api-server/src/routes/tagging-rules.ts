import { Router, type IRouter } from "express";
import { db, taggingRulesTable, transactionsTable, categoriesTable, entitiesTable } from "@workspace/db";
import { eq, ilike, and } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

async function applyRule(rule: typeof taggingRulesTable.$inferSelect) {
  if (!rule.enabled) return 0;
  const conditions = [ilike(transactionsTable.merchantName, `%${rule.merchantPattern}%`)];
  const updates: Record<string, unknown> = {};
  if (rule.categoryId != null) updates.categoryId = rule.categoryId;
  if (rule.entityId != null) updates.entityId = rule.entityId;
  if (rule.txType != null) updates.type = rule.txType;
  updates.taxDeductible = rule.taxDeductible;
  if (Object.keys(updates).length === 0) return 0;
  const result = await db.update(transactionsTable).set(updates).where(and(...conditions));
  return (result as unknown as { rowCount: number }).rowCount ?? 0;
}

router.get("/tagging-rules", async (req, res): Promise<void> => {
  const rules = await db
    .select({
      id: taggingRulesTable.id,
      merchantPattern: taggingRulesTable.merchantPattern,
      categoryId: taggingRulesTable.categoryId,
      categoryName: categoriesTable.name,
      categoryColor: categoriesTable.color,
      entityId: taggingRulesTable.entityId,
      entityName: entitiesTable.name,
      txType: taggingRulesTable.txType,
      taxDeductible: taggingRulesTable.taxDeductible,
      enabled: taggingRulesTable.enabled,
      createdAt: taggingRulesTable.createdAt,
    })
    .from(taggingRulesTable)
    .leftJoin(categoriesTable, eq(taggingRulesTable.categoryId, categoriesTable.id))
    .leftJoin(entitiesTable, eq(taggingRulesTable.entityId, entitiesTable.id))
    .orderBy(taggingRulesTable.createdAt);
  res.json(rules);
});

router.post("/tagging-rules", requireAdmin, async (req, res): Promise<void> => {
  const { merchantPattern, categoryId, entityId, txType, taxDeductible, applyRetroactively } = req.body as {
    merchantPattern: string;
    categoryId?: number | null;
    entityId?: number | null;
    txType?: string | null;
    taxDeductible?: boolean;
    applyRetroactively?: boolean;
  };

  if (!merchantPattern?.trim()) {
    res.status(400).json({ error: "merchantPattern is required" });
    return;
  }

  const [rule] = await db
    .insert(taggingRulesTable)
    .values({
      merchantPattern: merchantPattern.trim(),
      categoryId: categoryId ?? null,
      entityId: entityId ?? null,
      txType: txType ?? null,
      taxDeductible: taxDeductible ?? false,
      enabled: true,
    })
    .returning();

  let applied = 0;
  if (applyRetroactively && rule) {
    applied = await applyRule(rule);
  }

  res.status(201).json({ rule, applied });
});

router.patch("/tagging-rules/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { merchantPattern, categoryId, entityId, txType, taxDeductible, enabled, applyRetroactively } = req.body as {
    merchantPattern?: string;
    categoryId?: number | null;
    entityId?: number | null;
    txType?: string | null;
    taxDeductible?: boolean;
    enabled?: boolean;
    applyRetroactively?: boolean;
  };

  const updates: Record<string, unknown> = {};
  if (merchantPattern !== undefined) updates.merchantPattern = merchantPattern.trim();
  if (categoryId !== undefined) updates.categoryId = categoryId;
  if (entityId !== undefined) updates.entityId = entityId;
  if (txType !== undefined) updates.txType = txType;
  if (taxDeductible !== undefined) updates.taxDeductible = taxDeductible;
  if (enabled !== undefined) updates.enabled = enabled;

  const [rule] = await db
    .update(taggingRulesTable)
    .set(updates)
    .where(eq(taggingRulesTable.id, id))
    .returning();

  if (!rule) { res.status(404).json({ error: "Not found" }); return; }

  let applied = 0;
  if (applyRetroactively) applied = await applyRule(rule);

  res.json({ rule, applied });
});

router.delete("/tagging-rules/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(taggingRulesTable).where(eq(taggingRulesTable.id, id));
  res.json({ ok: true });
});

router.post("/tagging-rules/apply-all", requireAdmin, async (req, res): Promise<void> => {
  const rules = await db.select().from(taggingRulesTable).where(eq(taggingRulesTable.enabled, true));
  let total = 0;
  for (const rule of rules) {
    total += await applyRule(rule);
  }
  res.json({ applied: total, rules: rules.length });
});

export default router;
