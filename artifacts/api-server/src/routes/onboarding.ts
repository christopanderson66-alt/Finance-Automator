import { Router, type IRouter } from "express";
import {
  db,
  entitiesTable,
  accountsTable,
  usersTable,
  budgetsTable,
  retirementProfileTable,
  categoriesTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/onboarding/status", async (_req, res): Promise<void> => {
  const [entityCount] = await db.select({ n: sql<number>`count(*)::int` }).from(entitiesTable);
  const [accountCount] = await db.select({ n: sql<number>`count(*)::int` }).from(accountsTable);
  const [spouseCount] = await db.select({ n: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.role, "spouse"));
  const [budgetCount] = await db.select({ n: sql<number>`count(*)::int` }).from(budgetsTable);
  const [retirementCount] = await db.select({ n: sql<number>`count(*)::int` }).from(retirementProfileTable);
  const [categoryCount] = await db.select({ n: sql<number>`count(*)::int` }).from(categoriesTable);

  const hasEntities = (entityCount?.n ?? 0) > 0;
  const hasAccounts = (accountCount?.n ?? 0) > 0;
  const hasSpouse = (spouseCount?.n ?? 0) > 0;
  const hasBudgets = (budgetCount?.n ?? 0) > 0;
  const hasRetirementProfile = (retirementCount?.n ?? 0) > 0;
  const hasCategories = (categoryCount?.n ?? 0) > 0;

  const isComplete = hasEntities && hasAccounts && hasSpouse && hasBudgets && hasRetirementProfile;

  res.json({
    hasEntities,
    hasAccounts,
    hasSpouse,
    hasBudgets,
    hasRetirementProfile,
    hasCategories,
    isComplete,
  });
});

export default router;
