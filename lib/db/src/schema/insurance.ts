import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { entitiesTable } from "./entities";

export const insuranceRecordsTable = pgTable("insurance_records", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  insuranceType: text("insurance_type").notNull(),
  provider: text("provider"),
  policyNumber: text("policy_number"),
  coverageAmount: numeric("coverage_amount"),
  annualPremium: numeric("annual_premium"),
  renewalDate: text("renewal_date"),
  beneficiary: text("beneficiary"),
  entityId: integer("entity_id").references(() => entitiesTable.id),
  notes: text("notes"),
  lastReviewedDate: text("last_reviewed_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
