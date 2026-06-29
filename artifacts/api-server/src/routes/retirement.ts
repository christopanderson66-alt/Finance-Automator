import { Router, type IRouter } from "express";
import { db, retirementProfileTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth";

const router: IRouter = Router();

function calcProjection(profile: {
  currentAge: number;
  targetRetirementAge: number;
  currentSavings: number;
  monthlyContribution: number;
  targetAnnualIncome: number;
  expectedReturnPct: number;
  inflationPct: number;
  socialSecurityMonthly: number;
}) {
  const {
    currentAge, targetRetirementAge, currentSavings, monthlyContribution,
    targetAnnualIncome, expectedReturnPct, inflationPct, socialSecurityMonthly,
  } = profile;

  const r = expectedReturnPct / 100;
  const monthlyRate = r / 12;
  const annualSS = socialSecurityMonthly * 12;
  const incomeNeeded = Math.max(0, targetAnnualIncome - annualSS);
  const fireNumber = incomeNeeded * 25;

  const yearsToTarget = Math.max(0, targetRetirementAge - currentAge);

  let balance = currentSavings;
  const chartData: Array<{ age: number; balance: number; contributions: number; fireNumber: number }> = [];
  let yearsToFire = null as number | null;
  let totalContributions = currentSavings;

  for (let year = 0; year <= Math.max(yearsToTarget + 10, 40); year++) {
    chartData.push({
      age: currentAge + year,
      balance: Math.round(balance),
      contributions: Math.round(totalContributions),
      fireNumber: Math.round(fireNumber),
    });
    if (yearsToFire === null && balance >= fireNumber) {
      yearsToFire = year;
    }
    const annualContrib = monthlyContribution * 12;
    balance = balance * (1 + r) + annualContrib;
    totalContributions += annualContrib;
    if (currentAge + year >= 90) break;
  }

  const balanceAtTarget = chartData.find((d) => d.age === targetRetirementAge)?.balance ?? 0;
  const progressPct = fireNumber > 0 ? Math.min(100, (currentSavings / fireNumber) * 100) : 0;
  const fireAge = yearsToFire !== null ? currentAge + yearsToFire : null;

  return { fireNumber, balanceAtTarget, progressPct, fireAge, yearsToFire, chartData, incomeNeeded, annualSS };
}

router.get("/retirement/profile", async (req, res): Promise<void> => {
  const rows = await db.select().from(retirementProfileTable).limit(1);
  const profile = rows[0] ?? null;
  if (!profile) { res.json(null); return; }
  res.json({
    ...profile,
    currentSavings: parseFloat(profile.currentSavings),
    monthlyContribution: parseFloat(profile.monthlyContribution),
    targetAnnualIncome: parseFloat(profile.targetAnnualIncome),
    expectedReturnPct: parseFloat(profile.expectedReturnPct),
    inflationPct: parseFloat(profile.inflationPct),
    socialSecurityMonthly: parseFloat(profile.socialSecurityMonthly),
  });
});

router.post("/retirement/profile", requireAdmin, async (req, res): Promise<void> => {
  const {
    currentAge, targetRetirementAge, currentSavings, monthlyContribution,
    targetAnnualIncome, expectedReturnPct, inflationPct, socialSecurityMonthly,
  } = req.body as {
    currentAge: number;
    targetRetirementAge?: number;
    currentSavings?: number;
    monthlyContribution?: number;
    targetAnnualIncome?: number;
    expectedReturnPct?: number;
    inflationPct?: number;
    socialSecurityMonthly?: number;
  };

  if (!currentAge) { res.status(400).json({ error: "currentAge required" }); return; }

  const existing = await db.select().from(retirementProfileTable).limit(1);

  const values = {
    currentAge,
    targetRetirementAge: targetRetirementAge ?? 65,
    currentSavings: String(currentSavings ?? 0),
    monthlyContribution: String(monthlyContribution ?? 0),
    targetAnnualIncome: String(targetAnnualIncome ?? 80000),
    expectedReturnPct: String(expectedReturnPct ?? 7),
    inflationPct: String(inflationPct ?? 3),
    socialSecurityMonthly: String(socialSecurityMonthly ?? 0),
  };

  let profile;
  if (existing.length > 0) {
    [profile] = await db.update(retirementProfileTable).set(values).where(eq(retirementProfileTable.id, existing[0].id)).returning();
  } else {
    [profile] = await db.insert(retirementProfileTable).values(values).returning();
  }

  if (!profile) { res.status(500).json({ error: "Failed" }); return; }
  res.json({
    ...profile,
    currentSavings: parseFloat(profile.currentSavings),
    monthlyContribution: parseFloat(profile.monthlyContribution),
    targetAnnualIncome: parseFloat(profile.targetAnnualIncome),
    expectedReturnPct: parseFloat(profile.expectedReturnPct),
    inflationPct: parseFloat(profile.inflationPct),
    socialSecurityMonthly: parseFloat(profile.socialSecurityMonthly),
  });
});

router.get("/retirement/projection", async (req, res): Promise<void> => {
  const rows = await db.select().from(retirementProfileTable).limit(1);
  const profile = rows[0];
  if (!profile) { res.json(null); return; }

  const projection = calcProjection({
    currentAge: profile.currentAge,
    targetRetirementAge: profile.targetRetirementAge,
    currentSavings: parseFloat(profile.currentSavings),
    monthlyContribution: parseFloat(profile.monthlyContribution),
    targetAnnualIncome: parseFloat(profile.targetAnnualIncome),
    expectedReturnPct: parseFloat(profile.expectedReturnPct),
    inflationPct: parseFloat(profile.inflationPct),
    socialSecurityMonthly: parseFloat(profile.socialSecurityMonthly),
  });

  res.json(projection);
});

export default router;
