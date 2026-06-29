import { pgTable, serial, integer, numeric, timestamp } from "drizzle-orm/pg-core";

export const retirementProfileTable = pgTable("retirement_profile", {
  id: serial("id").primaryKey(),
  currentAge: integer("current_age").notNull(),
  targetRetirementAge: integer("target_retirement_age").notNull().default(65),
  currentSavings: numeric("current_savings", { precision: 14, scale: 2 }).notNull().default("0"),
  monthlyContribution: numeric("monthly_contribution", { precision: 10, scale: 2 }).notNull().default("0"),
  targetAnnualIncome: numeric("target_annual_income", { precision: 14, scale: 2 }).notNull().default("80000"),
  expectedReturnPct: numeric("expected_return_pct", { precision: 5, scale: 2 }).notNull().default("7"),
  inflationPct: numeric("inflation_pct", { precision: 5, scale: 2 }).notNull().default("3"),
  socialSecurityMonthly: numeric("social_security_monthly", { precision: 10, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type RetirementProfile = typeof retirementProfileTable.$inferSelect;
export type NewRetirementProfile = typeof retirementProfileTable.$inferInsert;
