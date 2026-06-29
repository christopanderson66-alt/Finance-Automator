import { pgTable, serial, text, numeric, date, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const retirementAccountsTable = pgTable("retirement_accounts", {
  id: serial("id").primaryKey(),
  accountName: text("account_name").notNull(),
  accountType: text("account_type").notNull(), // sep_ira | solo_401k | roth_ira | traditional_ira | spouse_401k | spouse_roth_ira | hsa | taxable_brokerage | cash_savings | pension | other
  whose: text("whose").notNull().default("self"), // self | spouse | joint
  institution: text("institution"),
  currentBalance: numeric("current_balance", { precision: 14, scale: 2 }).notNull().default("0"),
  asOfDate: date("as_of_date", { mode: "string" }).notNull(),
  includeInFireCalc: boolean("include_in_fire_calc").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const retirementContributionsTable = pgTable("retirement_contributions", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull().references(() => retirementAccountsTable.id, { onDelete: "cascade" }),
  taxYear: integer("tax_year").notNull(),
  amountContributed: numeric("amount_contributed", { precision: 12, scale: 2 }).notNull(),
  contributionDate: date("contribution_date", { mode: "string" }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type RetirementAccount = typeof retirementAccountsTable.$inferSelect;
export type RetirementContribution = typeof retirementContributionsTable.$inferSelect;
