import cron from "node-cron";
import { logger } from "./logger";
import { db, routinesTable, transactionsTable, budgetsTable, categoriesTable } from "@workspace/db";
import { eq, and, gte, lte, sql, isNull } from "drizzle-orm";
import { sendNotification } from "./telegram";
import type { Routine, ScheduleConfig } from "@workspace/db";

const activeTasks = new Map<number, cron.ScheduledTask>();

function buildCronExpr(scheduleType: string, cfg: ScheduleConfig): string {
  const min = cfg.minute ?? 0;
  const hr = cfg.hour ?? 9;
  switch (scheduleType) {
    case "weekly":
      return `${min} ${hr} * * ${cfg.dayOfWeek ?? 1}`;
    case "monthly":
      return `${min} ${hr} ${cfg.dayOfMonth ?? 1} * *`;
    default:
      return `${min} ${hr} * * *`;
  }
}

function monthRange(): { startDate: string; endDate: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const startDate = `${y}-${String(m).padStart(2, "0")}-01`;
  const endDate = new Date(y, m, 0).toISOString().split("T")[0];
  return { startDate, endDate };
}

async function executeRoutine(routine: Routine): Promise<string> {
  switch (routine.routineType) {
    case "budget_alert": {
      const { startDate, endDate } = monthRange();
      const threshold = (routine.config as Record<string, unknown>)?.threshold as number ?? 80;
      const rows = await db
        .select({
          name: categoriesTable.name,
          limitVal: budgetsTable.limit,
          spent: sql<string>`coalesce((
            SELECT sum(t.amount) FROM transactions t
            WHERE t.category_id = ${budgetsTable.categoryId}
              AND t.date >= ${startDate} AND t.date <= ${endDate}
              AND t.amount > 0
          ), 0)`,
        })
        .from(budgetsTable)
        .leftJoin(categoriesTable, eq(budgetsTable.categoryId, categoriesTable.id))
        .where(eq(budgetsTable.period, "monthly"));

      const alerts = rows.filter((r) => {
        const pct = parseFloat(r.limitVal) > 0
          ? (parseFloat(r.spent) / parseFloat(r.limitVal)) * 100
          : 0;
        return pct >= threshold;
      });

      if (alerts.length === 0) return "No budgets over threshold";

      const lines = alerts.map((r) => {
        const pct = Math.round((parseFloat(r.spent) / parseFloat(r.limitVal)) * 100);
        return `• *${r.name}*: ${pct}% used ($${parseFloat(r.spent).toFixed(0)}/$${parseFloat(r.limitVal).toFixed(0)})`;
      });
      await sendNotification(
        `⚠️ *Budget Alert — ${routine.name}*\n\nBudgets over ${threshold}%:\n${lines.join("\n")}`,
      );
      return `Alerted on ${alerts.length} budget(s)`;
    }

    case "uncategorized_review": {
      const { startDate, endDate } = monthRange();
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(transactionsTable)
        .where(
          and(
            gte(transactionsTable.date, startDate),
            lte(transactionsTable.date, endDate),
            isNull(transactionsTable.categoryId),
          ),
        );
      const count = row?.count ?? 0;
      if (count === 0) return "No uncategorized transactions";
      await sendNotification(
        `🏷️ *${routine.name}*\n\nYou have *${count}* uncategorized transaction${count === 1 ? "" : "s"} this month.\n\nOpen the Transactions page to classify them.`,
      );
      return `Notified: ${count} uncategorized`;
    }

    case "weekly_summary":
    case "monthly_report": {
      const { startDate, endDate } = monthRange();
      const [incRow] = await db
        .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
        .from(transactionsTable)
        .where(
          and(
            gte(transactionsTable.date, startDate),
            lte(transactionsTable.date, endDate),
            sql`${transactionsTable.amount} < 0`,
          ),
        );
      const [expRow] = await db
        .select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
        .from(transactionsTable)
        .where(
          and(
            gte(transactionsTable.date, startDate),
            lte(transactionsTable.date, endDate),
            sql`${transactionsTable.amount} > 0`,
          ),
        );
      const income = Math.abs(parseFloat(incRow?.total ?? "0"));
      const expenses = parseFloat(expRow?.total ?? "0");
      const net = income - expenses;
      await sendNotification(
        `📊 *${routine.name}*\n\nThis month so far:\nIncome: $${income.toFixed(2)}\nExpenses: $${expenses.toFixed(2)}\nNet: ${net >= 0 ? "+" : ""}$${net.toFixed(2)}`,
      );
      return "Summary sent";
    }

    case "monthly_digest": {
      // Comprehensive prior-month digest
      const now = new Date();
      const priorMonth = now.getMonth() === 0 ? 12 : now.getMonth();
      const priorYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const pStart = `${priorYear}-${String(priorMonth).padStart(2, "0")}-01`;
      const pEnd = new Date(priorYear, priorMonth, 0).toISOString().split("T")[0];
      const monthLabel = new Date(priorYear, priorMonth - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

      const [incRow] = await db.select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
        .from(transactionsTable).where(and(gte(transactionsTable.date, pStart), lte(transactionsTable.date, pEnd), sql`${transactionsTable.amount} < 0`));
      const [expRow] = await db.select({ total: sql<string>`coalesce(sum(${transactionsTable.amount}), 0)` })
        .from(transactionsTable).where(and(gte(transactionsTable.date, pStart), lte(transactionsTable.date, pEnd), sql`${transactionsTable.amount} > 0`));
      const [uncatRow] = await db.select({ count: sql<number>`count(*)::int` })
        .from(transactionsTable).where(and(gte(transactionsTable.date, pStart), lte(transactionsTable.date, pEnd), isNull(transactionsTable.categoryId)));

      const income = Math.abs(parseFloat(incRow?.total ?? "0"));
      const expenses = parseFloat(expRow?.total ?? "0");
      const net = income - expenses;
      const savingsRate = income > 0 ? ((net / income) * 100).toFixed(1) : "N/A";
      const uncatCount = uncatRow?.count ?? 0;

      // Top 3 expense categories
      const topCats = await db
        .select({
          name: categoriesTable.name,
          total: sql<string>`sum(${transactionsTable.amount})`,
        })
        .from(transactionsTable)
        .leftJoin(categoriesTable, eq(transactionsTable.categoryId, categoriesTable.id))
        .where(and(gte(transactionsTable.date, pStart), lte(transactionsTable.date, pEnd), sql`${transactionsTable.amount} > 0`))
        .groupBy(categoriesTable.name)
        .orderBy(sql`sum(${transactionsTable.amount}) desc`)
        .limit(3);

      const catLines = topCats.map((c) => `  • ${c.name ?? "Uncategorized"}: $${parseFloat(c.total).toFixed(0)}`).join("\n");

      const lines = [
        `📆 *Monthly Digest — ${monthLabel}*`,
        ``,
        `💰 Income: *$${income.toFixed(0)}*`,
        `💸 Expenses: *$${expenses.toFixed(0)}*`,
        `${net >= 0 ? "✅" : "⚠️"} Net: *${net >= 0 ? "+" : ""}$${net.toFixed(0)}*`,
        `📈 Savings Rate: *${savingsRate}%*`,
        ``,
        `🏆 Top Spending Categories:`,
        catLines || "  (no data)",
        uncatCount > 0 ? `\n⚠️ ${uncatCount} uncategorized transaction${uncatCount === 1 ? "" : "s"} need attention.` : "",
      ].join("\n");

      await sendNotification(lines.trim());
      return `Monthly digest sent for ${monthLabel}`;
    }

    case "subscription_review": {
      const { subscriptionTrackingTable: subTable } = await import("@workspace/db");
      const subs = await db
        .select()
        .from(subTable)
        .where(eq(subTable.status, "active"))
        .limit(10);
      const total = subs.reduce(
        (s, r) => s + (r.estimatedMonthlyAmount ? parseFloat(r.estimatedMonthlyAmount) : 0),
        0,
      );
      await sendNotification(
        `📋 *${routine.name}*\n\nYou have *${subs.length}* active subscription${subs.length === 1 ? "" : "s"} totaling *$${total.toFixed(2)}/month*.\n\nOpen the Subscriptions page to review them.`,
      );
      return `Notified: ${subs.length} subscriptions`;
    }

    default:
      return `Unknown routine type: ${routine.routineType}`;
  }
}

export function scheduleRoutine(routine: Routine): void {
  activeTasks.get(routine.id)?.stop();
  activeTasks.delete(routine.id);
  if (!routine.enabled) return;

  const cronExpr = buildCronExpr(routine.scheduleType, (routine.scheduleConfig ?? {}) as ScheduleConfig);
  if (!cron.validate(cronExpr)) {
    logger.warn({ routineId: routine.id, cronExpr }, "Invalid cron expression");
    return;
  }

  const task = cron.schedule(cronExpr, async () => {
    logger.info({ routineId: routine.id, name: routine.name }, "Running routine");
    try {
      const [fresh] = await db
        .select()
        .from(routinesTable)
        .where(eq(routinesTable.id, routine.id));
      if (!fresh?.enabled) return;
      const result = await executeRoutine(fresh);
      await db
        .update(routinesTable)
        .set({ lastRunAt: new Date() })
        .where(eq(routinesTable.id, routine.id));
      logger.info({ routineId: routine.id, result }, "Routine completed");
    } catch (err) {
      logger.error({ err, routineId: routine.id }, "Routine failed");
    }
  });

  activeTasks.set(routine.id, task);
}

export function unscheduleRoutine(id: number): void {
  activeTasks.get(id)?.stop();
  activeTasks.delete(id);
}

export async function runRoutineNow(routineId: number): Promise<string> {
  const [routine] = await db
    .select()
    .from(routinesTable)
    .where(eq(routinesTable.id, routineId));
  if (!routine) throw new Error("Routine not found");
  const result = await executeRoutine(routine);
  await db
    .update(routinesTable)
    .set({ lastRunAt: new Date() })
    .where(eq(routinesTable.id, routineId));
  return result;
}

export async function initRoutineRunner(): Promise<void> {
  const enabled = await db
    .select()
    .from(routinesTable)
    .where(eq(routinesTable.enabled, true));
  for (const r of enabled) scheduleRoutine(r);
  logger.info({ count: enabled.length }, "Routine runner initialized");
}
