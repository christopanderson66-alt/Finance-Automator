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

export default router;
