import { Router, type IRouter } from "express";
import { db, insuranceRecordsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

router.get("/insurance", async (_req, res): Promise<void> => {
  const rows = await db.select().from(insuranceRecordsTable).orderBy(insuranceRecordsTable.insuranceType);
  res.json(rows.map((r) => ({
    ...r,
    coverageAmount: r.coverageAmount ? parseFloat(r.coverageAmount) : null,
    annualPremium: r.annualPremium ? parseFloat(r.annualPremium) : null,
  })));
});

router.post("/insurance", requireAdmin, async (req, res): Promise<void> => {
  const { name, insuranceType, provider, policyNumber, coverageAmount, annualPremium, renewalDate, beneficiary, entityId, notes, lastReviewedDate } = req.body as Record<string, unknown>;
  const [row] = await db.insert(insuranceRecordsTable).values({
    name: String(name),
    insuranceType: String(insuranceType),
    provider: provider ? String(provider) : null,
    policyNumber: policyNumber ? String(policyNumber) : null,
    coverageAmount: coverageAmount ? String(coverageAmount) : null,
    annualPremium: annualPremium ? String(annualPremium) : null,
    renewalDate: renewalDate ? String(renewalDate) : null,
    beneficiary: beneficiary ? String(beneficiary) : null,
    entityId: entityId ? Number(entityId) : null,
    notes: notes ? String(notes) : null,
    lastReviewedDate: lastReviewedDate ? String(lastReviewedDate) : null,
  }).returning();
  res.status(201).json({ ...row, coverageAmount: row.coverageAmount ? parseFloat(row.coverageAmount) : null, annualPremium: row.annualPremium ? parseFloat(row.annualPremium) : null });
});

router.patch("/insurance/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const body = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  const fields = ["name", "insuranceType", "provider", "policyNumber", "coverageAmount", "annualPremium", "renewalDate", "beneficiary", "entityId", "notes", "lastReviewedDate"];
  for (const f of fields) if (body[f] !== undefined) updates[f] = body[f] !== null ? (["coverageAmount", "annualPremium"].includes(f) ? String(body[f]) : body[f]) : null;
  const [row] = await db.update(insuranceRecordsTable).set(updates).where(eq(insuranceRecordsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...row, coverageAmount: row.coverageAmount ? parseFloat(row.coverageAmount) : null, annualPremium: row.annualPremium ? parseFloat(row.annualPremium) : null });
});

router.delete("/insurance/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(insuranceRecordsTable).where(eq(insuranceRecordsTable.id, id));
  res.json({ ok: true });
});

export default router;
