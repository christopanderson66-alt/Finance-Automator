import { Router } from "express";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

const router = Router();

const W = 792; // landscape letter width (pts)
const H = 612; // landscape letter height (pts)

function hex(h: string) {
  const n = h.replace("#", "");
  return rgb(
    parseInt(n.slice(0, 2), 16) / 255,
    parseInt(n.slice(2, 4), 16) / 255,
    parseInt(n.slice(4, 6), 16) / 255
  );
}

const BG   = hex("#0a0f1e");
const W1   = rgb(1, 1, 1);
const W6   = rgb(0.6, 0.6, 0.65);
const W4   = rgb(0.4, 0.4, 0.45);
const W2   = rgb(0.2, 0.2, 0.25);

function bg(page: any) {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: BG });
}

function accentBar(page: any, color: string, x = 48) {
  page.drawRectangle({ x, y: 80, width: 3, height: H - 140, color: hex(color) });
}

function accentDot(page: any, color: string, x: number, y: number, r = 3) {
  page.drawEllipse({ x, y, xScale: r, yScale: r, color: hex(color) });
}

function slideNum(page: any, n: number, total: number, bold: any) {
  page.drawText(`${n} / ${total}`, { x: W - 60, y: 14, size: 9, font: bold, color: W2 });
}

function title(page: any, text: string, bold: any, y = H - 80, size = 28, color = W1) {
  page.drawText(text, { x: 64, y, size, font: bold, color });
}

function body(page: any, text: string, reg: any, y: number, size = 12, color = W6, x = 64) {
  const words = text.split(" ");
  const maxWidth = W - x - 60;
  let line = "";
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    const tw = reg.widthOfTextAtSize(test, size);
    if (tw > maxWidth && line) {
      page.drawText(line, { x, y: cy, size, font: reg, color });
      cy -= size + 4;
      line = w;
    } else {
      line = test;
    }
  }
  if (line) page.drawText(line, { x, y: cy, size, font: reg, color });
  return cy - size - 4;
}

function bullet(page: any, text: string, reg: any, bold: any, y: number, color = "#22c55e", x = 64) {
  accentDot(page, color, x + 4, y + 4, 3);
  return body(page, text, reg, y, 11, W6, x + 16);
}

function divider(page: any, y: number) {
  page.drawRectangle({ x: 64, y, width: W - 128, height: 0.5, color: W2 });
}

