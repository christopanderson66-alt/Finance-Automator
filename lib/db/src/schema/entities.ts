import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const entitiesTable = pgTable("entities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#6366f1"),
  spouseVisible: boolean("spouse_visible").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Entity = typeof entitiesTable.$inferSelect;
export type InsertEntity = typeof entitiesTable.$inferInsert;
