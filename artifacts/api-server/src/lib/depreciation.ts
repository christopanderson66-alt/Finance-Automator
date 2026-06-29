// MACRS half-year convention tables
export const MACRS_5 = [0.20, 0.32, 0.192, 0.1152, 0.1152, 0.0576];
export const MACRS_7 = [0.1429, 0.2449, 0.1749, 0.1249, 0.0893, 0.0892, 0.0893, 0.0446];

// 27.5-yr residential — first-year rate by month placed in service (mid-month convention)
const MACRS_27_5_FIRST = [
  0.03485, 0.03182, 0.02879, 0.02576, 0.02273, 0.01970,
  0.01667, 0.01364, 0.01061, 0.00758, 0.00455, 0.00152,
];
// 39-yr commercial — first-year rate by month
const MACRS_39_FIRST = [
  0.02461, 0.02247, 0.02033, 0.01819, 0.01605, 0.01391,
  0.01177, 0.00963, 0.00749, 0.00535, 0.00321, 0.00107,
];

export type AssetInput = {
  costBasis: string;
  placedInServiceDate: string;
  depreciationMethod: string;
  usefulLifeYears: string | null;
  section179Amount: string;
  bonusDepreciationPct: string;
  disposalDate: string | null;
};

export type DepResult = {
  annual: number;
  accumulated: number;
  remainingBasis: number;
  fullyDepreciated: boolean;
};

export function computeAnnualDepreciation(asset: AssetInput, taxYear: number): DepResult {
  const cost = parseFloat(asset.costBasis);
  const serviceDate = new Date(asset.placedInServiceDate);
  const serviceYear = serviceDate.getFullYear();
  const serviceMonth = serviceDate.getMonth(); // 0-indexed
  const method = asset.depreciationMethod;
  const section179 = parseFloat(asset.section179Amount ?? "0");
  const bonusPct = parseFloat(asset.bonusDepreciationPct ?? "0");

  if (taxYear < serviceYear) return { annual: 0, accumulated: 0, remainingBasis: cost, fullyDepreciated: false };
  if (asset.disposalDate && new Date(asset.disposalDate).getFullYear() < taxYear) {
    return { annual: 0, accumulated: cost, remainingBasis: 0, fullyDepreciated: true };
  }

  const yearIndex = taxYear - serviceYear;
  const basisAfter179 = Math.max(0, cost - section179);
  const bonusAmount = basisAfter179 * bonusPct;
  const macrsBase = basisAfter179 - bonusAmount;

  const sumMacrs = (rates: number[], upTo: number) =>
    rates.slice(0, upTo).reduce((s, r) => s + r * macrsBase, 0);

  let annual = 0;
  let accumulated = 0;

  if (method === "section_179") {
    annual = taxYear === serviceYear ? cost : 0;
    accumulated = taxYear >= serviceYear ? cost : 0;
  } else if (method === "macrs_5" || method === "macrs_7") {
    const rates = method === "macrs_5" ? MACRS_5 : MACRS_7;
    const macrsAnnual = yearIndex < rates.length ? rates[yearIndex] * macrsBase : 0;
    const firstYearExtras = bonusAmount + section179;
    annual = macrsAnnual + (taxYear === serviceYear ? firstYearExtras : 0);
    accumulated = sumMacrs(rates, yearIndex) + firstYearExtras;
    if (taxYear === serviceYear) accumulated = annual;
  } else if (method === "macrs_27_5") {
    const fullRate = 1 / 27.5;
    annual = taxYear === serviceYear
      ? cost * MACRS_27_5_FIRST[serviceMonth]
      : yearIndex <= 27 ? cost * fullRate : 0;
    const fy = cost * MACRS_27_5_FIRST[serviceMonth];
    accumulated = taxYear === serviceYear ? fy : fy + Math.min(yearIndex - 1, 27) * cost * fullRate;
  } else if (method === "macrs_39") {
    const fullRate = 1 / 39;
    annual = taxYear === serviceYear
      ? cost * MACRS_39_FIRST[serviceMonth]
      : yearIndex <= 39 ? cost * fullRate : 0;
    const fy = cost * MACRS_39_FIRST[serviceMonth];
    accumulated = taxYear === serviceYear ? fy : fy + Math.min(yearIndex - 1, 38) * cost * fullRate;
  } else if (method === "straight_line") {
    const life = parseFloat(asset.usefulLifeYears ?? "5");
    const yrRate = cost / life;
    annual = (taxYear === serviceYear || yearIndex === Math.ceil(life)) ? yrRate / 2 : (yearIndex < Math.ceil(life) ? yrRate : 0);
    accumulated = Math.min(yearIndex * yrRate, cost);
  } else if (method === "bonus") {
    const firstYearExtras = bonusAmount + section179;
    const macrsAnnual = yearIndex < MACRS_7.length ? MACRS_7[yearIndex] * macrsBase : 0;
    annual = taxYear === serviceYear ? firstYearExtras : macrsAnnual;
    accumulated = taxYear === serviceYear ? annual : firstYearExtras + sumMacrs(MACRS_7, yearIndex);
  }

  const remaining = Math.max(0, cost - Math.min(accumulated, cost));
  return {
    annual: Math.round(annual * 100) / 100,
    accumulated: Math.round(Math.min(accumulated, cost) * 100) / 100,
    remainingBasis: Math.round(remaining * 100) / 100,
    fullyDepreciated: remaining <= 0,
  };
}
