import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { categoriesTable } from "./categories";
import { entitiesTable } from "./entities";

export const taggingRulesTable = pgTable("tagging_rules", {
  id: serial("id").primaryKey(),
  merchantPattern: text("merchant_pattern").notNull(),
  categoryId: integer("category_id").references(() => categoriesTable.id, { onDelete: "set null" }),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  txType: text("tx_type"),
  taxDeductible: boolean("tax_deductible").notNull().default(false),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type TaggingRule = typeof taggingRulesTable.$inferSelect;
export type NewTaggingRule = typeof taggingRulesTable.$inferInsert;
