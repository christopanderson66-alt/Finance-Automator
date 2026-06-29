import { Router, type IRouter } from "express";
import { db, businessLoansTable, entitiesTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { isAdmin, getVisibleEntityIds } from "../middleware/auth";

const router: IRouter = Router();

router.get("/loans", async (req, res) => {
  const admin = isAdmin(req);
  const visibleIds = getVisibleEntityIds(req);

  let loans;
  if (admin) {
    loans = await db
      .select({
        loan: businessLoansTable,
        entity: entitiesTable,
      })
      .from(businessLoansTable)
      .leftJoin(entitiesTable, eq(businessLoansTable.entityId, entitiesTable.id))
      .orderBy(businessLoansTable.createdAt);
  } else if (visibleIds && visibleIds.length > 0) {
    loans = await db
      .select({
        loan: businessLoansTable,
        entity: entitiesTable,
      })
      .from(businessLoansTable)
      .leftJoin(entitiesTable, eq(businessLoansTable.entityId, entitiesTable.id))
      .where(inArray(businessLoansTable.entityId, visibleIds))
      .orderBy(businessLoansTable.createdAt);
  } else {
    loans = [];
  }

  res.json(
    loans.map(({ loan, entity }) => ({
      ...loan,
      entityName: entity?.name ?? null,
      entityColor: entity?.color ?? null,
    })),
  );
});

router.post("/loans", async (req, res) => {
  if (!isAdmin(req)) {
    const visibleIds = getVisibleEntityIds(req);
    const entityId = Number(req.body.entityId);
    if (!visibleIds || !visibleIds.includes(entityId)) {
      res.status(403).json({ error: "Access denied to this entity" });
      return;
    }
  }

  const {
    entityId,
    borrowerEntityId,
    loanName,
    lenderName,
    loanType,
    originalPrincipal,
    currentBalance,
    interestRate,
    termMonths,
    startDate,
    maturityDate,
    monthlyPayment,
    nextPaymentDate,
    status,
    notes,
  } = req.body as Record<string, unknown>;

  if (!entityId || !loanName || !lenderName || !originalPrincipal || !startDate) {
    res.status(400).json({ error: "entityId, loanName, lenderName, originalPrincipal, and startDate are required" });
    return;
  }

  const [loan] = await db
    .insert(businessLoansTable)
    .values({
      entityId: Number(entityId),
      borrowerEntityId: borrowerEntityId ? Number(borrowerEntityId) : null,
      loanName: String(loanName),
      lenderName: String(lenderName),
      loanType: String(loanType ?? "external"),
      originalPrincipal: String(originalPrincipal),
      currentBalance: String(currentBalance ?? originalPrincipal),
      interestRate: String(interestRate ?? "0"),
      termMonths: termMonths ? Number(termMonths) : null,
      startDate: String(startDate),
      maturityDate: maturityDate ? String(maturityDate) : null,
      monthlyPayment: monthlyPayment ? String(monthlyPayment) : null,
      nextPaymentDate: nextPaymentDate ? String(nextPaymentDate) : null,
      status: String(status ?? "active"),
      notes: notes ? String(notes) : null,
    })
    .returning();

  res.status(201).json(loan);
});

router.patch("/loans/:id", async (req, res) => {
  const id = Number(req.params["id"]);

  const [existing] = await db.select().from(businessLoansTable).where(eq(businessLoansTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Loan not found" });
    return;
  }

  if (!isAdmin(req)) {
    const visibleIds = getVisibleEntityIds(req);
    if (!visibleIds || !visibleIds.includes(existing.entityId)) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
  }

  const allowed = [
    "loanName", "lenderName", "loanType", "currentBalance", "interestRate",
    "termMonths", "maturityDate", "monthlyPayment", "nextPaymentDate", "status", "notes",
    "borrowerEntityId",
  ];
  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  const [loan] = await db.update(businessLoansTable).set(updates).where(eq(businessLoansTable.id, id)).returning();
  res.json(loan);
});

router.delete("/loans/:id", async (req, res) => {
  const id = Number(req.params["id"]);
  const [existing] = await db.select().from(businessLoansTable).where(eq(businessLoansTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Loan not found" });
    return;
  }
  if (!isAdmin(req)) {
    const visibleIds = getVisibleEntityIds(req);
    if (!visibleIds || !visibleIds.includes(existing.entityId)) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
  }
  await db.delete(businessLoansTable).where(eq(businessLoansTable.id, id));
  res.json({ ok: true });
});

export default router;
