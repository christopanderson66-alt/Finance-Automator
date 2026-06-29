import { Router, type IRouter } from "express";
import { db, entitiesTable, businessLoansTable } from "@workspace/db";
import { depreciationSchedulesTable, loanInterestLogsTable, creditCardDebtsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { computeAnnualDepreciation } from "../lib/depreciation";

const router: IRouter = Router();

// ── Depreciation routes ───────────────────────────────────────────────────────

router.get("/assets/depreciation", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const rows = await db
    .select({ asset: depreciationSchedulesTable, entity: entitiesTable })
    .from(depreciationSchedulesTable)
    .leftJoin(entitiesTable, eq(depreciationSchedulesTable.entityId, entitiesTable.id))
    .orderBy(depreciationSchedulesTable.placedInServiceDate);

  const result = rows.map(({ asset, entity }) => {
    const dep = computeAnnualDepreciation(asset, year);
    return {
      ...asset,
      entityName: entity?.name ?? null,
      entityColor: entity?.color ?? null,
      annualDeduction: dep.annual,
      accumulatedDepreciation: dep.accumulated,
      remainingBasis: dep.remainingBasis,
      fullyDepreciated: dep.fullyDepreciated,
    };
  });

  res.json(result);
});

// Summary endpoint for tax estimator — total depreciation deduction per entity for a given year
router.get("/assets/depreciation/summary", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const rows = await db
    .select({ asset: depreciationSchedulesTable })
    .from(depreciationSchedulesTable)
    .where(/* only active/undisposed */ undefined as never);

  const byEntity: Record<number, number> = {};
  let total = 0;
  for (const { asset } of rows) {
    const dep = computeAnnualDepreciation(asset, year);
    byEntity[asset.entityId] = (byEntity[asset.entityId] ?? 0) + dep.annual;
    total += dep.annual;
  }
  res.json({ total, byEntity });
});

router.post("/assets/depreciation", async (req, res): Promise<void> => {
  const [created] = await db.insert(depreciationSchedulesTable).values(req.body as typeof depreciationSchedulesTable.$inferInsert).returning();
  res.status(201).json(created);
});

router.patch("/assets/depreciation/:id", async (req, res): Promise<void> => {
  const [updated] = await db.update(depreciationSchedulesTable).set(req.body as Partial<typeof depreciationSchedulesTable.$inferInsert>).where(eq(depreciationSchedulesTable.id, parseInt(req.params.id))).returning();
  res.json(updated);
});