async function buildPdf(): Promise<Uint8Array> {
  const doc   = await PDFDocument.create();
  const bold  = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg   = await doc.embedFont(StandardFonts.Helvetica);
  const mono  = await doc.embedFont(StandardFonts.Courier);
  const TOTAL = 16;

  // ── Slide 1: Cover ────────────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    p.drawEllipse({ x: W / 2, y: H / 2 + 80, xScale: 32, yScale: 32, color: hex("#22c55e33") });
    p.drawText("FinanceTracker", { x: W / 2 - 165, y: H / 2 + 40, size: 52, font: bold, color: W1 });
    p.drawText("Complete Setup & User Guide", { x: W / 2 - 172, y: H / 2 - 14, size: 22, font: reg, color: W6 });
    p.drawText("Anderson Family Financial Command Center  ·  2026 Setup Guide", { x: W / 2 - 200, y: H / 2 - 60, size: 11, font: reg, color: W4 });
    p.drawRectangle({ x: 0, y: 0, width: W, height: 2, color: hex("#22c55e") });
    slideNum(p, 1, TOTAL, bold);
  }

  // ── Slide 2: What This App Does ───────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#3b82f6");
    title(p, "What This App Does", bold);
    const items = [
      ["Bank Sync", "Connect all accounts via Plaid  -  read-only, secure, automatic"],
      ["Classify Transactions", "Tag each transaction to the right company + category"],
      ["P&L Reports", "Profit & Loss per entity, every month"],
      ["Tax Estimator", "Track deductions, estimate quarterly SE tax payments"],
      ["FIRE Calculator", "Know exactly when you can retire based on real numbers"],
      ["Net Worth", "Complete asset & liability snapshot updated monthly"],
    ];
    let y = H - 130;
    for (const [label, desc] of items) {
      p.drawText(label, { x: 80, y, size: 13, font: bold, color: W1 });
      p.drawText(desc, { x: 260, y, size: 11, font: reg, color: W6 });
      y -= 52;
      divider(p, y + 38);
    }
    slideNum(p, 2, TOTAL, bold);
  }

  // ── Slide 3: Your 5 Companies ─────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#8b5cf6");
    title(p, "Your 5 Companies", bold);
    const entities = [
      { name: "Amazing Blue Inc",           color: "#3b82f6", desc: "Main holding company  -  consulting & primary income" },
      { name: "Amazing Blue Services LLC",  color: "#06b6d4", desc: "Service contracts & ongoing consulting agreements" },
      { name: "Amazing Blue Express LLC",   color: "#8b5cf6", desc: "Freight & trucking operations" },
      { name: "Anderson Leasing LLC",       color: "#f59e0b", desc: "Fleet leasing  -  spouse visible" },
      { name: "Fargo Fluids LLC",           color: "#10b981", desc: "Chemical supply  -  PetroChem, Gulf Energy clients" },
    ];
    let y = H - 130;
    for (const e of entities) {
      p.drawRectangle({ x: 64, y: y - 8, width: 5, height: 28, color: hex(e.color) });
      p.drawText(e.name, { x: 80, y, size: 14, font: bold, color: W1 });
      p.drawText(e.desc, { x: 80, y: y - 18, size: 10, font: reg, color: W4 });
      y -= 68;
    }
    slideNum(p, 3, TOTAL, bold);
  }

  // ── Slide 4: Demo Login Credentials ──────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    title(p, "Demo Login Credentials", bold);
    p.drawText("Use these to explore the app with sample data loaded", { x: 64, y: H - 110, size: 12, font: reg, color: W4 });

    const accounts = [
      { role: "Admin (John Anderson)", user: "john",  note: "Full access  -  all 5 companies + reports" },
      { role: "Spouse (Sarah Anderson)", user: "sarah", note: "View Anderson Leasing + personal finances" },
    ];
    let y = H - 160;
    for (const a of accounts) {
      p.drawRectangle({ x: 64, y: y - 12, width: W - 128, height: 52, color: hex("#ffffff08") });
      p.drawText(a.role, { x: 80, y, size: 13, font: bold, color: W1 });
      p.drawText(`Username: ${a.user}     Password: Demo1234!`, { x: 80, y: y - 18, size: 11, font: mono, color: hex("#22c55e") });
      p.drawText(a.note, { x: 80, y: y - 34, size: 10, font: reg, color: W4 });
      y -= 80;
    }
    p.drawText("WARNING:  Change passwords immediately before entering real financial data.", { x: 64, y: y - 10, size: 11, font: bold, color: hex("#f59e0b") });
    slideNum(p, 4, TOTAL, bold);
  }

  // ── Slides 5-8: Setup Steps ───────────────────────────────────────────────
  const steps = [
    {
      n: 5, accent: "#3b82f6",
      title: "Step 1  -  Connect Bank Accounts",
      lead: "Accounts page -> Connect Bank Account -> follow Plaid Link -> select your institution",
      items: [
        "Start with Chase Business Checking (Amazing Blue Inc)",
        "Plaid Link opens a secure modal  -  enter your online banking credentials",
        "Credentials are NOT stored  -  Plaid gives us a read-only access token only",
        "Connect one account, let it sync, then connect the next",
        "7 bank accounts pre-configured in sample data for reference",
      ],
    },
    {
      n: 6, accent: "#22c55e",
      title: "Step 2  -  Set Up Auto-Tagging Rules",
      lead: "Business -> Auto-Tagging -> New Rule  -  do this BEFORE connecting banks so your first sync is already classified",
      items: [
        "Merchant name pattern -> assign entity, category, type, and tax deductible flag",
        "Example: 'Shell Oil' -> Gas & Auto, Amazing Blue Express LLC, Business, Deductible",
        "26 sample rules pre-loaded (QuickBooks, Salesforce, McLeod, Shell, Pilot, etc.)",
        "Rules apply retroactively  -  click 'Apply Rules' to re-tag existing transactions",
        "Order matters: more specific rules should come before general ones",
      ],
    },
    {
      n: 7, accent: "#8b5cf6",
      title: "Step 3  -  Classify Transactions",
      lead: "Transactions page -> filter 'Uncategorized' -> click any row to assign entity + category",
      items: [
        "Set Entity: which of the 5 companies (or Personal) this belongs to",
        "Set Type: Business or Home/Personal",
        "Set Category: Gas & Auto, Office Supplies, Software, etc.",
        "Check 'Tax Deductible' for legitimate business expenses",
        "Auto-tagging rules handle 80%+ of classification automatically",
      ],
    },
    {
      n: 8, accent: "#f59e0b",
      title: "Step 4  -  Run P&L Reports",
      lead: "Reports -> P&L tab -> select entity and date range",
      items: [
        "Revenue = all negative-amount transactions (Plaid convention: credits are negative)",
        "Expenses = all positive-amount transactions",
        "Filter by entity: see P&L for just Amazing Blue Express, or All companies",
        "6-month bar chart shows income vs expenses trend",
        "Export data or screenshot for your accountant",
      ],
    },
  ];
  for (const s of steps) {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, s.accent);
    title(p, s.title, bold);
    p.drawText(s.lead, { x: 64, y: H - 108, size: 11, font: reg, color: W6, maxWidth: W - 128 });
    let y = H - 148;
    for (const item of s.items) {
      y = bullet(p, item, reg, bold, y, s.accent) - 8;
    }
    slideNum(p, s.n, TOTAL, bold);
  }

  // ── Slide 9: Auto-Tagging Rules Table ─────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#06b6d4");
    title(p, "Sample Auto-Tagging Rules (Pre-Loaded)", bold);
    const rows = [
      ["Shell Oil / Shell Gas",    "Gas & Auto",       "AB Express LLC",     "Business", "Yes"],
      ["QuickBooks",               "Software",         "Amazing Blue Inc",   "Business", "Yes"],
      ["Salesforce",               "Software",         "AB Services LLC",    "Business", "Yes"],
      ["McLeod Software",          "Software",         "AB Express LLC",     "Business", "Yes"],
      ["Pilot Flying J / Loves",   "Fuel",             "AB Express LLC",     "Business", "Yes"],
      ["Comcast Business",         "Utilities",        "Amazing Blue Inc",   "Business", "Yes"],
      ["Amazon Business",          "Office Supplies",  "Amazing Blue Inc",   "Business", "Yes"],
      ["Geico / Progressive",      "Insurance",        "Anderson Leasing",   "Business", "Yes"],
      ["Univar Solutions",         "Inventory",        "Fargo Fluids LLC",   "Business", "Yes"],
    ];
    const cols = [200, 130, 160, 90, 40];
    const headers = ["Merchant Pattern", "Category", "Entity", "Type", "Ded."];
    let y = H - 120;
    p.drawRectangle({ x: 64, y: y - 4, width: W - 128, height: 20, color: hex("#ffffff10") });
    let x = 74;
    for (let i = 0; i < headers.length; i++) {
      p.drawText(headers[i], { x, y, size: 10, font: bold, color: hex("#06b6d4") });
      x += cols[i];
    }
    y -= 26;
    for (const row of rows) {
      x = 74;
      for (let i = 0; i < row.length; i++) {
        p.drawText(row[i], { x, y, size: 10, font: reg, color: W6 });
        x += cols[i];
      }
      y -= 20;
      divider(p, y + 10);
    }
    p.drawText("+ 17 more rules pre-loaded. Edit or add your own in Business -> Auto-Tagging.", { x: 64, y: y - 16, size: 10, font: reg, color: W4 });
    slideNum(p, 9, TOTAL, bold);
  }

  // ── Slide 10: P&L Overview ────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#10b981");
    title(p, "P&L Overview  -  6 Months Sample Data (Jan-Jun 2026)", bold);
    const entities2 = [
      { name: "Amazing Blue Inc",          color: "#3b82f6", net: "$605,735" },
      { name: "AB Express LLC",            color: "#8b5cf6", net: "$395,015" },
      { name: "AB Services LLC",           color: "#06b6d4", net: "$305,838" },
      { name: "Fargo Fluids LLC",          color: "#10b981", net: "$200,007" },
      { name: "Anderson Leasing LLC",      color: "#f59e0b", net: "$115,495" },
      { name: "Personal (Sarah W-2)",      color: "#ec4899", net: "$65,970"  },
    ];
    let y = H - 130;
    const barW = 220;
    const maxNet = 605735;
    for (const e of entities2) {
      const netVal = parseFloat(e.net.replace(/[$,]/g, ""));
      const filled = Math.round((netVal / maxNet) * barW);
      p.drawText(e.name, { x: 64, y, size: 12, font: bold, color: W1 });
      p.drawText(e.net + " net", { x: 64 + barW + 16, y, size: 12, font: bold, color: hex(e.color) });
      p.drawRectangle({ x: 64, y: y - 14, width: barW, height: 8, color: hex("#ffffff10") });
      p.drawRectangle({ x: 64, y: y - 14, width: filled, height: 8, color: hex(e.color) });
      y -= 70;
    }
    slideNum(p, 10, TOTAL, bold);
  }

  // ── Slide 11: FIRE Calculator ─────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#f59e0b");
    title(p, "Retirement & FIRE Calculator", bold);
    const items2 = [
      "Set your current age, target retirement age, and monthly savings rate",
      "App calculates your FIRE number: 25× your annual retirement income target",
      "Track compound growth projection over time with live chart",
      "Sample profile: Age 42 -> retire at 58, $6,800/mo contributions",
      "Solo 401k, SEP-IRA, Roth IRA, spouse 401k, HSA  -  all tracked separately",
      "Adjust contribution amounts to see how retirement date changes",
      "FIRE progress ring on dashboard  -  know your % to financial independence daily",
    ];
    let y = H - 130;
    for (const item of items2) {
      y = bullet(p, item, reg, bold, y, "#f59e0b") - 8;
    }
    slideNum(p, 11, TOTAL, bold);
  }

  // ── Slide 12: Net Worth ───────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#3b82f6");
    title(p, "Net Worth Tracker", bold);
    p.drawText("Sample entries pre-loaded  -  update with your real values", { x: 64, y: H - 108, size: 11, font: reg, color: W4 });
    const nwItems = [
      ["ASSET",     "Primary Residence",              "#22c55e", "$485,000"],
      ["ASSET",     "Business Checking (all 5)",       "#22c55e", "$145,780"],
      ["ASSET",     "Retirement Accounts",             "#22c55e", "$399,000"],
      ["ASSET",     "Fleet Assets (Anderson Leasing)", "#22c55e", "$380,000"],
      ["LIABILITY", "Chase Home Mortgage",             "#ef4444", "-$312,000"],
      ["LIABILITY", "SBA Loan (Anderson Fleet)",       "#ef4444", "-$210,000"],
    ];
    let y = H - 148;
    for (const [type, name, color, val] of nwItems) {
      p.drawText(type, { x: 64, y, size: 9, font: bold, color: hex(color) });
      p.drawText(name, { x: 130, y, size: 12, font: reg, color: W6 });
      p.drawText(val, { x: W - 120, y, size: 12, font: bold, color: hex(color) });
      y -= 38;
      divider(p, y + 22);
    }
    p.drawText("Estimated Net Worth:  $887,780", { x: 64, y: y - 10, size: 15, font: bold, color: hex("#22c55e") });
    slideNum(p, 12, TOTAL, bold);
  }

  // ── Slide 13: Mileage & Tax ───────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#f97316");
    title(p, "Mileage & Tax Tracking", bold);

    const half = (W - 128) / 2;
    p.drawText("Mileage Tracker", { x: 64, y: H - 120, size: 14, font: bold, color: W1 });
    const mItems = [
      "Log trips per entity with purpose",
      "2026 IRS rate: $0.67/mile auto-calculated",
      "AB Express: log every load for major deductions",
      "Client meetings, supply runs, bank trips all count",
      "Purpose field = your IRS documentation",
    ];
    let y = H - 148;
    for (const item of mItems) { y = bullet(p, item, reg, bold, y, "#f97316") - 6; }

    p.drawText("Tax Estimator", { x: 64 + half + 16, y: H - 120, size: 14, font: bold, color: W1 });
    const tItems = [
      "Reads all tax-deductible transactions automatically",
      "Adds mileage deduction from logged trips",
      "Calculates SE tax (15.3% on net income)",
      "Shows quarterly estimate (Apr/Jun/Sep/Jan)",
      "Max Solo 401k & SEP-IRA to reduce SE tax",
    ];
    y = H - 148;
    for (const item of tItems) { y = bullet(p, item, reg, bold, y, "#f97316", 64 + half + 16) - 6; }

    p.drawRectangle({ x: 64 + half + 8, y: 80, width: 0.5, height: H - 180, color: W2 });
    slideNum(p, 13, TOTAL, bold);
  }

  // ── Slide 14: Going Live Checklist ────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    title(p, "Going Live  -  Step-by-Step Checklist", bold);
    const checks = [
      "Get Plaid API keys: dashboard.plaid.com -> Team Settings -> Keys -> copy Client ID + Secret",
      "In Replit: click (Secrets) Secrets icon -> add PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV=production",
      "Restart the API Server workflow to load the new secrets",
      "Change demo passwords: Settings -> Users -> Change Password for john and sarah",
      "Build Auto-Tagging rules FIRST (26 sample rules pre-loaded as a starting point)",
      "Clear sample data: Settings -> Data Management -> Clear Sample Data",
      "Connect first bank: Accounts -> Connect Bank Account -> Chase Business Checking",
      "Review first sync: Transactions -> filter Uncategorized -> classify each",
      "Connect remaining bank accounts one at a time",
      "Update Net Worth entries with real asset values and liability balances",
      "Update Retirement profile with real account balances and contributions",
      "Set weekly reminder: Monday morning = sync all accounts + review dashboard",
    ];
    let y = H - 120;
    for (let i = 0; i < checks.length; i++) {
      p.drawEllipse({ x: 74, y: y + 4, xScale: 7, yScale: 7, borderColor: hex("#22c55e"), borderWidth: 1.5 });
      p.drawText(`${i + 1}`, { x: 71, y: y - 1, size: 8, font: bold, color: hex("#22c55e") });
      y = body(p, checks[i], reg, y, 10.5, W6, 92) - 6;
    }
    slideNum(p, 14, TOTAL, bold);
  }

  // ── Slide 15: Weekly Routine ──────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    title(p, "Weekly Routine (10 Minutes)", bold);
    p.drawText("Once live, auto-tagging does 80%+ of the work. You just review.", { x: 64, y: H - 108, size: 11, font: reg, color: W4 });

    const cols2 = [
      { label: "Every Monday", items: ["Sync all bank accounts", "Review new transactions", "Classify any uncategorized items", "Check dashboard alerts"] },
      { label: "End of Month",  items: ["Run P&L report per entity", "Update net worth balances", "Review budget progress", "Update savings goal amounts"] },
      { label: "Quarterly",     items: ["Review Tax Estimator", "Adjust quarterly tax payment", "Review retirement contributions", "Update mileage deduction total"] },
    ];
    const colW = (W - 128) / 3;
    for (let i = 0; i < cols2.length; i++) {
      const cx = 64 + i * colW;
      p.drawRectangle({ x: cx, y: 80, width: colW - 16, height: H - 220, color: hex("#ffffff05") });
      p.drawText(cols2[i].label, { x: cx + 12, y: H - 148, size: 13, font: bold, color: W1 });
      let y = H - 176;
      for (const item of cols2[i].items) {
        y = bullet(p, item, reg, bold, y, "#22c55e", cx + 12) - 8;
      }
    }
    slideNum(p, 15, TOTAL, bold);
  }

  // ── Slide 16: Go Live with Real Data ──────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    title(p, "Go Live with Real Data  -  Plaid Setup", bold);
    p.drawText("Four steps to connect your real bank accounts via Plaid", { x: 64, y: H - 108, size: 11, font: reg, color: W4 });

    const plaidSteps = [
      { n: "1", label: "Get your Plaid keys", detail: "dashboard.plaid.com -> Team Settings -> Keys -> copy Client ID + Secret" },
      { n: "2", label: "Add to Replit Secrets", detail: "Click (Secrets) Secrets icon in left sidebar -> add PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV" },
      { n: "3", label: "Restart the API Server", detail: "Workflows panel (top-right) -> restart 'API Server' so it picks up the new keys" },
      { n: "4", label: "Connect your first bank", detail: "Accounts page -> Connect Bank Account -> follow Plaid Link -> select Chase Business" },
    ];
    let y = H - 148;
    for (const s of plaidSteps) {
      p.drawEllipse({ x: 78, y: y + 6, xScale: 12, yScale: 12, color: hex("#22c55e20") });
      p.drawText(s.n, { x: 74, y: y, size: 12, font: bold, color: hex("#22c55e") });
      p.drawText(s.label, { x: 100, y, size: 13, font: bold, color: W1 });
      p.drawText(s.detail, { x: 100, y: y - 16, size: 10, font: reg, color: W6 });
      y -= 58;
    }

    divider(p, y + 20);
    p.drawText("Required Environment Variables", { x: 64, y: y - 4, size: 11, font: bold, color: W4 });
    const envVars = [
      { name: "PLAID_CLIENT_ID", value: "from dashboard.plaid.com", note: "same for sandbox & production" },
      { name: "PLAID_SECRET",    value: "sandbox key first, then production key", note: "two different values" },
      { name: "PLAID_ENV",       value: '"sandbox" or "production"', note: 'sandbox = fake banks for testing' },
    ];
    y -= 30;
    for (const ev of envVars) {
      p.drawRectangle({ x: 64, y: y - 4, width: 160, height: 18, color: hex("#22c55e15") });
      p.drawText(ev.name,  { x: 68,  y, size: 10, font: mono,  color: hex("#22c55e") });
      p.drawText(ev.value, { x: 232, y, size: 10, font: reg,   color: W6 });
      p.drawText(ev.note,  { x: W - 220, y, size: 9, font: reg, color: W4 });
      y -= 26;
    }
    p.drawRectangle({ x: 0, y: 0, width: W, height: 2, color: hex("#22c55e") });
    slideNum(p, 16, TOTAL, bold);
  }

  return doc.save();
}

router.get("/", async (_req, res) => {
  try {
    const bytes = await buildPdf();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="FinanceTracker-Setup-Guide.pdf"');
    res.setHeader("Cache-Control", "no-store");
    res.send(Buffer.from(bytes));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: "Failed to generate PDF", detail: msg });
  }
});

export default router;
