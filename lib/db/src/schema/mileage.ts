import { pgTable, serial, text, numeric, integer, date, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

export const mileageLogsTable = pgTable("mileage_logs", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  tripDate: date("trip_date", { mode: "string" }).notNull(),
  startLocation: text("start_location").notNull().default(""),
  endLocation: text("end_location").notNull().default(""),
  miles: numeric("miles", { precision: 8, scale: 1 }).notNull(),
  purpose: text("purpose").notNull(),
  deductionRatePerMile: numeric("deduction_rate_per_mile", { precision: 5, scale: 4 }).notNull().default("0.6700"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type MileageLog = typeof mileageLogsTable.$inferSelect;
export type NewMileageLog = typeof mileageLogsTable.$inferInsert;