router.delete("/assets/depreciation/:id", async (req, res): Promise<void> => {
  await db.delete(depreciationSchedulesTable).where(eq(depreciationSchedulesTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

// ── Loan interest routes ──────────────────────────────────────────────────────

router.get("/assets/loan-interest", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const rows = await db
    .select({ log: loanInterestLogsTable, loan: businessLoansTable, entity: entitiesTable })
    .from(loanInterestLogsTable)
    .leftJoin(businessLoansTable, eq(loanInterestLogsTable.loanId, businessLoansTable.id))
    .leftJoin(entitiesTable, eq(businessLoansTable.entityId, entitiesTable.id))
    .where(eq(loanInterestLogsTable.taxYear, year))
    .orderBy(desc(loanInterestLogsTable.createdAt));

  res.json(rows.map(({ log, loan, entity }) => ({
    ...log,
    loanName: loan?.loanName ?? null,
    lenderName: loan?.lenderName ?? null,
    entityId: loan?.entityId ?? null,
    entityName: entity?.name ?? null,
    entityColor: entity?.color ?? null,
  })));
});

// All loans with their interest log for a given year (for the UI to show which loans are missing)
router.get("/assets/loans-with-interest", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const loans = await db
    .select({ loan: businessLoansTable, entity: entitiesTable })
    .from(businessLoansTable)
    .leftJoin(entitiesTable, eq(businessLoansTable.entityId, entitiesTable.id))
    .where(eq(businessLoansTable.status, "active"));

  const logs = await db
    .select()
    .from(loanInterestLogsTable)
    .where(eq(loanInterestLogsTable.taxYear, year));

  const logByLoan = new Map(logs.map((l) => [l.loanId, l]));

  res.json(loans.map(({ loan, entity }) => {
    const log = logByLoan.get(loan.id);
    // Estimate YTD interest if not manually entered: balance × rate / 12 × months elapsed in year
    const today = new Date();
    const monthsElapsed = today.getFullYear() === year ? today.getMonth() + 1 : 12;
    const estimatedInterest = parseFloat(loan.currentBalance) * parseFloat(loan.interestRate) / 12 * monthsElapsed;
    return {
      ...loan,
      entityName: entity?.name ?? null,
      entityColor: entity?.color ?? null,
      interestLog: log ?? null,
      estimatedYtdInterest: Math.round(estimatedInterest * 100) / 100,
    };
  }));
});

router.post("/assets/loan-interest", async (req, res): Promise<void> => {
  const { loanId, taxYear, interestPaid, source, notes } = req.body as Record<string, unknown>;
  // Upsert: one entry per loan per year
  const existing = await db
    .select({ id: loanInterestLogsTable.id })
    .from(loanInterestLogsTable)
    .where(and(eq(loanInterestLogsTable.loanId, parseInt(String(loanId))), eq(loanInterestLogsTable.taxYear, parseInt(String(taxYear)))))
    .limit(1);

  if (existing.length > 0) {
    const [updated] = await db.update(loanInterestLogsTable)
      .set({ interestPaid: String(interestPaid), source: String(source ?? "manual"), notes: notes ? String(notes) : null })
      .where(eq(loanInterestLogsTable.id, existing[0].id))
      .returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(loanInterestLogsTable).values({
      loanId: parseInt(String(loanId)),
      taxYear: parseInt(String(taxYear)),
      interestPaid: String(interestPaid),
      source: String(source ?? "manual"),
      notes: notes ? String(notes) : null,
    }).returning();
    res.status(201).json(created);
  }
});

router.delete("/assets/loan-interest/:id", async (req, res): Promise<void> => {
  await db.delete(loanInterestLogsTable).where(eq(loanInterestLogsTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

// ── Credit card routes ────────────────────────────────────────────────────────

router.get("/assets/credit-cards", async (req, res): Promise<void> => {
  const rows = await db
    .select({ card: creditCardDebtsTable, entity: entitiesTable })
    .from(creditCardDebtsTable)
    .leftJoin(entitiesTable, eq(creditCardDebtsTable.entityId, entitiesTable.id))
    .orderBy(desc(creditCardDebtsTable.currentBalance));

  res.json(rows.map(({ card, entity }) => ({
    ...card,
    entityName: entity?.name ?? null,
    entityColor: entity?.color ?? null,
    utilizationPct: card.creditLimit && parseFloat(card.creditLimit) > 0
      ? Math.round((parseFloat(card.currentBalance) / parseFloat(card.creditLimit)) * 100)
      : null,
    monthlyInterestCost: Math.round(parseFloat(card.currentBalance) * parseFloat(card.interestRate) / 12 * 100) / 100,
    annualInterestCost: Math.round(parseFloat(card.currentBalance) * parseFloat(card.interestRate) * 100) / 100,
  })));
});

router.post("/assets/credit-cards", async (req, res): Promise<void> => {
  const [created] = await db.insert(creditCardDebtsTable).values(req.body as typeof creditCardDebtsTable.$inferInsert).returning();
  res.status(201).json(created);
});

router.patch("/assets/credit-cards/:id", async (req, res): Promise<void> => {
  const [updated] = await db.update(creditCardDebtsTable)
    .set(req.body as Partial<typeof creditCardDebtsTable.$inferInsert>)
    .where(eq(creditCardDebtsTable.id, parseInt(req.params.id)))
    .returning();
  res.json(updated);
});

router.delete("/assets/credit-cards/:id", async (req, res): Promise<void> => {
  await db.delete(creditCardDebtsTable).where(eq(creditCardDebtsTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

export default router;
