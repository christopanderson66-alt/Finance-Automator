import { Router, type IRouter } from "express";
import { db, retirementAccountsTable, retirementContributionsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

// 2025 annual contribution limits per account type
export const CONTRIBUTION_LIMITS_2025: Record<string, { limit: number | null; label: string; note?: string }> = {
  sep_ira:          { limit: 70000,  label: "SEP-IRA",              note: "Lesser of $70k or 25% of net SE income" },
  solo_401k:        { limit: 70000,  label: "Solo 401(k)",          note: "$23,500 employee + 25% employer, total cap $70k ($77k if 50+)" },
  roth_ira:         { limit: 7000,   label: "Roth IRA (You)",       note: "+$1,000 catch-up if age 50+" },
  traditional_ira:  { limit: 7000,   label: "Traditional IRA (You)",note: "+$1,000 catch-up if age 50+" },
  spouse_401k:      { limit: 23500,  label: "Spouse 401(k)",        note: "+$7,500 catch-up if age 50+" },
  spouse_roth_ira:  { limit: 7000,   label: "Spouse Roth IRA",      note: "+$1,000 catch-up if age 50+" },
  hsa:              { limit: 8550,   label: "HSA (Family)",         note: "$4,300 self-only; +$1,000 catch-up if 55+" },
  taxable_brokerage:{ limit: null,   label: "Taxable Brokerage",    note: "No annual limit" },
  cash_savings:     { limit: null,   label: "Cash Savings",         note: "No annual limit" },
  pension:          { limit: null,   label: "Pension",              note: "Employer-defined" },
  other:            { limit: null,   label: "Other",                note: "No annual limit" },
};

// GET all accounts with YTD contributions for the current year
router.get("/retirement-accounts", async (req, res): Promise<void> => {
  const year = parseInt(String(req.query.year ?? new Date().getFullYear()));
  const accounts = await db.select().from(retirementAccountsTable).orderBy(retirementAccountsTable.accountType);

  const contribRows = await db
    .select({
      accountId: retirementContributionsTable.accountId,
      ytd: sql<string>`sum(${retirementContributionsTable.amountContributed})`,
    })
    .from(retirementContributionsTable)
    .where(eq(retirementContributionsTable.taxYear, year))
    .groupBy(retirementContributionsTable.accountId);

  const ytdMap = new Map(contribRows.map((r) => [r.accountId, parseFloat(r.ytd ?? "0")]));

  const result = accounts.map((a) => {
    const ytd = ytdMap.get(a.id) ?? 0;
    const limitInfo = CONTRIBUTION_LIMITS_2025[a.accountType] ?? { limit: null, label: a.accountType, note: "" };
    return {
      ...a,
      currentBalance: parseFloat(a.currentBalance),
      ytdContributions: ytd,
      annualLimit: limitInfo.limit,
      limitLabel: limitInfo.label,
      limitNote: limitInfo.note,
      limitPct: limitInfo.limit ? Math.min(100, (ytd / limitInfo.limit) * 100) : null,
    };
  });

  res.json(result);
});

// GET account balance total (for retirement projection)
router.get("/retirement-accounts/total", async (_req, res): Promise<void> => {
  const rows = await db.select().from(retirementAccountsTable).where(eq(retirementAccountsTable.includeInFireCalc, true));
  const total = rows.reduce((s, r) => s + parseFloat(r.currentBalance), 0);
  res.json({ total, accounts: rows.length });
});

// POST create account
router.post("/retirement-accounts", requireAdmin, async (req, res): Promise<void> => {
  const { accountName, accountType, whose, institution, currentBalance, asOfDate, includeInFireCalc, notes } = req.body as Record<string, unknown>;
  const [created] = await db.insert(retirementAccountsTable).values({
    accountName: String(accountName),
    accountType: String(accountType),
    whose: String(whose ?? "self"),
    institution: institution ? String(institution) : null,
    currentBalance: String(parseFloat(String(currentBalance ?? "0"))),
    asOfDate: String(asOfDate ?? new Date().toISOString().slice(0, 10)),
    includeInFireCalc: Boolean(includeInFireCalc ?? true),
    notes: notes ? String(notes) : null,
  }).returning();
  res.status(201).json({ ...created, currentBalance: parseFloat(created.currentBalance) });
});

// PATCH update account
router.patch("/retirement-accounts/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const { accountName, accountType, whose, institution, currentBalance, asOfDate, includeInFireCalc, notes } = req.body as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  if (accountName !== undefined) updates.accountName = String(accountName);
  if (accountType !== undefined) updates.accountType = String(accountType);
  if (whose !== undefined) updates.whose = String(whose);
  if (institution !== undefined) updates.institution = institution ? String(institution) : null;
  if (currentBalance !== undefined) updates.currentBalance = String(parseFloat(String(currentBalance)));
  if (asOfDate !== undefined) updates.asOfDate = String(asOfDate);
  if (includeInFireCalc !== undefined) updates.includeInFireCalc = Boolean(includeInFireCalc);
  if (notes !== undefined) updates.notes = notes ? String(notes) : null;
  const [updated] = await db.update(retirementAccountsTable).set(updates).where(eq(retirementAccountsTable.id, id)).returning();
  res.json({ ...updated, currentBalance: parseFloat(updated.currentBalance) });
});

// DELETE account
router.delete("/retirement-accounts/:id", requireAdmin, async (req, res): Promise<void> => {
  await db.delete(retirementAccountsTable).where(eq(retirementAccountsTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

// GET contributions for an account
router.get("/retirement-accounts/:id/contributions", async (req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(retirementContributionsTable)
    .where(eq(retirementContributionsTable.accountId, parseInt(req.params.id)))
    .orderBy(desc(retirementContributionsTable.contributionDate));
  res.json(rows.map((r) => ({ ...r, amountContributed: parseFloat(r.amountContributed) })));
});

// POST log a contribution
router.post("/retirement-accounts/:id/contributions", requireAdmin, async (req, res): Promise<void> => {
  const accountId = parseInt(req.params.id);
  const { taxYear, amountContributed, contributionDate, notes } = req.body as Record<string, unknown>;
  const [created] = await db.insert(retirementContributionsTable).values({
    accountId,
    taxYear: parseInt(String(taxYear ?? new Date().getFullYear())),
    amountContributed: String(parseFloat(String(amountContributed))),
    contributionDate: String(contributionDate ?? new Date().toISOString().slice(0, 10)),
    notes: notes ? String(notes) : null,
  }).returning();
  res.status(201).json({ ...created, amountContributed: parseFloat(created.amountContributed) });
});

// DELETE contribution
router.delete("/retirement-accounts/contributions/:id", requireAdmin, async (req, res): Promise<void> => {
  await db.delete(retirementContributionsTable).where(eq(retirementContributionsTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

export default router;
