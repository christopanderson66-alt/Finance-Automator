import { pgTable, serial, text, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export type ScheduleConfig = {
  hour?: number;
  minute?: number;
  dayOfWeek?: number;
  dayOfMonth?: number;
};

export const routinesTable = pgTable("routines", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  routineType: text("routine_type").notNull(),
  scheduleType: text("schedule_type").notNull().default("daily"),
  scheduleConfig: jsonb("schedule_config").$type<ScheduleConfig>().notNull().default({}),
  config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
  enabled: boolean("enabled").notNull().default(true),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertRoutineSchema = createInsertSchema(routinesTable).omit({
  id: true, createdAt: true, updatedAt: true, lastRunAt: true, nextRunAt: true,
});
export type InsertRoutine = z.infer<typeof insertRoutineSchema>;
export type Routine = typeof routinesTable.$inferSelect;
