import { Router, type IRouter } from "express";
import { db, transactionsTable, mileageLogsTable, entitiesTable, businessLoansTable } from "@workspace/db";
import { taxProfileTable, taxEntityConfigTable, quarterlyPaymentsTable, taxAdjustmentsTable } from "@workspace/db";
import { depreciationSchedulesTable, loanInterestLogsTable, creditCardDebtsTable } from "@workspace/db";
import { eq, and, gte, lte, sql, isNotNull } from "drizzle-orm";
import { computeAnnualDepreciation } from "../lib/depreciation";

const router: IRouter = Router();

// ---- Tax bracket tables (2025, used for 2025 and 2026 estimates) ----
const MFJ_BRACKETS_2025 = [
  { min: 0, max: 23850, rate: 0.10 },
  { min: 23850, max: 96950, rate: 0.12 },
  { min: 96950, max: 206700, rate: 0.22 },
  { min: 206700, max: 394600, rate: 0.24 },
  { min: 394600, max: 501050, rate: 0.32 },
  { min: 501050, max: 751600, rate: 0.35 },
  { min: 751600, max: Infinity, rate: 0.37 },
];
const SINGLE_BRACKETS_2025 = [
  { min: 0, max: 11925, rate: 0.10 },
  { min: 11925, max: 48475, rate: 0.12 },
  { min: 48475, max: 103350, rate: 0.22 },
  { min: 103350, max: 197300, rate: 0.24 },
  { min: 197300, max: 250525, rate: 0.32 },
  { min: 250525, max: 626350, rate: 0.35 },
  { min: 626350, max: Infinity, rate: 0.37 },
];
const STD_DEDUCTION_MFJ_2025 = 30000;
const STD_DEDUCTION_SINGLE_2025 = 15000;
const SE_SS_WAGE_BASE_2025 = 176100;
const SEP_IRA_MAX_2025 = 70000;
const QBI_PHASEOUT_LOW_MFJ = 394600; // 2025 MFJ threshold

function getBrackets(filingStatus: string) {
  return filingStatus === "mfj" ? MFJ_BRACKETS_2025 : SINGLE_BRACKETS_2025;
}
function getStdDeduction(filingStatus: string) {
  return filingStatus === "mfj" ? STD_DEDUCTION_MFJ_2025 : STD_DEDUCTION_SINGLE_2025;
}

function applyBrackets(income: number, brackets: typeof MFJ_BRACKETS_2025): number {
  let tax = 0;
  for (const b of brackets) {
    if (income <= b.min) break;
    const taxable = Math.min(income, b.max) - b.min;
    tax += taxable * b.rate;
  }
  return Math.max(0, tax);
}

function computeSETax(netSEIncome: number): number {
  if (netSEIncome <= 0) return 0;
  const seBase = netSEIncome * 0.9235; // net earnings from self-employment
  const ssTaxable = Math.min(seBase, SE_SS_WAGE_BASE_2025);
  const ssTax = ssTaxable * 0.124; // 12.4% SS
  const medicareTax = seBase * 0.029; // 2.9% Medicare
  const additionalMedicare = Math.max(0, seBase - 200000) * 0.009; // 0.9% AIMCT (MFJ threshold is $250k, single $200k)
  return ssTax + medicareTax + additionalMedicare;
}

// ---- Quarter due dates ----
const QUARTER_DUE_DATES: Record<number, Record<number, string>> = {
  2024: { 1: "2024-04-15", 2: "2024-06-17", 3: "2024-09-16", 4: "2025-01-15" },
  2025: { 1: "2025-04-15", 2: "2025-06-16", 3: "2025-09-15", 4: "2026-01-15" },
  2026: { 1: "2026-04-15", 2: "2026-06-15", 3: "2026-09-15", 4: "2027-01-15" },
};
const QUARTER_DATE_RANGES: Record<number, Record<number, [string, string]>> = {
  2025: { 1: ["2025-01-01", "2025-03-31"], 2: ["2025-04-01", "2025-05-31"], 3: ["2025-06-01", "2025-08-31"], 4: ["2025-09-01", "2025-12-31"] },
  2026: { 1: ["2026-01-01", "2026-03-31"], 2: ["2026-04-01", "2026-05-31"], 3: ["2026-06-01", "2026-08-31"], 4: ["2026-09-01", "2026-12-31"] },
};

// ---- Profile CRUD ----
router.get("/taxes/profile", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const [profile] = await db.select().from(taxProfileTable).where(eq(taxProfileTable.taxYear, year)).limit(1);
  res.json(profile ?? null);
});

router.post("/taxes/profile", async (req, res): Promise<void> => {
  const { taxYear, ...rest } = req.body as Record<string, unknown>;
  const year = parseInt(String(taxYear ?? new Date().getFullYear()));
  const existing = await db.select({ id: taxProfileTable.id }).from(taxProfileTable).where(eq(taxProfileTable.taxYear, year)).limit(1);
  if (existing.length > 0) {
    const [updated] = await db.update(taxProfileTable).set({ ...rest as Record<string, unknown>, taxYear: year } as typeof taxProfileTable.$inferInsert).where(eq(taxProfileTable.taxYear, year)).returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(taxProfileTable).values({ taxYear: year, ...rest as Record<string, unknown> } as typeof taxProfileTable.$inferInsert).returning();
    res.json(created);
  }
});

// ---- Entity config CRUD ----
router.get("/taxes/entity-configs", async (_req, res): Promise<void> => {
  const entities = await db.select().from(entitiesTable).orderBy(entitiesTable.name);
  const configs = await db.select().from(taxEntityConfigTable);
  const configMap = new Map(configs.map((c) => [c.entityId, c]));
  const result = entities.map((e) => ({
    entityId: e.id,
    entityName: e.name,
    entityColor: e.color,
    config: configMap.get(e.id) ?? null,
  }));
  res.json(result);
});

router.patch("/taxes/entity-config/:entityId", async (req, res): Promise<void> => {
  const entityId = parseInt(req.params.entityId);
  const existing = await db.select({ id: taxEntityConfigTable.id }).from(taxEntityConfigTable).where(eq(taxEntityConfigTable.entityId, entityId)).limit(1);
  if (existing.length > 0) {
    const [updated] = await db.update(taxEntityConfigTable).set(req.body as typeof taxEntityConfigTable.$inferInsert).where(eq(taxEntityConfigTable.entityId, entityId)).returning();
    res.json(updated);
  } else {
    const [created] = await db.insert(taxEntityConfigTable).values({ entityId, ...req.body as typeof taxEntityConfigTable.$inferInsert }).returning();
    res.json(created);
  }
});

