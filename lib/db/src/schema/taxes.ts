import { pgTable, serial, text, integer, numeric, boolean, date, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

// One row per tax year (household)
export const taxProfileTable = pgTable("tax_profile", {
  id: serial("id").primaryKey(),
  taxYear: integer("tax_year").notNull().unique(),
  filingStatus: text("filing_status").notNull().default("mfj"), // mfj | single | hoh
  spouseW2Income: numeric("spouse_w2_income", { precision: 12, scale: 2 }).notNull().default("0"),
  priorYearTaxFederal: numeric("prior_year_tax_federal", { precision: 12, scale: 2 }).notNull().default("0"),
  priorYearTaxState: numeric("prior_year_tax_state", { precision: 12, scale: 2 }).notNull().default("0"),
  stateName: text("state_name").notNull().default("michigan"),
  stateRate: numeric("state_rate", { precision: 5, scale: 4 }).notNull().default("0.0425"),
  statePersonalExemption: numeric("state_personal_exemption", { precision: 10, scale: 2 }).notNull().default("11200"), // MFJ MI = 2 × $5,600
  healthInsurancePremiumAnnual: numeric("health_insurance_premium_annual", { precision: 12, scale: 2 }).notNull().default("0"),
  sepIraContributionYtd: numeric("sep_ira_contribution_ytd", { precision: 12, scale: 2 }).notNull().default("0"),
  homeOfficeSqFt: numeric("home_office_sq_ft", { precision: 8, scale: 1 }).notNull().default("0"),
  homeTotalSqFt: numeric("home_total_sq_ft", { precision: 8, scale: 1 }).notNull().default("0"),
  homeAnnualRentMortgage: numeric("home_annual_rent_mortgage", { precision: 12, scale: 2 }).notNull().default("0"),
  homeAnnualUtilities: numeric("home_annual_utilities", { precision: 12, scale: 2 }).notNull().default("0"),
  useItemized: boolean("use_itemized").notNull().default(false),
  itemizedDeductions: numeric("itemized_deductions", { precision: 12, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

// Per-entity tax configuration
export const taxEntityConfigTable = pgTable("tax_entity_configs", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().unique().references(() => entitiesTable.id, { onDelete: "cascade" }),
  businessStructure: text("business_structure").notNull().default("sole_prop"), // sole_prop | s_corp | partnership | c_corp
  scorporationSalary: numeric("scorporation_salary", { precision: 12, scale: 2 }).notNull().default("0"), // officer W-2 salary if s_corp
  isQbiEligible: boolean("is_qbi_eligible").notNull().default(true), // qualified business income deduction (20%)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

// Quarterly estimated tax payments made
export const quarterlyPaymentsTable = pgTable("quarterly_payments", {
  id: serial("id").primaryKey(),
  taxYear: integer("tax_year").notNull(),
  quarter: integer("quarter").notNull(), // 1, 2, 3, 4
  jurisdiction: text("jurisdiction").notNull().default("federal"), // federal | state
  amountPaid: numeric("amount_paid", { precision: 12, scale: 2 }).notNull(),
  paymentDate: date("payment_date", { mode: "string" }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Manual tax adjustments (income or deductions not in transactions)
export const taxAdjustmentsTable = pgTable("tax_adjustments", {
  id: serial("id").primaryKey(),
  taxYear: integer("tax_year").notNull(),
  itemType: text("item_type").notNull(), // income | deduction
  category: text("category").notNull(), // "Other 1099 Income" | "Home Office" | "Health Insurance" | "Retirement Contribution" | "Other Deduction" etc.
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  appliesTo: text("applies_to").notNull().default("both"), // federal | state | both
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type TaxProfile = typeof taxProfileTable.$inferSelect;
export type TaxEntityConfig = typeof taxEntityConfigTable.$inferSelect;
export type QuarterlyPayment = typeof quarterlyPaymentsTable.$inferSelect;
export type TaxAdjustment = typeof taxAdjustmentsTable.$inferSelect;
