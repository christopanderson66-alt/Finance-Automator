import { pgTable, serial, text, numeric, integer, boolean, date, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

export const netWorthEntriesTable = pgTable("net_worth_entries", {
  id: serial("id").primaryKey(),
  entryDate: date("entry_date", { mode: "string" }).notNull(),
  entryType: text("entry_type").notNull(),
  category: text("category").notNull(),
  name: text("name").notNull(),
  value: numeric("value", { precision: 14, scale: 2 }).notNull(),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  isManual: boolean("is_manual").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type NetWorthEntry = typeof netWorthEntriesTable.$inferSelect;
export type NewNetWorthEntry = typeof netWorthEntriesTable.$inferInsert;
