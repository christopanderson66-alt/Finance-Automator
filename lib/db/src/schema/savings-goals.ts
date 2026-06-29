import { pgTable, serial, text, numeric, integer, date, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

export const savingsGoalsTable = pgTable("savings_goals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).notNull(),
  currentAmount: numeric("current_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  targetDate: date("target_date", { mode: "string" }),
  color: text("color").notNull().default("#6366f1"),
  status: text("status").notNull().default("active"),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type SavingsGoal = typeof savingsGoalsTable.$inferSelect;
export type NewSavingsGoal = typeof savingsGoalsTable.$inferInsert;
