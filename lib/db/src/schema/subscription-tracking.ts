import { pgTable, serial, text, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const subscriptionTrackingTable = pgTable("subscription_tracking", {
  id: serial("id").primaryKey(),
  merchantName: text("merchant_name").notNull().unique(),
  estimatedMonthlyAmount: numeric("estimated_monthly_amount", { precision: 12, scale: 2 }),
  frequency: text("frequency"),
  status: text("status").notNull().default("active"),
  cancelUrl: text("cancel_url"),
  notes: text("notes"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSubscriptionTrackingSchema = createInsertSchema(subscriptionTrackingTable).omit({
  id: true, createdAt: true, updatedAt: true,
});
export type InsertSubscriptionTracking = z.infer<typeof insertSubscriptionTrackingSchema>;
export type SubscriptionTracking = typeof subscriptionTrackingTable.$inferSelect;
