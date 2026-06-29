import { Router, type IRouter } from "express";
import { db, categoriesTable, transactionsTable, budgetsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListCategoriesResponse,
  CreateCategoryBody,
  CreateCategoryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/categories", async (_req, res): Promise<void> => {
  const categories = await db.select().from(categoriesTable).orderBy(categoriesTable.name);
  res.json(ListCategoriesResponse.parse(categories));
});

router.post("/categories", async (req, res): Promise<void> => {
  const parsed = CreateCategoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [category] = await db
    .insert(categoriesTable)
    .values({ ...parsed.data, isDefault: false })
    .returning();

  res.status(201).json(CreateCategoryResponse.parse(category));
});

router.patch("/categories/:id", async (req, res): Promise<void> => {
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { name, color, icon } = req.body as { name?: string; color?: string; icon?: string };
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name.trim();
  if (color !== undefined) updates.color = color;
  if (icon !== undefined) updates.icon = icon;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }

  const [updated] = await db
    .update(categoriesTable)
    .set(updates)
    .where(eq(categoriesTable.id, id))
    .returning();

  if (!updated) { res.status(404).json({ error: "Category not found" }); return; }

  res.json(updated);
});

router.delete("/categories/:id", async (req, res): Promise<void> => {
  const id = parseInt((req.params as { id: string }).id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, id));
  if (!cat) { res.status(404).json({ error: "Category not found" }); return; }
  if (cat.isDefault) { res.status(400).json({ error: "Default categories cannot be deleted" }); return; }

  // Clear this category from transactions and budgets before deleting
  await db.update(transactionsTable).set({ categoryId: null }).where(eq(transactionsTable.categoryId, id));
  await db.delete(budgetsTable).where(eq(budgetsTable.categoryId, id));
  await db.delete(categoriesTable).where(eq(categoriesTable.id, id));

  res.json({ success: true });
});

export default router;
