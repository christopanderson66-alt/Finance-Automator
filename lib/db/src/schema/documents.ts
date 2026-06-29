import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

export const documentsTable = pgTable("documents", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  taxYear: integer("tax_year"),
  location: text("location").notNull(),
  entityId: integer("entity_id").references(() => entitiesTable.id),
  notes: text("notes"),
  lastVerifiedDate: text("last_verified_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
