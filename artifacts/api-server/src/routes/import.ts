import { Router, type IRouter } from "express";
import multer from "multer";
import { db, transactionsTable, categoriesTable, accountsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// --- CSV helpers ---

function parseAmazonCsv(csvText: string): Array<{ date: string; description: string; amount: number; orderId: string }> {
  const lines = csvText.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());

  const col = (row: string[], names: string[]): string => {
    for (const name of names) {
      const idx = headers.indexOf(name);
      if (idx !== -1) return (row[idx] ?? "").replace(/^"|"$/g, "").trim();
    }
    return "";
  };

  const results: Array<{ date: string; description: string; amount: number; orderId: string }> = [];

  for (let i = 1; i < lines.length; i++) {
    // Simple CSV split — handles quoted fields with commas
    const row = lines[i].match(/(".*?"|[^,]+)(?=,|$)/g)?.map((v) => v) ?? lines[i].split(",");

    const rawDate = col(row, ["order date", "date"]);
    const description = col(row, ["title", "items", "product name", "description"]) || col(row, ["order id"]);
    const rawAmount = col(row, ["total charged", "item total", "order total", "amount", "total"]);
    const orderId = col(row, ["order id", "orderid"]);

    if (!rawDate || !rawAmount) continue;

    // Parse date (Amazon format: MM/DD/YY or YYYY-MM-DD)
    let date = "";
    const mdy = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (mdy) {
      const year = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
      date = `${year}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`;
    } else if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      date = rawDate.slice(0, 10);
    }
    if (!date) continue;

    const amount = parseFloat(rawAmount.replace(/[^0-9.\-]/g, ""));
    if (isNaN(amount) || amount <= 0) continue;

    results.push({ date, description: description || "Amazon Purchase", amount, orderId });
  }

  return results;
}

// --- CSV Import ---

router.post("/import/csv", upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  const csvText = req.file.buffer.toString("utf-8");
  const rows = parseAmazonCsv(csvText);

  if (rows.length === 0) {
    res.status(400).json({ error: "No valid transactions found. Make sure this is an Amazon Order History CSV." });
    return;
  }

  // Find or create a virtual "Amazon" account
  let accountId: number | null = null;
  const amazonPlaceholderId = -1; // not used, we use accountId

  // Get the first account or skip — we'll create transactions without account for now
  // Find Shopping category for auto-assignment
  const [shoppingCat] = await db
    .select()
    .from(categoriesTable)
    .where(eq(categoriesTable.name, "Shopping"));

  // We need an account — find any existing one or skip accountId
  const [firstAccount] = await db.select().from(accountsTable).limit(1);
  accountId = firstAccount?.id ?? null;

  if (!accountId) {
    res.status(400).json({ error: "Connect at least one bank account before importing — we need an account to associate transactions with." });
    return;
  }

  let imported = 0;
  let skipped = 0;

  for (const row of rows) {
    const plaidTxId = `amazon-import-${row.orderId || row.date}-${row.description.slice(0, 20).replace(/\s/g, "-")}-${row.amount}`;
    const inserted = await db
      .insert(transactionsTable)
      .values({
        accountId,
        plaidTransactionId: plaidTxId,
        merchantName: row.description,
        amount: row.amount.toString(),
        date: row.date,
        type: "uncategorized",
        categoryId: shoppingCat?.id ?? null,
        pending: false,
        plaidCategory: "Amazon Import",
        note: row.orderId ? `Amazon Order ID: ${row.orderId}` : null,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) imported++;
    else skipped++;
  }

  req.log.info({ imported, skipped }, "Amazon CSV import complete");
  res.json({ success: true, imported, skipped, total: rows.length });
});

// --- Receipt / Photo Import ---

router.post("/import/receipt", upload.single("image"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No image uploaded" });
    return;
  }

  const base64Image = req.file.buffer.toString("base64");
  const mimeType = req.file.mimetype || "image/jpeg";

  const completion = await openai.chat.completions.create({
    model: "gpt-5.1",
    max_completion_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `You are a receipt/statement parser. Extract ALL transactions from this image.
Return ONLY a JSON array — no markdown, no explanation, no code fences.

Each item must have:
- "merchantName": string (the store, vendor, or sender name)
- "amount": number (positive for expenses/purchases, negative for income/credits/refunds)
- "date": string in YYYY-MM-DD format (use today ${new Date().toISOString().slice(0, 10)} if unclear)
- "note": string or null (any useful detail like item description)

If the image has multiple line items, return one entry per item.
If it's a single receipt, return one entry for the total.
If no transactions are visible, return [].`,
          },
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${base64Image}` },
          },
        ],
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "[]";

  let transactions: Array<{ merchantName: string; amount: number; date: string; note: string | null }> = [];
  try {
    transactions = JSON.parse(raw.trim());
    if (!Array.isArray(transactions)) transactions = [];
  } catch {
    req.log.warn({ raw }, "Failed to parse receipt AI response");
    res.status(422).json({ error: "Could not extract transactions from this image. Try a clearer photo." });
    return;
  }

  req.log.info({ count: transactions.length }, "Receipt parsed");
  res.json({ success: true, transactions });
});

// --- Confirm receipt import (save extracted transactions) ---

router.post("/import/receipt/confirm", async (req, res): Promise<void> => {
  const { transactions, accountId, type } = req.body as {
    transactions: Array<{ merchantName: string; amount: number; date: string; note: string | null; categoryId?: number | null }>;
    accountId: number;
    type?: string;
  };

  if (!transactions?.length || !accountId) {
    res.status(400).json({ error: "Missing transactions or accountId" });
    return;
  }

  let imported = 0;
  for (const tx of transactions) {
    const plaidTxId = `receipt-import-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await db.insert(transactionsTable).values({
      accountId,
      plaidTransactionId: plaidTxId,
      merchantName: tx.merchantName || "Unknown",
      amount: tx.amount.toString(),
      date: tx.date,
      type: type ?? "uncategorized",
      categoryId: tx.categoryId ?? null,
      pending: false,
      note: tx.note ?? null,
      plaidCategory: "Receipt Import",
    });
    imported++;
  }

  res.json({ success: true, imported });
});

export default router;