// ---- Quarterly payments CRUD ----
router.get("/taxes/quarterly-payments", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const payments = await db.select().from(quarterlyPaymentsTable).where(eq(quarterlyPaymentsTable.taxYear, year)).orderBy(quarterlyPaymentsTable.quarter, quarterlyPaymentsTable.jurisdiction);
  res.json(payments);
});

router.post("/taxes/quarterly-payments", async (req, res): Promise<void> => {
  const { taxYear, quarter, jurisdiction, amountPaid, paymentDate, notes } = req.body as Record<string, unknown>;
  const [created] = await db.insert(quarterlyPaymentsTable).values({
    taxYear: parseInt(String(taxYear)),
    quarter: parseInt(String(quarter)),
    jurisdiction: String(jurisdiction ?? "federal"),
    amountPaid: String(amountPaid),
    paymentDate: String(paymentDate),
    notes: notes ? String(notes) : null,
  }).returning();
  res.status(201).json(created);
});

router.delete("/taxes/quarterly-payments/:id", async (req, res): Promise<void> => {
  await db.delete(quarterlyPaymentsTable).where(eq(quarterlyPaymentsTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

// ---- Manual adjustments CRUD ----
router.get("/taxes/adjustments", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const adjustments = await db.select({
    id: taxAdjustmentsTable.id,
    taxYear: taxAdjustmentsTable.taxYear,
    itemType: taxAdjustmentsTable.itemType,
    category: taxAdjustmentsTable.category,
    description: taxAdjustmentsTable.description,
    amount: taxAdjustmentsTable.amount,
    entityId: taxAdjustmentsTable.entityId,
    appliesTo: taxAdjustmentsTable.appliesTo,
    createdAt: taxAdjustmentsTable.createdAt,
    entityName: entitiesTable.name,
  })
  .from(taxAdjustmentsTable)
  .leftJoin(entitiesTable, eq(taxAdjustmentsTable.entityId, entitiesTable.id))
  .where(eq(taxAdjustmentsTable.taxYear, year))
  .orderBy(taxAdjustmentsTable.itemType, taxAdjustmentsTable.category);
  res.json(adjustments);
});

router.post("/taxes/adjustments", async (req, res): Promise<void> => {
  const { taxYear, itemType, category, description, amount, entityId, appliesTo } = req.body as Record<string, unknown>;
  const [created] = await db.insert(taxAdjustmentsTable).values({
    taxYear: parseInt(String(taxYear ?? new Date().getFullYear())),
    itemType: String(itemType),
    category: String(category),
    description: String(description),
    amount: String(amount),
    entityId: entityId ? parseInt(String(entityId)) : null,
    appliesTo: String(appliesTo ?? "both"),
  }).returning();
  res.status(201).json(created);
});

router.delete("/taxes/adjustments/:id", async (req, res): Promise<void> => {
  await db.delete(taxAdjustmentsTable).where(eq(taxAdjustmentsTable.id, parseInt(req.params.id)));
  res.json({ ok: true });
});

// ---- Main tax estimate ----
router.get("/taxes/estimate", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const yearStart = `${year}-01-01`;
  const today = new Date().toISOString().slice(0, 10);
  const yearEnd = `${year}-12-31`;
  const effectiveEnd = today < yearEnd ? today : yearEnd;

  // Load profile
  const [profile] = await db.select().from(taxProfileTable).where(eq(taxProfileTable.taxYear, year)).limit(1);
  if (!profile) {
    res.json({ error: "no_profile", message: "Please set up your tax profile first" });
    return;
  }

  // Load entity configs
  const entities = await db.select().from(entitiesTable).orderBy(entitiesTable.name);
  const configs = await db.select().from(taxEntityConfigTable);
  const configMap = new Map(configs.map((c) => [c.entityId, c]));

  // Load transactions per entity (YTD)
  const txRows = await db
    .select({
      entityId: transactionsTable.entityId,
      amount: sql<string>`sum(${transactionsTable.amount})`,
      revenue: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
      expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
      deductibleExpenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 and ${transactionsTable.taxDeductible} = true then ${transactionsTable.amount} else 0 end)`,
    })
    .from(transactionsTable)
    .where(and(isNotNull(transactionsTable.entityId), gte(transactionsTable.date, yearStart), lte(transactionsTable.date, effectiveEnd)))
    .groupBy(transactionsTable.entityId);

  const txMap = new Map(txRows.map((r) => [r.entityId, r]));

  // Load mileage deductions per entity (YTD)
  const mileageRows = await db
    .select({
      entityId: mileageLogsTable.entityId,
      totalDeduction: sql<string>`sum(${mileageLogsTable.miles} * ${mileageLogsTable.deductionRatePerMile})`,
    })
    .from(mileageLogsTable)
    .where(and(gte(mileageLogsTable.tripDate, yearStart), lte(mileageLogsTable.tripDate, effectiveEnd)))
    .groupBy(mileageLogsTable.entityId);
  const mileageMap = new Map(mileageRows.map((r) => [r.entityId, parseFloat(r.totalDeduction ?? "0")]));

  // Load depreciation schedules — compute annual deduction per entity
  const depAssets = await db.select().from(depreciationSchedulesTable);
  const depByEntity: Record<number, number> = {};
  for (const asset of depAssets) {
    const dep = computeAnnualDepreciation(asset, year);
    depByEntity[asset.entityId] = (depByEntity[asset.entityId] ?? 0) + dep.annual;
  }

  // Load loan interest logged for this year — keyed by entity
  const loanInterestRows = await db
    .select({ log: loanInterestLogsTable, loan: businessLoansTable })
    .from(loanInterestLogsTable)
    .leftJoin(businessLoansTable, eq(loanInterestLogsTable.loanId, businessLoansTable.id))
    .where(eq(loanInterestLogsTable.taxYear, year));
  const loanInterestByEntity: Record<number, number> = {};
  for (const { log, loan } of loanInterestRows) {
    const eid = loan?.entityId;
    if (eid) loanInterestByEntity[eid] = (loanInterestByEntity[eid] ?? 0) + parseFloat(log.interestPaid);
  }

  // Load business credit card interest paid this year — keyed by entity
  const ccCards = await db.select().from(creditCardDebtsTable).where(eq(creditCardDebtsTable.isBusinessCard, true));
  const ccInterestByEntity: Record<number, number> = {};
  let totalCCInterestNoEntity = 0;
  for (const card of ccCards) {
    const interest = parseFloat(card.ytdInterestPaid ?? "0");
    if (card.entityId) {
      ccInterestByEntity[card.entityId] = (ccInterestByEntity[card.entityId] ?? 0) + interest;
    } else {
      totalCCInterestNoEntity += interest;
    }
  }

  // Load manual adjustments
  const adjustments = await db.select().from(taxAdjustmentsTable).where(eq(taxAdjustmentsTable.taxYear, year));
  const manualIncome = adjustments.filter((a) => a.itemType === "income").reduce((s, a) => s + parseFloat(a.amount), 0);
  const manualDeductions = adjustments.filter((a) => a.itemType === "deduction").reduce((s, a) => s + parseFloat(a.amount), 0);

  // Load quarterly payments
  const payments = await db.select().from(quarterlyPaymentsTable).where(eq(quarterlyPaymentsTable.taxYear, year));
  const federalPaid = payments.filter((p) => p.jurisdiction === "federal").reduce((s, p) => s + parseFloat(p.amountPaid), 0);
  const statePaid = payments.filter((p) => p.jurisdiction === "state").reduce((s, p) => s + parseFloat(p.amountPaid), 0);

  // --- Compute per-entity P&L ---
  const entityBreakdown = entities.map((entity) => {
    const tx = txMap.get(entity.id);
    const config = configMap.get(entity.id) ?? { businessStructure: "sole_prop", scorporationSalary: "0", isQbiEligible: true };
    const revenue = parseFloat(tx?.revenue ?? "0");
    const deductibleExpenses = parseFloat(tx?.deductibleExpenses ?? "0");
    const mileageDeduction = mileageMap.get(entity.id) ?? 0;
    const depreciationDeduction = depByEntity[entity.id] ?? 0;
    const loanInterestDeduction = loanInterestByEntity[entity.id] ?? 0;
    const ccInterestDeduction = ccInterestByEntity[entity.id] ?? 0;
    const netProfit = Math.max(0, revenue - deductibleExpenses - mileageDeduction - depreciationDeduction - loanInterestDeduction - ccInterestDeduction);

    // SE income depends on structure
    let seIncome = 0;
    let qbiIncome = 0;
    if (config.businessStructure === "sole_prop") {
      seIncome = netProfit;
      qbiIncome = netProfit;
    } else if (config.businessStructure === "s_corp") {
      seIncome = parseFloat(String(config.scorporationSalary ?? "0"));
      qbiIncome = Math.max(0, netProfit - seIncome);
    }

    return {
      entityId: entity.id,
      entityName: entity.name,
      entityColor: entity.color,
      businessStructure: config.businessStructure,
      revenue,
      deductibleExpenses,
      mileageDeduction,
      depreciationDeduction,
      loanInterestDeduction,
      ccInterestDeduction,
      netProfit,
      seIncome,
      qbiIncome: Math.max(0, qbiIncome),
      isQbiEligible: config.isQbiEligible,
    };
  });

  const totalNetProfit = entityBreakdown.reduce((s, e) => s + e.netProfit, 0);
  const totalSEIncome = entityBreakdown.reduce((s, e) => s + e.seIncome, 0);
  const totalQBI = entityBreakdown.filter((e) => e.isQbiEligible).reduce((s, e) => s + e.qbiIncome, 0);

  // --- SE Tax ---
  const seTax = computeSETax(totalSEIncome);
  const halfSETax = seTax / 2; // deductible from AGI

  // --- Above-the-line deductions ---
  const healthInsuranceDeduction = parseFloat(String(profile.healthInsurancePremiumAnnual ?? "0"));
  const sepIra = parseFloat(String(profile.sepIraContributionYtd ?? "0"));
  const homeOfficePct = parseFloat(String(profile.homeTotalSqFt ?? "0")) > 0
    ? parseFloat(String(profile.homeOfficeSqFt ?? "0")) / parseFloat(String(profile.homeTotalSqFt))
    : 0;
  const homeOfficeDeduction = homeOfficePct > 0
    ? (parseFloat(String(profile.homeAnnualRentMortgage ?? "0")) + parseFloat(String(profile.homeAnnualUtilities ?? "0"))) * homeOfficePct
    : 0;

  // Business CC interest not tied to any entity — still deductible
  const totalAboveTheLine = halfSETax + healthInsuranceDeduction + sepIra + homeOfficeDeduction + manualDeductions + totalCCInterestNoEntity;

  // --- AGI ---
  const spouseW2 = parseFloat(String(profile.spouseW2Income ?? "0"));
  const grossIncome = totalNetProfit + spouseW2 + manualIncome;
  const agi = Math.max(0, grossIncome - totalAboveTheLine);

  // --- QBI Deduction (20% of qualified business income, may be limited) ---
  const fs = profile.filingStatus ?? "mfj";
  const qbiPhaseoutThreshold = fs === "mfj" ? QBI_PHASEOUT_LOW_MFJ : 197300;
  const qbiDeduction = agi <= qbiPhaseoutThreshold ? Math.min(totalQBI * 0.20, totalNetProfit * 0.20) : 0; // simplified

  // --- Standard vs Itemized ---
  const stdDeduction = getStdDeduction(fs);
  const itemized = parseFloat(String(profile.itemizedDeductions ?? "0"));
  const deductionUsed = profile.useItemized ? Math.max(itemized, stdDeduction) : stdDeduction;

  // --- Taxable income ---
  const taxableIncome = Math.max(0, agi - deductionUsed - qbiDeduction);

  // --- Federal income tax ---
  const brackets = getBrackets(fs);
  const federalIncomeTax = applyBrackets(taxableIncome, brackets);
  const totalFederalTax = federalIncomeTax + seTax;

  // --- Michigan state tax ---
  const stateRate = parseFloat(String(profile.stateRate ?? "0.0425"));
  const stateExemption = parseFloat(String(profile.statePersonalExemption ?? "11200"));
  const stateTaxableIncome = Math.max(0, agi - stateExemption);
  const stateTax = stateTaxableIncome * stateRate;

  // --- Quarterly breakdown ---
  const quarterlyOwed: Record<number, { federal: number; state: number; dueDate: string }> = {};
  const dueDates = QUARTER_DUE_DATES[year] ?? QUARTER_DUE_DATES[2026];
  for (let q = 1; q <= 4; q++) {
    quarterlyOwed[q] = {
      federal: totalFederalTax / 4,
      state: stateTax / 4,
      dueDate: dueDates[q] ?? `${year}-12-31`,
    };
  }

  // --- Safe harbor ---
  const priorFederal = parseFloat(String(profile.priorYearTaxFederal ?? "0"));
  const priorState = parseFloat(String(profile.priorYearTaxState ?? "0"));
  const safeHarborFederal = priorFederal > 0 ? priorFederal * 1.1 : totalFederalTax * 0.9; // 110% of prior year
  const safeHarborState = priorState > 0 ? priorState * 1.1 : stateTax * 0.9;

  // --- Payments by quarter ---
  const paymentsByQuarter = payments.reduce((acc, p) => {
    const key = `${p.jurisdiction}_${p.quarter}`;
    acc[key] = (acc[key] ?? 0) + parseFloat(p.amountPaid);
    return acc;
  }, {} as Record<string, number>);

  // Figure out current quarter
  const now = new Date();
  const currentMonth = now.getMonth() + 1; // 1-12
  const currentQuarter = currentMonth <= 3 ? 1 : currentMonth <= 5 ? 2 : currentMonth <= 8 ? 3 : 4;

  // Effective tax rate
  const effectiveRate = grossIncome > 0 ? (totalFederalTax + stateTax) / grossIncome : 0;
  const selfEmploymentEffectiveRate = totalNetProfit > 0 ? (totalFederalTax + stateTax) / totalNetProfit : 0;

  res.json({
    taxYear: year,
    asOfDate: effectiveEnd,
    currentQuarter,
    // Income
    grossIncome,
    spouseW2,
    totalNetProfit,
    manualIncome,
    // Deductions
    halfSETax,
    healthInsuranceDeduction,
    sepIra,
    homeOfficeDeduction,
    manualDeductions,
    totalAboveTheLine,
    agi,
    qbiDeduction,
    deductionUsed,
    taxableIncome,
    // Taxes
    seTax,
    federalIncomeTax,
    totalFederalTax,
    stateTax,
    totalTaxDue: totalFederalTax + stateTax,
    effectiveRate: Math.round(effectiveRate * 10000) / 100,
    selfEmploymentEffectiveRate: Math.round(selfEmploymentEffectiveRate * 10000) / 100,
    // Payments
    federalPaid,
    statePaid,
    federalBalance: Math.max(0, totalFederalTax - federalPaid),
    stateBalance: Math.max(0, stateTax - statePaid),
    totalBalance: Math.max(0, totalFederalTax + stateTax - federalPaid - statePaid),
    // Quarterly
    quarterlyOwed,
    paymentsByQuarter,
    safeHarborFederal,
    safeHarborState,
    // Entity breakdown
    entityBreakdown,
    // Supporting data
    totalSEIncome,
    totalQBI,
    seTaxBase: totalSEIncome * 0.9235,
    stateRate: stateRate * 100,
    stateName: profile.stateName,
    filingStatus: profile.filingStatus,
  });
});

// Bracket position — shows where current-year income sits in brackets and Roth conversion room
router.get("/taxes/bracket-position", async (req, res): Promise<void> => {
  const year = parseInt(String(req.query.year ?? new Date().getFullYear()));
  const [profile] = await db.select().from(taxProfileTable).where(eq(taxProfileTable.taxYear, year)).limit(1);
  if (!profile) { res.json(null); return; }

  // Fetch estimate to get current taxable income
  const today = new Date().toISOString().slice(0, 10);
  const yearStart = `${year}-01-01`;

  const txRows = await db
    .select({
      entityId: transactionsTable.entityId,
      revenue: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
      expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
    })
    .from(transactionsTable)
    .where(and(gte(transactionsTable.date, yearStart), lte(transactionsTable.date, today), isNotNull(transactionsTable.entityId)))
    .groupBy(transactionsTable.entityId);

  const totalNetProfit = txRows.reduce((s, r) => s + Math.max(0, parseFloat(r.revenue ?? "0") - parseFloat(r.expenses ?? "0")), 0);
  const spouseW2 = parseFloat(String(profile.spouseW2Income ?? 0));
  const seTax = computeSETax(totalNetProfit);
  const halfSE = seTax / 2;
  const health = parseFloat(String(profile.healthInsurancePremiumAnnual ?? 0));
  const sepIra = parseFloat(String(profile.sepIraContributionYtd ?? 0));
  const agi = Math.max(0, totalNetProfit + spouseW2 - halfSE - health - sepIra);
  const stdDed = getStdDeduction(profile.filingStatus);
  const taxableIncome = Math.max(0, agi - stdDed);

  const brackets = getBrackets(profile.filingStatus);
  let currentBracketIdx = brackets.findIndex((b, i) => taxableIncome >= b.min && (taxableIncome < b.max || b.max === Infinity));
  if (currentBracketIdx < 0) currentBracketIdx = 0;
  const currentBracket = brackets[currentBracketIdx];
  const nextBracket = brackets[currentBracketIdx + 1] ?? null;
  const roomInCurrentBracket = currentBracket.max === Infinity ? null : Math.max(0, currentBracket.max - taxableIncome);
  const rothConversionOpportunity = roomInCurrentBracket != null && roomInCurrentBracket > 0 ? roomInCurrentBracket : null;

  const bracketDetails = brackets.map((b, i) => ({
    rate: b.rate * 100,
    min: b.min,
    max: b.max === Infinity ? null : b.max,
    isCurrent: i === currentBracketIdx,
    isPassed: taxableIncome >= b.max,
    taxInBracket: i < currentBracketIdx ? (b.max - b.min) * b.rate : i === currentBracketIdx ? (taxableIncome - b.min) * b.rate : 0,
  }));

  res.json({
    taxableIncome,
    agi,
    currentBracketRate: currentBracket.rate * 100,
    currentBracketMin: currentBracket.min,
    currentBracketMax: currentBracket.max === Infinity ? null : currentBracket.max,
    nextBracketRate: nextBracket ? nextBracket.rate * 100 : null,
    roomInCurrentBracket,
    rothConversionOpportunity,
    bracketDetails,
    filingStatus: profile.filingStatus,
    year,
  });
});

// SEP-IRA max contribution per entity based on net SE income
router.get("/taxes/sep-ira-max", async (req, res): Promise<void> => {
  const year = parseInt(String(req.query.year ?? new Date().getFullYear()));
  const today = new Date().toISOString().slice(0, 10);
  const yearStart = `${year}-01-01`;

  const entities = await db.select().from(entitiesTable);

  const txRows = await db
    .select({
      entityId: transactionsTable.entityId,
      revenue: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
      expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 then ${transactionsTable.amount} else 0 end)`,
    })
    .from(transactionsTable)
    .where(and(gte(transactionsTable.date, yearStart), lte(transactionsTable.date, today), isNotNull(transactionsTable.entityId)))
    .groupBy(transactionsTable.entityId);

  const entityMap = new Map(entities.map((e) => [e.id, e]));
  let totalNetSE = 0;

  const breakdown = txRows.map((r) => {
    const rev = parseFloat(r.revenue ?? "0");
    const exp = parseFloat(r.expenses ?? "0");
    const netProfit = Math.max(0, rev - exp);
    const seBase = netProfit * 0.9235;
    const seTax = computeSETax(netProfit);
    const netSEIncome = netProfit - seTax / 2;
    const maxSEP = Math.min(SEP_IRA_MAX_2025, netSEIncome * 0.25);
    totalNetSE += netSEIncome;
    return {
      entityId: r.entityId,
      entityName: r.entityId ? (entityMap.get(r.entityId)?.name ?? "Unknown") : "Personal",
      entityColor: r.entityId ? (entityMap.get(r.entityId)?.color ?? "#64748b") : "#64748b",
      grossRevenue: rev,
      businessExpenses: exp,
      netProfit,
      netSEIncome: Math.round(netSEIncome * 100) / 100,
      maxSEPContribution: Math.max(0, Math.round(maxSEP * 100) / 100),
      note: netProfit <= 0 ? "No profit — no SEP-IRA allowed" : `25% of net SE income ($${Math.round(netSEIncome).toLocaleString()}), capped at $${SEP_IRA_MAX_2025.toLocaleString()}`,
    };
  });

  const totalMaxSEP = Math.min(SEP_IRA_MAX_2025, totalNetSE * 0.25);

  res.json({
    year,
    entityBreakdown: breakdown,
    totalNetSEIncome: Math.round(totalNetSE * 100) / 100,
    totalMaxSEPContribution: Math.max(0, Math.round(totalMaxSEP * 100) / 100),
    sepIraLimit: SEP_IRA_MAX_2025,
    note: "SEP-IRA is funded per employer (entity). If you have multiple LLCs, each can contribute separately based on its own net profit.",
  });
});

// ---- Tax Strategies ----
const SOLO_401K_EMPLOYEE_MAX_2025 = 23500;
const ROTH_PHASEOUT_MFJ_2025 = 236000;
const QBI_PHASEOUT_MFJ_2025 = 394600;

type Strategy = {
  id: string; title: string; category: string; priority: string;
  potentialSavings: number | null; complexity: string;
  summary: string; details: string[]; implications: string[]; actionSteps: string[];
};

router.get("/taxes/strategies", async (req, res): Promise<void> => {
  const year = parseInt((req.query.year as string) ?? String(new Date().getFullYear()));
  const yearStart = `${year}-01-01`;
  const today = new Date().toISOString().slice(0, 10);
  const yearEnd = `${year}-12-31`;
  const effectiveEnd = today < yearEnd ? today : yearEnd;

  const [profile] = await db.select().from(taxProfileTable).where(eq(taxProfileTable.taxYear, year)).limit(1);
  if (!profile) { res.json({ error: "no_profile" }); return; }

  const entities = await db.select().from(entitiesTable).orderBy(entitiesTable.name);
  const configs = await db.select().from(taxEntityConfigTable);
  const configMap = new Map(configs.map((c) => [c.entityId, c]));
  const entityMap = new Map(entities.map((e) => [e.id, e]));

  const txRows = await db.select({
    entityId: transactionsTable.entityId,
    revenue: sql<string>`sum(case when ${transactionsTable.amount} < 0 then abs(${transactionsTable.amount}) else 0 end)`,
    expenses: sql<string>`sum(case when ${transactionsTable.amount} > 0 and ${transactionsTable.taxDeductible} = true then ${transactionsTable.amount} else 0 end)`,
  })
    .from(transactionsTable)
    .where(and(gte(transactionsTable.date, yearStart), lte(transactionsTable.date, effectiveEnd), isNotNull(transactionsTable.entityId)))
    .groupBy(transactionsTable.entityId);

  let totalSEIncome = 0;
  const entityBreakdown = txRows.map((r) => {
    const rev = parseFloat(r.revenue ?? "0");
    const exp = parseFloat(r.expenses ?? "0");
    const netProfit = Math.max(0, rev - exp);
    const seTax = computeSETax(netProfit);
    const netSE = Math.max(0, netProfit - seTax / 2);
    totalSEIncome += netSE;
    const cfg = r.entityId ? configMap.get(r.entityId) : null;
    return {
      entityId: r.entityId,
      entityName: r.entityId ? (entityMap.get(r.entityId)?.name ?? "Unknown") : "Unknown",
      netProfit,
      businessStructure: cfg?.businessStructure ?? "sole_prop",
    };
  });

  const spouseW2 = parseFloat(profile.spouseW2Income ?? "0");
  const sepContributed = parseFloat(profile.sepIraContributionYtd ?? "0");
  const filingStatus = profile.filingStatus ?? "mfj";

  const halfSE = computeSETax(totalSEIncome) / 2;
  const healthDed = parseFloat(profile.healthInsurancePremiumAnnual ?? "0");
  const agi = Math.max(0, totalSEIncome + spouseW2 - halfSE - healthDed - sepContributed);
  const stdDed = getStdDeduction(filingStatus);
  const qbiEst = Math.min(totalSEIncome * 0.2, (agi - stdDed) * 0.2);
  const taxableIncome = Math.max(0, agi - stdDed - Math.max(0, qbiEst));
  const brackets = getBrackets(filingStatus);
  let marginalRatePct = 10;
  for (let i = brackets.length - 1; i >= 0; i--) {
    if (taxableIncome > brackets[i].min) { marginalRatePct = Math.round(brackets[i].rate * 100); break; }
  }
  const totalFedTax = applyBrackets(taxableIncome, brackets) + computeSETax(totalSEIncome);
  const stateTax = Math.max(0, agi - parseFloat(profile.statePersonalExemption ?? "11200")) * parseFloat(profile.stateRate ?? "0.0425");
  const effectiveRate = agi > 0 ? (totalFedTax + stateTax) / agi : 0;
  const mR = marginalRatePct / 100;

  const strategies: Strategy[] = [];

  // 1. S Corp Election
  const solePropEntities = entityBreakdown.filter((e) => (e.businessStructure === "sole_prop") && e.netProfit > 30000);
  const solePropTotal = solePropEntities.reduce((s, e) => s + e.netProfit, 0);
  if (solePropTotal > 40000) {
    const reasonableSalary = Math.min(solePropTotal * 0.45, 120000);
    const seTaxNow = computeSETax(solePropTotal);
    const seTaxAfter = computeSETax(reasonableSalary);
    const gross = seTaxNow - seTaxAfter;
    const net = Math.max(0, gross - 3200);
    strategies.push({
      id: "s_corp", title: "S Corp Election — Cut SE Tax on Distributions", category: "structure", priority: net > 10000 ? "high" : "medium",
      potentialSavings: Math.round(net), complexity: "high",
      summary: `Your sole-prop LLCs pay 15.3% SE tax on 100% of net profit (~$${Math.round(solePropTotal / 1000)}k). Elect S Corp: pay yourself a ~$${Math.round(reasonableSalary / 1000)}k W-2 salary — the remaining profit distributions are SE-tax-free. Saves ~$${Math.round(net / 1000)}k/year after costs.`,
      details: [
        `Sole-prop entities: ${solePropEntities.map((e) => e.entityName).join(", ")}`,
        `Total sole-prop net profit: $${Math.round(solePropTotal).toLocaleString()}`,
        `Current SE tax on full profit: $${Math.round(seTaxNow).toLocaleString()}`,
        `With S Corp (salary ~$${Math.round(reasonableSalary / 1000)}k): SE tax drops to ~$${Math.round(seTaxAfter).toLocaleString()}`,
        `Gross SE tax savings: $${Math.round(gross).toLocaleString()}`,
        `Est. annual costs (payroll service + Form 1120-S): ~$2,500–$3,500`,
        `Net annual savings: ~$${Math.round(net).toLocaleString()}`,
      ],
      implications: [
        "Must file Form 2553 by March 15 of the tax year to be effective — ask your accountant NOW if targeting current year",
        "Must pay yourself 'reasonable compensation' — IRS audits S Corp owners who pay themselves too little",
        "Adds payroll: biweekly runs, quarterly 941s, annual W-2s (Gusto/Rippling ~$50/month/entity)",
        "S Corp return (Form 1120-S) adds ~$800–$1,500 to your accountant's annual fee",
        "Solo 401k as S Corp: your $23,500 employee deferral applies to W-2 salary; employer match is 25% of W-2",
        "Your accountant's C Corp suggestion may outperform S Corp if you plan to retain profits long-term (see C Corp strategy)",
      ],
      actionSteps: [
        "Ask your accountant before March 15 — Form 2553 has a hard deadline",
        "Start with the highest-profit entity first; not all 5 LLCs may need it",
        "Set up Gusto or Rippling for payroll (~$50/month/entity)",
        "Model the right salary amount with your accountant — 'reasonable comp' is entity-specific",
      ],
    });
  }

  // 2. C Corp Income Retention
  if (effectiveRate > 0.28 || totalSEIncome > 150000) {
    const retainedExample = Math.min(totalSEIncome * 0.3, 200000);
    const personalTaxOnRetained = retainedExample * effectiveRate;
    const corpTaxOnRetained = retainedExample * 0.27; // 21% fed + 6% MI
    const annualSaving = Math.max(0, personalTaxOnRetained - corpTaxOnRetained);
    strategies.push({
      id: "c_corp", title: "C Corp at 21% vs Your ~49% Rate — Your Accountant's Recommendation", category: "structure", priority: "high",
      potentialSavings: Math.round(annualSaving * 0.5), complexity: "high",
      summary: `This is exactly what your accountant is describing. A C Corp pays a flat 21% federal tax on retained earnings. Your current combined effective rate (SE tax + income tax) is ~${Math.round(effectiveRate * 100)}%. Pay you + wife W-2 salaries (deductible to the corp) and let the rest compound at 21%. On $${Math.round(retainedExample / 1000)}k retained, you save ~$${Math.round(annualSaving / 2 / 1000)}k in taxes.`,
      details: [
        `Your combined effective rate: ~${Math.round(effectiveRate * 100)}% federal + 4.25% Michigan`,
        "C Corp federal rate: flat 21% on all retained corporate earnings",
        "Michigan C Corp: 6% corporate income tax (separate from your personal Michigan tax)",
        `Example: $${Math.round(retainedExample / 1000)}k retained → $${Math.round(retainedExample * 0.73 / 1000)}k after corp tax (21% fed + 6% MI) vs ~$${Math.round(retainedExample * (1 - effectiveRate) / 1000)}k after personal tax`,
        "Income splitting: pay you + wife W-2 salaries (deductible to corp) → two lower-bracket earners instead of one high-bracket one",
        `Your 1099 'effective rate': SE tax (15.3%) + federal income tax (~${marginalRatePct}%) + Michigan (4.25%) ≈ 49%+ on marginal dollars`,
        "1099 you keep: ~$0.51 per dollar; C Corp retained: ~$0.73 per dollar (before eventual distribution)",
      ],
      implications: [
        "Double taxation risk: If you pay dividends from C Corp → corp pays 21% + you pay 15–20% qualified dividend tax = ~37–41% total — worse than pass-through. AVOID dividends.",
        "SOLUTION: Pull money out as deductible W-2 salary (to you + wife) not as dividends",
        "Accumulated Earnings Tax (AET): IRS applies 20% penalty if retained earnings exceed 'reasonable business needs' (~$250k) without documented purpose",
        "Exit/sale: Consider Section 1202 QSBS — C Corp stock held 5+ years, up to 100% capital gains exclusion on sale (huge if you ever sell a business)",
        "Michigan: 6% corporate income tax on top of federal 21% = 27% combined corporate rate",
        "Annual costs: Form 1120 return adds ~$1,500–$3,000; plus payroll for you + wife",
        "Does NOT qualify for the 20% QBI deduction (C Corp income is not pass-through)",
      ],
      actionSteps: [
        "Ask your accountant for a 5-year model: How much income do you plan to retain vs take out personally?",
        "Model: C Corp pays you $80k + wife $50k W-2 (both deductible). What's left in corp? What's your combined personal tax?",
        "Research Section 1202 QSBS eligibility — if any entity could be sold in 5+ years, this changes the calculus dramatically",
        "Consider timing: Q1 start is cleanest; mid-year conversion has complex pro-rations",
        "Ask about a holding company structure: one C Corp at top with your LLCs as operating subsidiaries",
      ],
    });
  }

  // 3. Solo 401k
  const additionalVsSEP = Math.max(0, SOLO_401K_EMPLOYEE_MAX_2025 - Math.min(sepContributed, totalSEIncome * 0.25));
  const solo401kTaxSaving = additionalVsSEP * (mR + parseFloat(profile.stateRate ?? "0.0425"));
  strategies.push({
    id: "solo_401k", title: "Maximize Solo 401(k) — $23,500 Employee Deferral + Employer Match", category: "retirement", priority: "high",
    potentialSavings: Math.round(solo401kTaxSaving), complexity: "low",
    summary: `Solo 401(k) lets you contribute $23,500 as the "employee" regardless of profit level — then stack a 25% employer profit-sharing contribution on top, up to $70,000 total. Unlike SEP-IRA, you control both sides. Wife's Solo 401k through your LLC adds another $23,500. That's $140,000/year into tax-deferred accounts combined.`,
    details: [
      `Employee deferral 2025: $23,500 (regardless of profit level)`,
      `Employer profit-sharing: up to 25% of net SE compensation`,
      `Combined max: $70,000 per person (same cap as SEP-IRA, but with added $23,500 employee layer)`,
      `Your SEP-IRA contributed YTD: $${Math.round(sepContributed).toLocaleString()}`,
      `Additional Solo 401k room vs pure SEP-IRA: ~$${Math.round(additionalVsSEP).toLocaleString()} in employee deferral`,
      `Tax savings on additional deferral (${marginalRatePct}% federal + 4.25% MI): ~$${Math.round(solo401kTaxSaving).toLocaleString()}`,
      "Roth Solo 401k option: contribute employee deferral after-tax for tax-free retirement income",
      "Mega backdoor Roth: after-tax contributions + in-plan Roth conversion = another ~$46,500/year",
    ],
    implications: [
      "Cannot have a Solo 401(k) AND a SEP-IRA at the same employer in the same year — Solo 401k wins almost always",
      "Must establish Solo 401k plan by December 31 — you can't open it after year-end for that year",
      "Employee deferrals: must be made by Dec 31; employer contributions can wait until Oct 15 (extended due date)",
      "For S Corp: employee deferral is based on your W-2 salary, not total profit — salary amount matters",
      "Pro-rata rule: Roll any existing SEP-IRA / Traditional IRA balances into your Solo 401k before doing backdoor Roth",
      "Best providers: Fidelity (free, self-directed, accepts rollovers), Vanguard — both have clean Solo 401k plans",
    ],
    actionSteps: [
      "Open Solo 401(k) at Fidelity before December 31 — takes 15 minutes online, zero cost",
      "Roll over any existing SEP-IRA balance into the new Solo 401k (eliminates pro-rata rule issues for backdoor Roth)",
      `Contribute $23,500 employee deferral before Dec 31; employer contribution by Oct 15 (tax return due)`,
      "Set up wife's Solo 401k once she's on payroll — another $23,500 employee deferral for her",
      "Consider Roth vs traditional split: if this year has high deductions pushing you lower, make it Roth",
    ],
  });

  // 4. Spouse payroll
  if (spouseW2 < 80000) {
    const spouseSalary = 50000;
    const seTaxSavingOnShift = computeSETax(spouseSalary) * 0.6;
    const spouseRetirementSaving = SOLO_401K_EMPLOYEE_MAX_2025 * mR;
    strategies.push({
      id: "spouse_payroll", title: "Employ Wife — Income Splitting + Her Own $23,500 401(k)", category: "structure", priority: "high",
      potentialSavings: Math.round(seTaxSavingOnShift + spouseRetirementSaving), complexity: "medium",
      summary: `Pay your wife a W-2 salary ($40–60k) for real work — bookkeeping, office admin, client coordination. Her salary is deductible to the LLC. She gets her own $23,500 Solo 401(k). Family health insurance goes through the business. Multiple wins: income splitting, another retirement account, and fully deductible benefits.`,
      details: [
        "Pay wife W-2 wage for real, documented work: bookkeeping, admin, marketing, scheduling",
        "Typical range: $40,000–$60,000/year for 20–30 hrs/week",
        `Business deduction: ~$50k salary reduces LLC's taxable SE income`,
        `SE tax savings from income shift: ~$${Math.round(seTaxSavingOnShift).toLocaleString()}`,
        "Wife's Solo 401(k): $23,500 employee deferral (additional $7,500 catch-up if 50+)",
        `Tax savings on her 401k deferral: ~$${Math.round(spouseRetirementSaving).toLocaleString()}`,
        "Family health insurance: 100% deductible business expense through the employing entity",
        "Social Security: wife accrues her own SS wage history — her own retirement benefit",
      ],
      implications: [
        "Must be real, documented work — job description, hours log, email records; IRS audits spousal employment",
        "Employer FICA: you pay 7.65% on her salary (~$3,825 on $50k) — build into budget",
        "If wife is a 50%+ owner of the entity: she's treated as self-employed, not an employee — pick an entity where she has no ownership, or restructure",
        "Her W-2 from your LLC stacks with any other W-2 job she has — coordinate withholding",
        "401k limit is per-person across ALL employers: $23,500 combined across her current W-2 job + your LLC",
        "Your accountant must sign off on 'reasonable compensation' — document the role carefully",
      ],
      actionSteps: [
        "Write a real job description: 30 hrs/week, duties, pay rate — keep it on file",
        "Add wife to payroll in Gusto or Rippling; set up her direct deposit and W-4",
        "Open a Solo 401k at Fidelity in her name linked to the employing LLC",
        "Route family health insurance as employer-paid benefit through the employing entity",
        "Keep time logs and work samples as documentation",
      ],
    });
  }

  // 5. Augusta Rule
  const augustaDayRate = 750;
  const augustaIncome = augustaDayRate * 14;
  const augustaBizDeduction = augustaIncome * mR;
  strategies.push({
    id: "augusta_rule", title: "Augusta Rule (§280A) — $10,500 Tax-Free From Your Own Business", category: "deduction", priority: "medium",
    potentialSavings: Math.round(augustaIncome + augustaBizDeduction), complexity: "low",
    summary: `Named after Augusta National (whose members rented their homes to sponsors tax-free). Under IRC §280A, renting your home to your business for ≤14 days/year is 100% tax-free to you — AND the business deducts it. $750/day × 14 days = $10,500 moving from taxable business income to your tax-free pocket.`,
    details: [
      "IRC §280A(g): If you rent your home 14 or fewer days per year, ALL rental income is excluded from your gross income",
      `At $750/day (conservative market rate for a meeting space) × 14 days: $${augustaIncome.toLocaleString()} tax-free personal income`,
      `Business deduction: $${augustaIncome.toLocaleString()} × ${marginalRatePct}% marginal rate = ~$${Math.round(augustaBizDeduction).toLocaleString()} in federal tax savings`,
      `Total benefit: $${augustaIncome.toLocaleString()} tax-free + ~$${Math.round(augustaBizDeduction).toLocaleString()} in deductions = ~$${Math.round(augustaIncome + augustaBizDeduction).toLocaleString()} combined`,
      "Use for: quarterly strategy sessions, board meetings, employee training, client events, team retreats",
      "Fair market rate: compare to Peerspace event listings, hotel conference rooms, local event venues",
    ],
    implications: [
      "Must be legitimate, documented business use — written meeting agendas + attendee lists are essential",
      "Must charge fair market value — get 2–3 comps from Peerspace.com or local hotel conference room rates",
      "Do NOT deduct rental expenses against this income — the §280A exclusion works exactly because it's clean: income is excluded, expenses are not deducted",
      "This is SEPARATE from your home office deduction — don't mix them",
      "Personal tax return: rental income does NOT appear on Schedule E; simply excluded. Business books: record as 'facility rental expense.'",
      "Michigan: follows federal treatment; this income is not taxable in Michigan either",
      "IRS scrutiny level: moderate — documentation is your protection",
    ],
    actionSteps: [
      "Look up comparable conference room/meeting space rates on Peerspace.com in your area",
      "Draft a simple rental agreement between you (individual landlord) and your LLC (tenant)",
      "Schedule 12–14 documented business meetings/sessions at your home — put them on the calendar now",
      "Send monthly invoices from yourself to the LLC; LLC pays you by check or bank transfer",
      "Keep: rental agreement, invoices, meeting agendas, attendee lists, photos of setup",
      "Brief your accountant: they'll handle §280A exclusion on your 1040 — it's straightforward",
    ],
  });

  // 6. Backdoor Roth
  if (agi > ROTH_PHASEOUT_MFJ_2025) {
    strategies.push({
      id: "backdoor_roth", title: "Backdoor Roth IRA — $14,000/Year Into Tax-Free Growth", category: "investment", priority: "medium",
      potentialSavings: null, complexity: "low",
      summary: `At your income (~$${Math.round(agi / 1000)}k AGI), direct Roth IRA contributions phase out at $236,000. But the backdoor is legal and clean: contribute $7,000 each (you + wife) to a nondeductible Traditional IRA, then immediately convert to Roth. Zero taxes owed if done correctly. $14,000/year compounding forever tax-free.`,
      details: [
        `Your AGI (~$${Math.round(agi / 1000)}k) exceeds the $236,000 MFJ Roth phase-out threshold`,
        "Backdoor Roth: $7,000/person → nondeductible Traditional IRA → immediate Roth conversion",
        "Total: $14,000/year (you + wife) — $16,000 if either is age 50+",
        "Tax on conversion: $0 if no pre-tax IRA balances exist (pro-rata rule)",
        "Mega backdoor (Solo 401k): after-tax contributions + in-plan Roth conversion = up to $46,500 more/year",
        "Long-term: Roth grows 100% tax-free; no required minimum distributions (RMDs)",
      ],
      implications: [
        "Pro-rata rule: If you have ANY pre-tax Traditional IRA/SEP-IRA/SIMPLE IRA balances → roll them into your Solo 401k first (Solo 401k accepts IRA rollovers); otherwise the conversion is partially taxable",
        "Form 8606: Your accountant tracks nondeductible IRA contributions; without it you'd pay tax twice on the same dollars",
        "Best timing: January — contribute and convert same day, avoid market fluctuation issues",
        "5-year Roth clock: Roth IRA must be held 5 years for tax-free withdrawals; conversions each have their own 5-year clock",
        "This is annual — not a one-time move. Do it every year by April 15",
      ],
      actionSteps: [
        "First: Do you have any pre-tax IRA balances? If yes → roll to Solo 401k before proceeding",
        "Open Traditional IRA at Fidelity (10 min, free) — contribute $7,000 each",
        "Same day or next business day: convert Traditional IRA to Roth IRA (2-click process at Fidelity)",
        "Tell your accountant: 'I made a $7,000 nondeductible IRA contribution and immediately converted to Roth' — they file Form 8606",
        "Set a January 1 calendar reminder every year — make this automatic",
      ],
    });
  }

  // 7. QBI threshold
  if (agi > 350000) {
    const qbiAtRisk = agi > QBI_PHASEOUT_MFJ_2025;
    const qbiRoom = Math.max(0, QBI_PHASEOUT_MFJ_2025 - agi);
    const qbiValue = Math.round(totalSEIncome * 0.2 * mR);
    strategies.push({
      id: "qbi_protect", title: `${qbiAtRisk ? "Recover" : "Protect"} Your 20% QBI Deduction — Worth ~$${Math.round(qbiValue / 1000)}k in Tax Savings`, category: "deduction", priority: qbiAtRisk ? "high" : "medium",
      potentialSavings: qbiValue, complexity: "medium",
      summary: `The 20% Qualified Business Income deduction phases out above $394,600 AGI (MFJ 2025). ${qbiAtRisk ? `Your AGI appears to be above this — you may be losing part of this deduction.` : `You're ~$${Math.round(qbiRoom / 1000)}k below the limit.`} Every dollar of AGI reduction saves you $0.20 in QBI deduction PLUS your marginal income tax rate — a double win.`,
      details: [
        `Your estimated AGI: ~$${Math.round(agi / 1000)}k`,
        `QBI phase-out threshold (MFJ 2025): $394,600`,
        `QBI phase-out complete (SSTB): $494,600 — above this, service businesses get zero QBI`,
        `Your potential QBI deduction (20% of SE income): ~$${Math.round(totalSEIncome * 0.2 / 1000)}k`,
        `Tax value of full QBI deduction at ${marginalRatePct}% bracket: ~$${Math.round(qbiValue / 1000)}k`,
        "Best AGI reducers: Solo 401k ($70k max), SEP-IRA ($70k), health insurance, home office",
        "Double benefit: $1 into Solo 401k saves $0." + marginalRatePct + " income tax + $0.04–0.08 QBI deduction",
      ],
      implications: [
        "Service businesses (consulting, financial services, law) are 'Specified Service Trades' (SSTB) — they lose QBI completely above $494,600",
        "Non-service businesses get modified QBI above the threshold (based on W-2 wages paid or qualified property)",
        "C Corp income does NOT qualify for QBI — weigh this against C Corp's 21% rate benefit",
        "Michigan has no QBI equivalent — this is federal only",
        "Income timing: if income is lumpy, consider deferring late-year invoices to January to stay below threshold",
      ],
      actionSteps: [
        "Max Solo 401k first — each $1,000 in contributions saves ~$" + Math.round(1000 * (mR + 0.0425 + 0.04)) + " in combined taxes and QBI benefit",
        "Ask your accountant which entities are SSTBs — crucial for above-threshold planning",
        "Consider timing large Q4 invoices to shift into January if you're approaching $394k",
        "Review all above-the-line deductions with your accountant before year-end",
      ],
    });
  }

  const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
  strategies.sort((a, b) => (priorityOrder[a.priority] ?? 1) - (priorityOrder[b.priority] ?? 1));

  res.json({
    year, strategies,
    totalPotentialSavings: Math.round(strategies.reduce((s, st) => s + (st.potentialSavings ?? 0), 0)),
    agi: Math.round(agi),
    effectiveRate: Math.round(effectiveRate * 100 * 10) / 10,
    marginalRate: marginalRatePct,
    totalSEIncome: Math.round(totalSEIncome),
    spouseW2: Math.round(spouseW2),
  });
});

export default router;
