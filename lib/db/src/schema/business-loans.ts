import { pgTable, serial, text, numeric, integer, date, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

export const businessLoansTable = pgTable("business_loans", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  borrowerEntityId: integer("borrower_entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  loanName: text("loan_name").notNull(),
  lenderName: text("lender_name").notNull(),
  loanType: text("loan_type").notNull().default("external"),
  originalPrincipal: numeric("original_principal", { precision: 14, scale: 2 }).notNull(),
  currentBalance: numeric("current_balance", { precision: 14, scale: 2 }).notNull(),
  interestRate: numeric("interest_rate", { precision: 6, scale: 4 }).notNull().default("0"),
  termMonths: integer("term_months"),
  startDate: date("start_date", { mode: "string" }).notNull(),
  maturityDate: date("maturity_date", { mode: "string" }),
  monthlyPayment: numeric("monthly_payment", { precision: 14, scale: 2 }),
  nextPaymentDate: date("next_payment_date", { mode: "string" }),
  status: text("status").notNull().default("active"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type BusinessLoan = typeof businessLoansTable.$inferSelect;
export type InsertBusinessLoan = typeof businessLoansTable.$inferInsert;
