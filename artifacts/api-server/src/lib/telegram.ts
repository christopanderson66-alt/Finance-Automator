import TelegramBot from "node-telegram-bot-api";
import { logger } from "./logger";
import {
  db,
  appSettingsTable,
  transactionsTable,
  accountsTable,
  budgetsTable,
  categoriesTable,
  subscriptionTrackingTable,
} from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";

const BOT_TOKEN = process.env["TELEGRAM_BOT_TOKEN"];
export const isTelegramConfigured = Boolean(BOT_TOKEN);

let _bot: TelegramBot | null = null;

export function getBot(): TelegramBot | null {
  return _bot;
}

async function getChatIds(): Promise<string[]> {
  const rows = await db
    .select({ value: appSettingsTable.value })
    .from(appSettingsTable)
    .where(sql`${appSettingsTable.key} LIKE 'telegram_chat_%'`);
  return rows.map((r) => r.value).filter(Boolean) as string[];
}

export async function sendNotification(message: string): Promise<void> {
  if (!_bot) return;
  const chatIds = await getChatIds();
  for (const chatId of chatIds) {
    try {
      await _bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
    } catch (err) {
      logger.warn({ err, chatId }, "Telegram send failed");
    }
  }
}

function monthRange(): { startDate: string; endDate: string; monthStr: string } {
  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const startDate = `${monthStr}-01`;
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
  return { startDate, endDate, monthStr };
}

