import { pgTable, serial, text, integer, date, timestamp } from "drizzle-orm/pg-core";

export const creditScoreLogsTable = pgTable("credit_score_logs", {
  id: serial("id").primaryKey(),
  whose: text("whose").notNull().default("self"), // self | spouse
  score: integer("score").notNull(),
  bureau: text("bureau").notNull().default("transunion"), // transunion | equifax | experian
  scoreDate: date("score_date", { mode: "string" }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CreditScoreLog = typeof creditScoreLogsTable.$inferSelect;
