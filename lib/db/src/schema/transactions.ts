import { pgTable, serial, text, timestamp, integer, numeric, boolean, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { accountsTable } from "./accounts";
import { categoriesTable } from "./categories";
import { entitiesTable } from "./entities";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull().references(() => accountsTable.id, { onDelete: "cascade" }),
  categoryId: integer("category_id").references(() => categoriesTable.id, { onDelete: "set null" }),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  plaidTransactionId: text("plaid_transaction_id").notNull().unique(),
  merchantName: text("merchant_name").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  date: date("date", { mode: "string" }).notNull(),
  type: text("type").notNull().default("uncategorized"),
  taxDeductible: boolean("tax_deductible").notNull().default(false),
  splitFromId: integer("split_from_id"),
  note: text("note"),
  isoCurrencyCode: text("iso_currency_code").default("USD"),
  pending: boolean("pending").notNull().default(false),
  plaidCategory: text("plaid_category"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactionsTable.$inferSelect;