export function initTelegramBot(): void {
  if (!BOT_TOKEN) {
    logger.info("TELEGRAM_BOT_TOKEN not set — Telegram disabled");
    return;
  }

  _bot = new TelegramBot(BOT_TOKEN, { polling: { interval: 2000, timeout: 10 } });

  _bot.on("polling_error", (err) => {
    logger.warn({ message: (err as Error).message }, "Telegram polling error");
  });

  _bot.onText(/\/start/, async (msg) => {
    const chatId = String(msg.chat.id);
    await db
      .insert(appSettingsTable)
      .values({ key: `telegram_chat_${chatId}`, value: chatId })
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: chatId } });
    await _bot!.sendMessage(
      chatId,
      "👋 *FinanceTracker connected!*\n\nI'll send you budget alerts, routine reminders, and financial summaries.\n\n" +
        "*Commands:*\n/balance — account overview\n/budgets — this month's budgets\n/subscriptions — recurring costs\n/report — 30-day summary\n/help — all commands",
      { parse_mode: "Markdown" },
    );
  });

  _bot.onText(/\/help/, async (msg) => {
    const chatId = String(msg.chat.id);
    await _bot!.sendMessage(
      chatId,
      "*FinanceTracker Commands:*\n\n/balance — total balance + monthly income/expenses\n/budgets — budget progress for this month\n/subscriptions — active recurring subscriptions\n/report — last 30 days summary\n/help — this message",
      { parse_mode: "Markdown" },
    );
  });

  _bot.onText(/\/balance/, async (msg) => {
    const chatId = String(msg.chat.id);
    try {
      const { startDate, endDate } = monthRange();
      const [balRow] = await db
        .select({ total: sql<string>`coalesce(sum(${accountsTable.currentBalance}), 0)` })
        .from(accountsTable)
        .where(eq(accountsTable.isActive, true));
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

      const balance = parseFloat(balRow?.total ?? "0");
      const income = Math.abs(parseFloat(incRow?.total ?? "0"));
      const expenses = parseFloat(expRow?.total ?? "0");
      const net = income - expenses;

      await _bot!.sendMessage(
        chatId,
        `💰 *Account Overview*\n\nTotal Balance: *$${balance.toFixed(2)}*\n\nThis Month:\n📈 Income: $${income.toFixed(2)}\n📉 Expenses: $${expenses.toFixed(2)}\n💵 Net: ${net >= 0 ? "+" : ""}$${net.toFixed(2)}`,
        { parse_mode: "Markdown" },
      );
    } catch (err) {
      logger.error({ err }, "Telegram /balance error");
      await _bot!.sendMessage(chatId, "❌ Error fetching balance.");
    }
  });

  _bot.onText(/\/budgets/, async (msg) => {
    const chatId = String(msg.chat.id);
    try {
      const { startDate, endDate, monthStr } = monthRange();
      const rows = await db
        .select({
          name: categoriesTable.name,
          limitVal: budgetsTable.limit,
          spent: sql<string>`coalesce((
            SELECT sum(t.amount) FROM transactions t
            WHERE t.category_id = ${budgetsTable.categoryId}
              AND t.date >= ${startDate}
              AND t.date <= ${endDate}
              AND t.amount > 0
          ), 0)`,
        })
        .from(budgetsTable)
        .leftJoin(categoriesTable, eq(budgetsTable.categoryId, categoriesTable.id))
        .where(eq(budgetsTable.period, "monthly"));

      if (!rows.length) {
        await _bot!.sendMessage(chatId, "📊 No monthly budgets set. Visit the Budgets page to create some.");
        return;
      }

      const lines = rows.map((b) => {
        const spent = parseFloat(b.spent);
        const limit = parseFloat(b.limitVal);
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const emoji = pct >= 100 ? "🔴" : pct >= 80 ? "🟡" : "🟢";
        const filled = Math.min(10, Math.round(pct / 10));
        const bar = "█".repeat(filled) + "░".repeat(10 - filled);
        return `${emoji} *${b.name ?? "Unknown"}*\n\`${bar}\` ${pct}%  $${spent.toFixed(0)}/$${limit.toFixed(0)}`;
      });

      await _bot!.sendMessage(chatId, `📊 *Budgets — ${monthStr}*\n\n${lines.join("\n\n")}`, {
        parse_mode: "Markdown",
      });
    } catch (err) {
      logger.error({ err }, "Telegram /budgets error");
      await _bot!.sendMessage(chatId, "❌ Error fetching budgets.");
    }
  });

  _bot.onText(/\/subscriptions/, async (msg) => {
    const chatId = String(msg.chat.id);
    try {
      const subs = await db
        .select()
        .from(subscriptionTrackingTable)
        .where(eq(subscriptionTrackingTable.status, "active"))
        .orderBy(sql`${subscriptionTrackingTable.estimatedMonthlyAmount} desc nulls last`)
        .limit(20);

      if (!subs.length) {
        await _bot!.sendMessage(
          chatId,
          "📋 No subscriptions tracked yet. Go to Subscriptions page → Sync from Transactions.",
        );
        return;
      }

      const total = subs.reduce(
        (sum, s) => sum + (s.estimatedMonthlyAmount ? parseFloat(s.estimatedMonthlyAmount) : 0),
        0,
      );
      const lines = subs
        .slice(0, 15)
        .map((s) => `• *${s.merchantName}* — $${s.estimatedMonthlyAmount ? parseFloat(s.estimatedMonthlyAmount).toFixed(2) : "?"}/mo`);

      await _bot!.sendMessage(
        chatId,
        `📋 *Active Subscriptions*\n\n${lines.join("\n")}\n\n💰 Total: *$${total.toFixed(2)}/month*`,
        { parse_mode: "Markdown" },
      );
    } catch (err) {
      logger.error({ err }, "Telegram /subscriptions error");
      await _bot!.sendMessage(chatId, "❌ Error fetching subscriptions.");
    }
  });

  _bot.onText(/\/report/, async (msg) => {
    const chatId = String(msg.chat.id);
    try {
      const now = new Date();
      const startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate())
        .toISOString()
        .split("T")[0];
      const endDate = now.toISOString().split("T")[0];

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
      const [txRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(transactionsTable)
        .where(and(gte(transactionsTable.date, startDate), lte(transactionsTable.date, endDate)));

      const income = Math.abs(parseFloat(incRow?.total ?? "0"));
      const expenses = parseFloat(expRow?.total ?? "0");
      const net = income - expenses;

      await _bot!.sendMessage(
        chatId,
        `📈 *30-Day Report*\n\nIncome: *$${income.toFixed(2)}*\nExpenses: *$${expenses.toFixed(2)}*\nNet: *${net >= 0 ? "+" : ""}$${net.toFixed(2)}*\nTransactions: ${txRow?.count ?? 0}`,
        { parse_mode: "Markdown" },
      );
    } catch (err) {
      logger.error({ err }, "Telegram /report error");
      await _bot!.sendMessage(chatId, "❌ Error fetching report.");
    }
  });

  process.once("SIGTERM", () => {
    _bot?.stopPolling();
  });

  logger.info("Telegram bot initialized (polling)");
}
