import { pgTable, serial, text, numeric, integer, date, boolean, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";
import { businessLoansTable } from "./business-loans";

// Depreciable assets — buildings, equipment, vehicles, improvements
export const depreciationSchedulesTable = pgTable("depreciation_schedules", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  assetName: text("asset_name").notNull(),
  assetType: text("asset_type").notNull().default("equipment"), // building_commercial | building_residential | equipment | vehicle | improvement | other
  costBasis: numeric("cost_basis", { precision: 14, scale: 2 }).notNull(),
  placedInServiceDate: date("placed_in_service_date", { mode: "string" }).notNull(),
  depreciationMethod: text("depreciation_method").notNull().default("macrs_7"), // macrs_5 | macrs_7 | macrs_39 | macrs_27_5 | section_179 | straight_line | bonus
  usefulLifeYears: numeric("useful_life_years", { precision: 5, scale: 1 }), // for straight_line only
  section179Amount: numeric("section_179_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  bonusDepreciationPct: numeric("bonus_depreciation_pct", { precision: 5, scale: 4 }).notNull().default("0"), // e.g. 0.60 for 60%
  disposalDate: date("disposal_date", { mode: "string" }),
  disposalAmount: numeric("disposal_amount", { precision: 14, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

// Actual interest paid on business loans, per tax year (from lender year-end statement or Form 1098)
export const loanInterestLogsTable = pgTable("loan_interest_logs", {
  id: serial("id").primaryKey(),
  loanId: integer("loan_id").notNull().references(() => businessLoansTable.id, { onDelete: "cascade" }),
  taxYear: integer("tax_year").notNull(),
  interestPaid: numeric("interest_paid", { precision: 14, scale: 2 }).notNull(),
  source: text("source").notNull().default("manual"), // manual | form_1098 | statement
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Credit card debt tracker
export const creditCardDebtsTable = pgTable("credit_card_debts", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  cardName: text("card_name").notNull(),
  lenderName: text("lender_name").notNull(),
  last4: text("last4"),
  currentBalance: numeric("current_balance", { precision: 14, scale: 2 }).notNull().default("0"),
  creditLimit: numeric("credit_limit", { precision: 14, scale: 2 }),
  interestRate: numeric("interest_rate", { precision: 6, scale: 4 }).notNull().default("0"), // APR as decimal
  minimumPayment: numeric("minimum_payment", { precision: 10, scale: 2 }),
  isBusinessCard: boolean("is_business_card").notNull().default(true), // determines deductibility
  ytdInterestPaid: numeric("ytd_interest_paid", { precision: 14, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("active"), // active | paid_off | closed
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type DepreciationSchedule = typeof depreciationSchedulesTable.$inferSelect;
export type NewDepreciationSchedule = typeof depreciationSchedulesTable.$inferInsert;
export type LoanInterestLog = typeof loanInterestLogsTable.$inferSelect;
export type CreditCardDebt = typeof creditCardDebtsTable.$inferSelect;
