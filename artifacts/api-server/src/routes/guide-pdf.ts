import { Router } from "express";
import { PDFDocument, rgb, StandardFonts, type PDFPage, type PDFFont } from "pdf-lib";

const router = Router();

const W = 792;
const H = 612;

function hex(h: string) {
  const n = h.replace("#", "");
  return rgb(parseInt(n.slice(0, 2), 16) / 255, parseInt(n.slice(2, 4), 16) / 255, parseInt(n.slice(4, 6), 16) / 255);
}

const BG   = hex("#0a0f1e");
const W1   = rgb(1, 1, 1);
const W6   = rgb(0.6, 0.6, 0.65);
const W4   = rgb(0.4, 0.4, 0.45);
const W2   = rgb(0.2, 0.2, 0.25);

const MBGC  = hex("#0f172a");
const MSBC  = hex("#1e293b");
const MCDC  = hex("#1e293b");
const MBRDC = hex("#334155");
const AMBC  = hex("#f59e0b");
const GRENC = hex("#22c55e");

// ── Text/shape helpers ────────────────────────────────────────────────────────
function bg(p: PDFPage) { p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: BG }); }

function accentBar(p: PDFPage, color: string, x = 48) {
  p.drawRectangle({ x, y: 80, width: 3, height: H - 140, color: hex(color) });
}

function accentDot(p: PDFPage, color: string, x: number, y: number, r = 3) {
  p.drawEllipse({ x, y, xScale: r, yScale: r, color: hex(color) });
}

function slideNum(p: PDFPage, n: number, total: number, bold: PDFFont) {
  p.drawText(`${n} / ${total}`, { x: W - 60, y: 14, size: 9, font: bold, color: W2 });
}

function slideTitle(p: PDFPage, text: string, bold: PDFFont, y = H - 80, size = 28) {
  p.drawText(text, { x: 64, y, size, font: bold, color: W1 });
}

function bodyText(p: PDFPage, text: string, reg: PDFFont, y: number, size = 12, color = W6, x = 64): number {
  const maxW = W - x - 60;
  let line = "";
  let cy = y;
  for (const w of text.split(" ")) {
    const test = line ? `${line} ${w}` : w;
    if (reg.widthOfTextAtSize(test, size) > maxW && line) {
      p.drawText(line, { x, y: cy, size, font: reg, color });
      cy -= size + 4;
      line = w;
    } else { line = test; }
  }
  if (line) p.drawText(line, { x, y: cy, size, font: reg, color });
  return cy - size - 4;
}

function bullet(p: PDFPage, text: string, reg: PDFFont, y: number, color = "#22c55e", x = 64): number {
  accentDot(p, color, x + 4, y + 4, 3);
  return bodyText(p, text, reg, y, 11, W6, x + 16);
}

function divider(p: PDFPage, y: number) {
  p.drawRectangle({ x: 64, y, width: W - 128, height: 0.5, color: W2 });
}

// ── Mockup layout constants ───────────────────────────────────────────────────
const MX  = 24;
const MY  = 40;
const MW  = 490;
const MH  = 490;
const SBW = 118;
const CX  = MX + SBW + 2;
const CW  = MW - SBW - 2;
const LX  = MX + MW + 14;
const LW  = W - LX - 14;

const NAV = ["Dashboard","Accounts","Transactions","Budgets","Reports","Mileage","Net Worth","Retirement","Settings"];

function drawSidebar(p: PDFPage, active: string, bold: PDFFont, reg: PDFFont) {
  p.drawRectangle({ x: MX, y: MY, width: SBW, height: MH, color: MSBC });
  p.drawRectangle({ x: MX + 6, y: MY + MH - 32, width: 22, height: 20, color: GRENC });
  p.drawText("FT", { x: MX + 11, y: MY + MH - 25, size: 8, font: bold, color: W1 });
  p.drawText("FinanceTracker", { x: MX + 32, y: MY + MH - 24, size: 6.5, font: bold, color: W1 });
  let ny = MY + MH - 50;
  for (const item of NAV) {
    const on = item === active;
    if (on) {
      p.drawRectangle({ x: MX, y: ny - 3, width: SBW, height: 17, color: hex("#ffffff0f") });
      p.drawRectangle({ x: MX, y: ny - 3, width: 3, height: 17, color: GRENC });
    }
    p.drawText(item, { x: MX + 12, y: ny + 1, size: 7, font: on ? bold : reg, color: on ? W1 : W4 });
    ny -= 22;
  }
}

function drawContentBg(p: PDFPage, pageTitle: string, bold: PDFFont) {
  p.drawRectangle({ x: CX, y: MY, width: CW, height: MH, color: MBGC });
  p.drawRectangle({ x: CX, y: MY + MH - 28, width: CW, height: 28, color: MSBC });
  p.drawText(pageTitle, { x: CX + 10, y: MY + MH - 18, size: 9, font: bold, color: W1 });
}

function drawMockupFrame(p: PDFPage, active: string, pageTitle: string, bold: PDFFont, reg: PDFFont) {
  p.drawRectangle({ x: MX, y: MY, width: MW, height: MH, color: MBGC });
  drawSidebar(p, active, bold, reg);
  drawContentBg(p, pageTitle, bold);
  p.drawRectangle({ x: MX, y: MY, width: MW, height: MH, borderColor: MBRDC, borderWidth: 1 });
}

function mockTitle(p: PDFPage, text: string, bold: PDFFont) {
  p.drawText(text, { x: MX, y: MY + MH + 18, size: 18, font: bold, color: W1 });
}

function annLegendHeader(p: PDFPage, bold: PDFFont) {
  p.drawText("Annotations", { x: LX, y: MY + MH + 10, size: 8, font: bold, color: hex("#f59e0b") });
  p.drawRectangle({ x: LX, y: MY + MH + 4, width: LW, height: 0.5, color: hex("#f59e0b") });
}

function annItem(p: PDFPage, num: number, head: string, detail: string, y: number, bold: PDFFont, reg: PDFFont): number {
  p.drawEllipse({ x: LX + 8, y: y + 5, xScale: 8, yScale: 8, color: AMBC });
  const ns = String(num);
  p.drawText(ns, { x: num < 10 ? LX + 5 : LX + 4, y: y + 1, size: 7, font: bold, color: hex("#000000") });
  p.drawText(head, { x: LX + 20, y: y + 5, size: 8, font: bold, color: W1 });
  let cy = y - 6;
  const words = detail.split(" ");
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (reg.widthOfTextAtSize(test, 7) > LW - 22 && line) {
      p.drawText(line, { x: LX + 20, y: cy, size: 7, font: reg, color: W4 });
      cy -= 9;
      line = w;
    } else { line = test; }
  }
  if (line) { p.drawText(line, { x: LX + 20, y: cy, size: 7, font: reg, color: W4 }); cy -= 9; }
  return cy - 10;
}

function callout(p: PDFPage, x: number, y: number, w: number, h: number, num: number, bold: PDFFont) {
  p.drawRectangle({ x, y, width: w, height: h, borderColor: AMBC, borderWidth: 1.5 });
  const bx = x + w + 2;
  const by = y + h + 2;
  p.drawEllipse({ x: bx, y: by, xScale: 8, yScale: 8, color: AMBC });
  p.drawText(String(num), { x: num < 10 ? bx - 3 : bx - 5, y: by - 4, size: 7, font: bold, color: hex("#000000") });
}

function mockCard(p: PDFPage, x: number, y: number, w: number, h: number, label: string, value: string, sub: string, color: string, bold: PDFFont, reg: PDFFont) {
  p.drawRectangle({ x, y, width: w, height: h, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
  p.drawText(label, { x: x + 6, y: y + h - 13, size: 6, font: reg, color: W4 });
  p.drawText(value, { x: x + 6, y: y + h - 27, size: 10, font: bold, color: hex(color) });
  p.drawText(sub, { x: x + 6, y: y + h - 39, size: 5.5, font: reg, color: W4 });
}

function mockBtn(p: PDFPage, x: number, y: number, w: number, h: number, label: string, color: string, bold: PDFFont) {
  p.drawRectangle({ x, y, width: w, height: h, color: hex(color) });
  const tw = bold.widthOfTextAtSize(label, 7);
  p.drawText(label, { x: x + (w - tw) / 2, y: y + h / 2 - 3, size: 7, font: bold, color: W1 });
}

function mockProgressBar(p: PDFPage, x: number, y: number, w: number, h: number, pct: number, color: string) {
  p.drawRectangle({ x, y, width: w, height: h, color: hex("#ffffff10") });
  p.drawRectangle({ x, y, width: Math.min(pct, 1) * w, height: h, color: hex(color) });
}

function mockTableRow(p: PDFPage, x: number, y: number, w: number, cells: string[], widths: number[], reg: PDFFont, highlight = false, highColor = "#f59e0b20") {
  if (highlight) p.drawRectangle({ x, y, width: w, height: 15, color: hex(highColor) });
  p.drawRectangle({ x, y, width: w, height: 0.5, color: MBRDC });
  let cx = x + 5;
  for (let i = 0; i < cells.length; i++) {
    p.drawText(cells[i], { x: cx, y: y + 4, size: 6, font: reg, color: highlight ? AMBC : W6 });
    cx += widths[i];
  }
}

function mockTH(p: PDFPage, x: number, y: number, w: number, cols: {label:string;w:number}[], bold: PDFFont) {
  p.drawRectangle({ x, y, width: w, height: 15, color: hex("#ffffff0a") });
  let cx = x + 5;
  for (const c of cols) {
    p.drawText(c.label, { x: cx, y: y + 4, size: 6, font: bold, color: W4 });
    cx += c.w;
  }
}

// ── PDF Builder ───────────────────────────────────────────────────────────────
async function buildPdf(): Promise<Uint8Array> {
  const doc  = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg  = await doc.embedFont(StandardFonts.Helvetica);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const TOTAL = 24;

  // ── 1. Cover ─────────────────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    p.drawEllipse({ x: W / 2, y: H / 2 + 80, xScale: 32, yScale: 32, color: hex("#22c55e33") });
    p.drawText("FinanceTracker", { x: W / 2 - 165, y: H / 2 + 40, size: 52, font: bold, color: W1 });
    p.drawText("Complete Setup & User Guide", { x: W / 2 - 172, y: H / 2 - 14, size: 22, font: reg, color: W6 });
    p.drawText("Anderson Family Financial Command Center  -  2026 Setup Guide", { x: W / 2 - 196, y: H / 2 - 60, size: 11, font: reg, color: W4 });
    p.drawRectangle({ x: 0, y: 0, width: W, height: 2, color: GRENC });
    slideNum(p, 1, TOTAL, bold);
  }

  // ── 2. What This App Does ─────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#3b82f6");
    slideTitle(p, "What This App Does", bold);
    const items = [
      ["Bank Sync",           "Connect all accounts via Plaid  -  read-only, secure, automatic"],
      ["Classify Transactions","Tag each transaction to the right company + category"],
      ["P&L Reports",         "Profit & Loss per entity, every month"],
      ["Tax Estimator",       "Track deductions, estimate quarterly SE tax payments"],
      ["FIRE Calculator",     "Know exactly when you can retire based on real numbers"],
      ["Net Worth",           "Complete asset & liability snapshot updated monthly"],
    ];
    let y = H - 130;
    for (const [label, desc] of items) {
      p.drawText(label, { x: 80, y, size: 13, font: bold, color: W1 });
      p.drawText(desc,  { x: 260, y, size: 11, font: reg, color: W6 });
      y -= 52;
      divider(p, y + 38);
    }
    slideNum(p, 2, TOTAL, bold);
  }

  // ── 3. Your 5 Companies ───────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#8b5cf6");
    slideTitle(p, "Your 5 Companies", bold);
    const entities = [
      { name: "Amazing Blue Inc",          color: "#3b82f6", desc: "Main holding company  -  consulting & primary income" },
      { name: "Amazing Blue Services LLC", color: "#06b6d4", desc: "Service contracts & ongoing consulting agreements" },
      { name: "Amazing Blue Express LLC",  color: "#8b5cf6", desc: "Freight & trucking operations" },
      { name: "Anderson Leasing LLC",      color: "#f59e0b", desc: "Fleet leasing  -  spouse visible" },
      { name: "Fargo Fluids LLC",          color: "#10b981", desc: "Chemical supply  -  PetroChem, Gulf Energy clients" },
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

  // ── 4. Demo Credentials ───────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    slideTitle(p, "Demo Login Credentials", bold);
    p.drawText("Use these to explore the app with sample data loaded", { x: 64, y: H - 110, size: 12, font: reg, color: W4 });
    const accs = [
      { role: "Admin (John Anderson)",  user: "john",  note: "Full access  -  all 5 companies + reports" },
      { role: "Spouse (Sarah Anderson)", user: "sarah", note: "View Anderson Leasing + personal finances" },
    ];
    let y = H - 160;
    for (const a of accs) {
      p.drawRectangle({ x: 64, y: y - 12, width: W - 128, height: 52, color: hex("#ffffff08") });
      p.drawText(a.role, { x: 80, y, size: 13, font: bold, color: W1 });
      p.drawText(`Username: ${a.user}     Password: Demo1234!`, { x: 80, y: y - 18, size: 11, font: mono, color: GRENC });
      p.drawText(a.note, { x: 80, y: y - 34, size: 10, font: reg, color: W4 });
      y -= 80;
    }
    p.drawText("WARNING:  Change passwords before entering real financial data.", { x: 64, y: y - 10, size: 11, font: bold, color: hex("#f59e0b") });
    slideNum(p, 4, TOTAL, bold);
  }

  // ── 5. Dashboard (mockup) ─────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Dashboard", "Dashboard", bold, reg);
    mockTitle(p, "Dashboard  -  Your Financial Command Center", bold);
    annLegendHeader(p, bold);

    // Filter tabs
    const tabY = MY + MH - 48;
    const tabLabels = ["All", "Home", "Business"];
    let tx = CX + 10;
    for (let i = 0; i < tabLabels.length; i++) {
      if (i === 0) {
        p.drawRectangle({ x: tx - 4, y: tabY - 5, width: 26, height: 16, color: GRENC });
        p.drawText(tabLabels[i], { x: tx, y: tabY, size: 7, font: bold, color: W1 });
      } else {
        p.drawText(tabLabels[i], { x: tx, y: tabY, size: 7, font: reg, color: W4 });
      }
      tx += 38;
    }

    // 4 stat cards
    const cardW = (CW - 20) / 4 - 3;
    const cardH = 54;
    const cardY = MY + MH - 110;
    const cards = [
      { label: "Net Income",      value: "+$22,140", sub: "this month",  color: "#22c55e" },
      { label: "Total Expenses",  value: "$14,260",  sub: "this month",  color: "#ef4444" },
      { label: "Net Worth",       value: "$887,780", sub: "all accounts",color: "#3b82f6" },
      { label: "FIRE Progress",   value: "61%",      sub: "of goal",     color: "#f59e0b" },
    ];
    let ccx = CX + 5;
    for (const c of cards) {
      mockCard(p, ccx, cardY, cardW, cardH, c.label, c.value, c.sub, c.color, bold, reg);
      ccx += cardW + 4;
    }

    // Donut chart area
    const botY = MY + 10;
    const botH = cardY - botY - 10;
    const halfW = (CW - 14) / 2;
    p.drawRectangle({ x: CX + 5, y: botY, width: halfW, height: botH, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
    p.drawText("Spending by Category", { x: CX + 12, y: botY + botH - 13, size: 7, font: bold, color: W4 });
    const dc = { x: CX + 5 + halfW / 2, y: botY + botH / 2 - 8 };
    p.drawEllipse({ x: dc.x, y: dc.y, xScale: 38, yScale: 38, color: hex("#334155") });
    p.drawEllipse({ x: dc.x, y: dc.y, xScale: 23, yScale: 23, color: MBGC });
    p.drawText("$14,260", { x: dc.x - 18, y: dc.y - 4, size: 6.5, font: bold, color: W6 });

    // Budget bars
    const budX = CX + 5 + halfW + 6;
    p.drawRectangle({ x: budX, y: botY, width: halfW, height: botH, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
    p.drawText("Budget Status", { x: budX + 8, y: botY + botH - 13, size: 7, font: bold, color: W4 });
    const buds = [
      { name: "Gas & Auto",     pct: 0.73, color: "#22c55e" },
      { name: "Software",       pct: 0.91, color: "#f59e0b" },
      { name: "Office Supplies",pct: 0.45, color: "#22c55e" },
      { name: "Insurance",      pct: 1.05, color: "#ef4444" },
    ];
    let by = botY + botH - 28;
    for (const b of buds) {
      p.drawText(b.name, { x: budX + 8, y: by, size: 5.5, font: reg, color: W6 });
      by -= 9;
      mockProgressBar(p, budX + 8, by, halfW - 16, 5, b.pct, b.color);
      by -= 12;
    }

    // Callouts
    callout(p, CX + 6, tabY - 6, 115, 22, 1, bold);
    callout(p, CX + 5, cardY, cardW, cardH, 2, bold);
    callout(p, CX + 5 + (cardW + 4) * 3, cardY, cardW, cardH, 3, bold);
    callout(p, budX, botY, halfW, botH, 4, bold);

    let ly = MY + MH - 18;
    ly = annItem(p, 1, "Entity Filter", "Switch between All, Home, and Business to see only that category of spending.", ly, bold, reg);
    ly = annItem(p, 2, "Net Income Card", "Monthly income minus expenses across all connected accounts.", ly, bold, reg);
    ly = annItem(p, 3, "FIRE Progress", "Tracks your % toward financial independence based on real savings.", ly, bold, reg);
    annItem(p, 4, "Budget Status", "Real-time bars show each category's spend vs. budget limit.", ly, bold, reg);

    slideNum(p, 5, TOTAL, bold);
  }

  // ── 6. Step 1 - Connect Bank Accounts ────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#3b82f6");
    slideTitle(p, "Step 1  -  Connect Bank Accounts", bold);
    p.drawText("Accounts page -> Connect Bank Account -> follow Plaid Link -> select your institution", { x: 64, y: H - 108, size: 11, font: reg, color: W6, maxWidth: W - 128 });
    let y = H - 148;
    const items = [
      "Start with Chase Business Checking (Amazing Blue Inc)",
      "Plaid Link opens a secure modal  -  enter your online banking credentials",
      "Credentials are NOT stored  -  Plaid gives us a read-only access token only",
      "Connect one account, let it sync, then connect the next",
      "7 bank accounts pre-configured in sample data for reference",
    ];
    for (const item of items) { y = bullet(p, item, reg, y, "#3b82f6") - 8; }
    slideNum(p, 6, TOTAL, bold);
  }

  // ── 7. Accounts Page (mockup) ─────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Accounts", "Connected Accounts", bold, reg);
    mockTitle(p, "Accounts Page  -  Connect & Manage Bank Accounts", bold);
    annLegendHeader(p, bold);

    // Connect button
    const btnX = CX + CW - 130;
    const btnY = MY + MH - 50;
    mockBtn(p, btnX, btnY - 14, 120, 20, "+ Connect Bank Account", "#22c55e", bold);

    // Bank account cards
    const banks = [
      { name: "Chase Business Checking", last4: "4821", bal: "$42,350.80", entity: "Amazing Blue Inc", color: "#3b82f6" },
      { name: "Wells Fargo Savings",     last4: "7734", bal: "$28,750.00", entity: "Amazing Blue Inc", color: "#06b6d4" },
      { name: "Bank of America Chk",     last4: "2291", bal: "$15,200.45", entity: "AB Express LLC",   color: "#8b5cf6" },
    ];
    let bcy = MY + MH - 80;
    for (const b of banks) {
      p.drawRectangle({ x: CX + 5, y: bcy - 46, width: CW - 10, height: 50, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
      p.drawRectangle({ x: CX + 5, y: bcy - 46, width: 4, height: 50, color: hex(b.color) });
      p.drawText(b.name, { x: CX + 16, y: bcy, size: 8, font: bold, color: W1 });
      p.drawText(`...${b.last4}`, { x: CX + 16, y: bcy - 13, size: 7, font: reg, color: W4 });
      p.drawText(b.bal, { x: CX + CW - 80, y: bcy, size: 10, font: bold, color: hex(b.color) });
      p.drawText(b.entity, { x: CX + 16, y: bcy - 27, size: 6.5, font: reg, color: W4 });
      mockBtn(p, CX + CW - 65, bcy - 30, 55, 16, "Sync Now", "#334155", bold);
      bcy -= 60;
    }

    // Callouts
    callout(p, btnX - 2, btnY - 16, 124, 24, 1, bold);
    callout(p, CX + 5, MY + MH - 130, CW - 10, 50, 2, bold);
    callout(p, CX + CW - 67, bcy + 38, 57, 18, 3, bold);

    let ly = MY + MH - 18;
    ly = annItem(p, 1, "Connect Bank Account", "Opens Plaid Link - secure OAuth flow. Your credentials go directly to your bank, never to this app.", ly, bold, reg);
    ly = annItem(p, 2, "Account Card", "Shows bank name, last 4 digits, real-time balance, and which entity it belongs to.", ly, bold, reg);
    annItem(p, 3, "Sync Now", "Fetches the latest transactions from that specific account on demand.", ly, bold, reg);

    slideNum(p, 7, TOTAL, bold);
  }

  // ── 8. Step 2 - Auto-Tagging ──────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    slideTitle(p, "Step 2  -  Set Up Auto-Tagging Rules", bold);
    p.drawText("Business -> Auto-Tagging -> New Rule  -  do this BEFORE connecting banks so your first sync is already classified", { x: 64, y: H - 108, size: 11, font: reg, color: W6, maxWidth: W - 128 });
    let y = H - 148;
    const items = [
      "Merchant name pattern -> assign entity, category, type, and tax deductible flag",
      "Example: 'Shell Oil' -> Gas & Auto, Amazing Blue Express LLC, Business, Deductible",
      "26 sample rules pre-loaded (QuickBooks, Salesforce, McLeod, Shell, Pilot, etc.)",
      "Rules apply retroactively  -  click 'Apply Rules' to re-tag existing transactions",
      "Order matters: more specific rules should come before general ones",
    ];
    for (const item of items) { y = bullet(p, item, reg, y, "#22c55e") - 8; }
    slideNum(p, 8, TOTAL, bold);
  }

  // ── 9. Auto-Tagging Rules Page (mockup) ───────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Transactions", "Auto-Tagging Rules", bold, reg);
    mockTitle(p, "Auto-Tagging Rules  -  Automate Transaction Classification", bold);
    annLegendHeader(p, bold);

    const btnY = MY + MH - 50;
    mockBtn(p, CX + 5, btnY - 14, 80, 18, "+ New Rule", "#22c55e", bold);
    mockBtn(p, CX + CW - 90, btnY - 14, 82, 18, "Apply All Rules", "#3b82f6", bold);

    const cols = [
      { label: "Merchant Pattern", w: 110 },
      { label: "Category",         w: 80  },
      { label: "Entity",           w: 105 },
      { label: "Type",             w: 55  },
      { label: "Ded.",             w: 20  },
    ];
    const totalW = CW - 10;
    mockTH(p, CX + 5, MY + MH - 65, totalW, cols, bold);

    const rows = [
      ["Shell Oil / Shell Gas",  "Gas & Auto",      "AB Express LLC",     "Business", "Yes"],
      ["QuickBooks",             "Software",        "Amazing Blue Inc",   "Business", "Yes"],
      ["Salesforce",             "Software",        "AB Services LLC",    "Business", "Yes"],
      ["Pilot Flying J / Loves", "Fuel",            "AB Express LLC",     "Business", "Yes"],
      ["Comcast Business",       "Utilities",       "Amazing Blue Inc",   "Business", "Yes"],
      ["Amazon Business",        "Office Supplies", "Amazing Blue Inc",   "Business", "Yes"],
      ["Geico / Progressive",    "Insurance",       "Anderson Leasing",   "Business", "Yes"],
    ];
    let ry = MY + MH - 80;
    for (const row of rows) {
      const ws = cols.map(c => c.w);
      mockTableRow(p, CX + 5, ry, totalW, row, ws, reg, false);
      ry -= 16;
    }

    callout(p, CX + 4, btnY - 15, 82, 20, 1, bold);
    callout(p, CX + 5, MY + MH - 65, totalW, 16, 2, bold);
    callout(p, CX + 5, MY + MH - 80, totalW, 16, 3, bold);
    callout(p, CX + CW - 92, btnY - 15, 84, 20, 4, bold);

    let ly = MY + MH - 18;
    ly = annItem(p, 1, "+ New Rule", "Create a rule BEFORE connecting banks so transactions are classified from day one.", ly, bold, reg);
    ly = annItem(p, 2, "Table Header", "Each column: pattern to match, category to assign, entity, business/home type, and deductibility.", ly, bold, reg);
    ly = annItem(p, 3, "Rule Row", "Click any row to edit. More specific patterns should be listed above general ones.", ly, bold, reg);
    annItem(p, 4, "Apply All Rules", "Re-tag ALL existing transactions using current rules. Safe to run multiple times.", ly, bold, reg);

    slideNum(p, 9, TOTAL, bold);
  }

  // ── 10. Step 3 - Classify Transactions ────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#8b5cf6");
    slideTitle(p, "Step 3  -  Classify Transactions", bold);
    p.drawText("Transactions page -> filter 'Uncategorized' -> click any row to assign entity + category", { x: 64, y: H - 108, size: 11, font: reg, color: W6, maxWidth: W - 128 });
    let y = H - 148;
    const items = [
      "Set Entity: which of the 5 companies (or Personal) this belongs to",
      "Set Type: Business or Home/Personal",
      "Set Category: Gas & Auto, Office Supplies, Software, etc.",
      "Check 'Tax Deductible' for legitimate business expenses",
      "Auto-tagging rules handle 80%+ of classification automatically",
    ];
    for (const item of items) { y = bullet(p, item, reg, y, "#8b5cf6") - 8; }
    slideNum(p, 10, TOTAL, bold);
  }

  // ── 11. Transactions Page (mockup) ────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Transactions", "Transactions", bold, reg);
    mockTitle(p, "Transactions  -  Classify, Tag & Track Every Dollar", bold);
    annLegendHeader(p, bold);

    // Filter bar
    const fY = MY + MH - 52;
    p.drawRectangle({ x: CX + 5, y: fY - 12, width: CW - 10, height: 18, color: MSBC, borderColor: MBRDC, borderWidth: 0.5 });
    const filters = ["Entity: All", "Type: All", "Category: All", "Uncategorized", "Date Range"];
    let fx = CX + 12;
    for (const f of filters) {
      p.drawText(f, { x: fx, y: fY - 5, size: 6, font: reg, color: W4 });
      fx += reg.widthOfTextAtSize(f, 6) + 16;
    }

    // Table
    const cols = [
      { label: "Date",     w: 45  },
      { label: "Merchant", w: 95  },
      { label: "Amount",   w: 45  },
      { label: "Entity",   w: 80  },
      { label: "Category", w: 65  },
      { label: "Type",     w: 40  },
    ];
    const tw = CW - 10;
    mockTH(p, CX + 5, MY + MH - 68, tw, cols, bold);
    const ws = cols.map(c => c.w);

    const trows = [
      { cells: ["Jun 28", "Shell Oil #4821",    "$142.50", "AB Express",  "Gas & Auto",      "Business"], hi: false },
      { cells: ["Jun 28", "UBER*TRIP",           "$38.20",  "",            "Uncategorized",   ""],          hi: true  },
      { cells: ["Jun 27", "QuickBooks Online",   "$55.00",  "Amazing Blue","Software",        "Business"], hi: false },
      { cells: ["Jun 27", "AMAZON MARKETPLACE",  "$214.60", "",            "Uncategorized",   ""],          hi: true  },
      { cells: ["Jun 26", "Pilot Flying J",      "$318.90", "AB Express",  "Fuel",            "Business"], hi: false },
      { cells: ["Jun 26", "Comcast Business",    "$189.00", "Amazing Blue","Utilities",       "Business"], hi: false },
      { cells: ["Jun 25", "GEICO INS",           "$426.00", "",            "Uncategorized",   ""],          hi: true  },
    ];
    let ry = MY + MH - 83;
    for (const row of trows) {
      mockTableRow(p, CX + 5, ry, tw, row.cells, ws, reg, row.hi);
      ry -= 16;
    }

    // Edit panel at bottom for uncategorized item
    const editY = MY + 12;
    const editH = 52;
    p.drawRectangle({ x: CX + 5, y: editY, width: CW - 10, height: editH, color: MSBC, borderColor: hex("#f59e0b"), borderWidth: 1 });
    p.drawText("Edit Transaction  -  UBER*TRIP  -  $38.20", { x: CX + 14, y: editY + editH - 12, size: 7, font: bold, color: W1 });
    const fields = [
      { label: "Entity:", val: "[ Amazing Blue Inc     v ]", x: CX + 14 },
      { label: "Category:", val: "[ Transportation       v ]", x: CX + 14 + 120 },
      { label: "Type:", val: "[ Business             v ]", x: CX + 14 + 240 },
    ];
    for (const f of fields) {
      p.drawText(f.label, { x: f.x, y: editY + editH - 25, size: 6, font: bold, color: W4 });
      p.drawRectangle({ x: f.x, y: editY + editH - 42, width: 110, height: 14, color: hex("#ffffff08"), borderColor: MBRDC, borderWidth: 0.5 });
      p.drawText(f.val, { x: f.x + 4, y: editY + editH - 38, size: 6, font: reg, color: W6 });
    }
    // Tax deductible checkbox
    const cbX = CX + 14;
    p.drawRectangle({ x: cbX, y: editY + 4, width: 10, height: 10, color: GRENC });
    p.drawText("Tax Deductible", { x: cbX + 14, y: editY + 6, size: 7, font: bold, color: W1 });

    // Callouts
    callout(p, CX + 5, fY - 13, CW - 10, 20, 1, bold);
    callout(p, CX + 5, MY + MH - 99, tw, 16, 2, bold);
    callout(p, CX + 5, editY, CW - 10, editH, 3, bold);
    callout(p, cbX - 2, editY + 2, 90, 14, 4, bold);

    let ly = MY + MH - 18;
    ly = annItem(p, 1, "Filter Bar", "Filter by entity, type, category, or 'Uncategorized' to find what needs attention.", ly, bold, reg);
    ly = annItem(p, 2, "Highlighted Rows", "Amber rows = uncategorized. These need your attention to be properly classified.", ly, bold, reg);
    ly = annItem(p, 3, "Edit Panel", "Click any row to open this panel. Assign entity, category, and type inline.", ly, bold, reg);
    annItem(p, 4, "Tax Deductible", "Check this to flag as a deductible business expense tracked in the Tax Estimator.", ly, bold, reg);

    slideNum(p, 11, TOTAL, bold);
  }

  // ── 12. Step 4 - P&L Reports ──────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#f59e0b");
    slideTitle(p, "Step 4  -  Run P&L Reports", bold);
    p.drawText("Reports -> P&L tab -> select entity and date range", { x: 64, y: H - 108, size: 11, font: reg, color: W6, maxWidth: W - 128 });
    let y = H - 148;
    const items = [
      "Revenue = all negative-amount transactions (Plaid convention: credits are negative)",
      "Expenses = all positive-amount transactions",
      "Filter by entity: see P&L for just Amazing Blue Express, or All companies",
      "6-month bar chart shows income vs expenses trend",
      "Export data or screenshot for your accountant",
    ];
    for (const item of items) { y = bullet(p, item, reg, y, "#f59e0b") - 8; }
    slideNum(p, 12, TOTAL, bold);
  }

  // ── 13. Reports Page (mockup) ─────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Reports", "Reports & Analytics", bold, reg);
    mockTitle(p, "Reports  -  P&L by Entity, Income vs Expenses", bold);
    annLegendHeader(p, bold);

    // Tab bar
    const tabY = MY + MH - 50;
    const tabs = ["Overview", "P&L", "Expenses", "FIRE"];
    let tx = CX + 8;
    for (let i = 0; i < tabs.length; i++) {
      const on = i === 1;
      if (on) {
        p.drawRectangle({ x: tx - 4, y: tabY - 6, width: 28, height: 18, color: hex("#1d4ed8") });
      }
      p.drawText(tabs[i], { x: tx, y: tabY, size: 7, font: on ? bold : reg, color: on ? W1 : W4 });
      tx += tabs[i].length * 5.5 + 12;
    }

    // Entity selector
    const selX = CX + CW - 145;
    p.drawRectangle({ x: selX, y: tabY - 6, width: 135, height: 18, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
    p.drawText("Entity: Amazing Blue Inc  v", { x: selX + 5, y: tabY, size: 6.5, font: reg, color: W6 });

    // P&L table
    const plCols = [
      { label: "Month",    w: 55  },
      { label: "Revenue",  w: 70  },
      { label: "Expenses", w: 70  },
      { label: "Net",      w: 60  },
      { label: "Tax Ded.", w: 55  },
    ];
    const tw = CW - 10;
    mockTH(p, CX + 5, MY + MH - 68, tw, plCols, bold);
    const plws = plCols.map(c => c.w);
    const plRows = [
      ["Jun 2026", "$128,500", "$34,820", "+$93,680", "$28,440"],
      ["May 2026", "$115,200", "$31,950", "+$83,250", "$25,100"],
      ["Apr 2026", "$131,800", "$38,400", "+$93,400", "$30,200"],
      ["Mar 2026", "$99,400",  "$29,110", "+$70,290", "$22,800"],
      ["Feb 2026", "$107,600", "$33,200", "+$74,400", "$26,500"],
      ["Jan 2026", "$123,900", "$35,700", "+$88,200", "$29,100"],
    ];
    let ry = MY + MH - 83;
    for (const row of plRows) {
      p.drawRectangle({ x: CX + 5, y: ry, width: tw, height: 0.5, color: MBRDC });
      let cx2 = CX + 10;
      const widths = plws;
      p.drawText(row[0], { x: cx2, y: ry + 4, size: 6, font: reg, color: W6 }); cx2 += widths[0];
      p.drawText(row[1], { x: cx2, y: ry + 4, size: 6, font: reg, color: GRENC }); cx2 += widths[1];
      p.drawText(row[2], { x: cx2, y: ry + 4, size: 6, font: reg, color: hex("#ef4444") }); cx2 += widths[2];
      p.drawText(row[3], { x: cx2, y: ry + 4, size: 6, font: bold, color: GRENC }); cx2 += widths[3];
      p.drawText(row[4], { x: cx2, y: ry + 4, size: 6, font: reg, color: W4 });
      ry -= 16;
    }

    // Bar chart
    const bchY = MY + 14;
    const bchH = ry - bchY - 8;
    const bchW = CW - 10;
    p.drawRectangle({ x: CX + 5, y: bchY, width: bchW, height: bchH, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
    p.drawText("6-Month Income vs Expenses", { x: CX + 12, y: bchY + bchH - 13, size: 7, font: bold, color: W4 });
    const months = ["Jan","Feb","Mar","Apr","May","Jun"];
    const revenues = [123900, 107600, 131800, 99400, 115200, 128500];
    const expenses = [35700,  33200,  38400,  29110, 31950,  34820 ];
    const bw = (bchW - 30) / months.length;
    for (let i = 0; i < months.length; i++) {
      const bx2 = CX + 5 + 10 + i * bw;
      const maxV = 140000;
      const revH = ((revenues[i] / maxV) * (bchH - 30));
      const expH = ((expenses[i] / maxV) * (bchH - 30));
      p.drawRectangle({ x: bx2 + 2, y: bchY + 4, width: bw / 2 - 2, height: revH, color: GRENC });
      p.drawRectangle({ x: bx2 + bw / 2 + 1, y: bchY + 4, width: bw / 2 - 2, height: expH, color: hex("#ef4444") });
      p.drawText(months[i], { x: bx2 + 4, y: bchY + 2, size: 5, font: reg, color: W4 });
    }

    // Callouts
    callout(p, selX - 2, tabY - 8, 139, 22, 1, bold);
    callout(p, CX + 60, tabY - 8, 32, 22, 2, bold);
    callout(p, CX + 5 + plws[0] + plws[1] + plws[2], MY + MH - 83, plws[3], 16 * 3, 3, bold);
    callout(p, CX + 5, bchY, bchW, bchH, 4, bold);

    let ly = MY + MH - 18;
    ly = annItem(p, 1, "Entity Selector", "Pick any of your 5 companies or 'All' to see combined P&L.", ly, bold, reg);
    ly = annItem(p, 2, "P&L Tab", "Shows revenue, expenses, net profit, and deductible expenses by month.", ly, bold, reg);
    ly = annItem(p, 3, "Net Column", "Green = profitable month. Revenue uses Plaid sign convention (credits = negative).", ly, bold, reg);
    annItem(p, 4, "Bar Chart", "6-month visual trend. Green bars = income, red bars = expenses.", ly, bold, reg);

    slideNum(p, 13, TOTAL, bold);
  }

  // ── 14. Auto-Tagging Rules Table ──────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#06b6d4");
    slideTitle(p, "Sample Auto-Tagging Rules (Pre-Loaded)", bold);
    const rows = [
      ["Shell Oil / Shell Gas",    "Gas & Auto",       "AB Express LLC",   "Business","Yes"],
      ["QuickBooks",               "Software",         "Amazing Blue Inc", "Business","Yes"],
      ["Salesforce",               "Software",         "AB Services LLC",  "Business","Yes"],
      ["McLeod Software",          "Software",         "AB Express LLC",   "Business","Yes"],
      ["Pilot Flying J / Loves",   "Fuel",             "AB Express LLC",   "Business","Yes"],
      ["Comcast Business",         "Utilities",        "Amazing Blue Inc", "Business","Yes"],
      ["Amazon Business",          "Office Supplies",  "Amazing Blue Inc", "Business","Yes"],
      ["Geico / Progressive",      "Insurance",        "Anderson Leasing", "Business","Yes"],
      ["Univar Solutions",         "Inventory",        "Fargo Fluids LLC", "Business","Yes"],
    ];
    const cols2 = [200, 130, 160, 90, 40];
    const headers = ["Merchant Pattern", "Category", "Entity", "Type", "Ded."];
    let y = H - 120;
    p.drawRectangle({ x: 64, y: y - 4, width: W - 128, height: 20, color: hex("#ffffff10") });
    let x = 74;
    for (let i = 0; i < headers.length; i++) {
      p.drawText(headers[i], { x, y, size: 10, font: bold, color: hex("#06b6d4") });
      x += cols2[i];
    }
    y -= 26;
    for (const row of rows) {
      x = 74;
      for (let i = 0; i < row.length; i++) {
        p.drawText(row[i], { x, y, size: 10, font: reg, color: W6 });
        x += cols2[i];
      }
      y -= 20;
      divider(p, y + 10);
    }
    p.drawText("+ 17 more rules pre-loaded. Edit or add your own in the Auto-Tagging Rules page.", { x: 64, y: y - 16, size: 10, font: reg, color: W4 });
    slideNum(p, 14, TOTAL, bold);
  }

  // ── 15. P&L Overview ──────────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#10b981");
    slideTitle(p, "P&L Overview  -  6 Months Sample Data (Jan-Jun 2026)", bold);
    const entities2 = [
      { name: "Amazing Blue Inc",     color: "#3b82f6", net: "$605,735" },
      { name: "AB Express LLC",       color: "#8b5cf6", net: "$395,015" },
      { name: "AB Services LLC",      color: "#06b6d4", net: "$305,838" },
      { name: "Fargo Fluids LLC",     color: "#10b981", net: "$200,007" },
      { name: "Anderson Leasing LLC", color: "#f59e0b", net: "$115,495" },
      { name: "Personal (Sarah W-2)", color: "#ec4899", net: "$65,970"  },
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
    slideNum(p, 15, TOTAL, bold);
  }

  // ── 16. Net Worth Tracker (text) ──────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#3b82f6");
    slideTitle(p, "Net Worth Tracker", bold);
    p.drawText("Sample entries pre-loaded  -  update with your real values", { x: 64, y: H - 108, size: 11, font: reg, color: W4 });
    const nwItems = [
      ["ASSET",    "Primary Residence",              "#22c55e", "$485,000"],
      ["ASSET",    "Business Checking (all 5)",      "#22c55e", "$145,780"],
      ["ASSET",    "Retirement Accounts",            "#22c55e", "$399,000"],
      ["ASSET",    "Fleet Assets (Anderson Leasing)","#22c55e", "$380,000"],
      ["LIABILITY","Chase Home Mortgage",            "#ef4444", "-$312,000"],
      ["LIABILITY","SBA Loan (Anderson Fleet)",      "#ef4444", "-$210,000"],
    ];
    let y = H - 148;
    for (const [type, name, color, val] of nwItems) {
      p.drawText(type, { x: 64, y, size: 9, font: bold, color: hex(color) });
      p.drawText(name, { x: 130, y, size: 12, font: reg, color: W6 });
      p.drawText(val, { x: W - 120, y, size: 12, font: bold, color: hex(color) });
      y -= 38;
      divider(p, y + 22);
    }
    p.drawText("Estimated Net Worth:  $887,780", { x: 64, y: y - 10, size: 15, font: bold, color: GRENC });
    slideNum(p, 16, TOTAL, bold);
  }

  // ── 17. Net Worth Page (mockup) ───────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Net Worth", "Net Worth", bold, reg);
    mockTitle(p, "Net Worth  -  Complete Asset & Liability Snapshot", bold);
    annLegendHeader(p, bold);

    // Total display
    p.drawText("Total Net Worth", { x: CX + 10, y: MY + MH - 48, size: 8, font: reg, color: W4 });
    p.drawText("$887,780", { x: CX + 10, y: MY + MH - 70, size: 20, font: bold, color: GRENC });
    p.drawText("Assets $1,409,780  -  Liabilities $522,000", { x: CX + 10, y: MY + MH - 83, size: 7, font: reg, color: W4 });

    // Assets section
    const secY1 = MY + MH - 100;
    p.drawRectangle({ x: CX + 5, y: secY1 - 14, width: CW - 10, height: 16, color: hex("#22c55e15") });
    p.drawText("ASSETS", { x: CX + 12, y: secY1 - 8, size: 7, font: bold, color: GRENC });
    mockBtn(p, CX + CW - 70, secY1 - 12, 60, 14, "+ Add Asset", "#22c55e", bold);

    const assets = [
      { name: "Primary Residence",   val: "$485,000" },
      { name: "Business Checking",   val: "$145,780" },
      { name: "Retirement Accounts", val: "$399,000" },
    ];
    let ay = secY1 - 28;
    for (const a of assets) {
      p.drawText(a.name, { x: CX + 16, y: ay, size: 7, font: reg, color: W6 });
      p.drawText(a.val, { x: CX + CW - 60, y: ay, size: 7, font: bold, color: GRENC });
      p.drawRectangle({ x: CX + 5, y: ay - 6, width: CW - 10, height: 0.5, color: MBRDC });
      ay -= 18;
    }

    // Liabilities section
    const secY2 = ay - 10;
    p.drawRectangle({ x: CX + 5, y: secY2 - 14, width: CW - 10, height: 16, color: hex("#ef444415") });
    p.drawText("LIABILITIES", { x: CX + 12, y: secY2 - 8, size: 7, font: bold, color: hex("#ef4444") });
    mockBtn(p, CX + CW - 80, secY2 - 12, 70, 14, "+ Add Liability", "#ef4444", bold);

    const liabs = [
      { name: "Chase Home Mortgage",  val: "-$312,000" },
      { name: "SBA Loan (Fleet)",     val: "-$210,000" },
    ];
    let ly2 = secY2 - 28;
    for (const l of liabs) {
      p.drawText(l.name, { x: CX + 16, y: ly2, size: 7, font: reg, color: W6 });
      p.drawText(l.val, { x: CX + CW - 65, y: ly2, size: 7, font: bold, color: hex("#ef4444") });
      p.drawRectangle({ x: CX + 5, y: ly2 - 6, width: CW - 10, height: 0.5, color: MBRDC });
      ly2 -= 18;
    }

    // Trend chart placeholder
    const trendY = MY + 14;
    const trendH = ly2 - trendY - 12;
    p.drawRectangle({ x: CX + 5, y: trendY, width: CW - 10, height: trendH, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
    p.drawText("Monthly Net Worth Trend", { x: CX + 12, y: trendY + trendH - 13, size: 7, font: bold, color: W4 });
    const tData = [580000, 620000, 680000, 740000, 820000, 887780];
    const tBarW = (CW - 30) / tData.length;
    const maxT = 920000;
    for (let i = 0; i < tData.length; i++) {
      const bh = (tData[i] / maxT) * (trendH - 28);
      p.drawRectangle({ x: CX + 10 + i * tBarW, y: trendY + 6, width: tBarW - 3, height: bh, color: hex("#3b82f6") });
    }

    // Callouts
    callout(p, CX + 8, MY + MH - 72, 100, 22, 1, bold);
    callout(p, CX + CW - 72, secY1 - 14, 62, 16, 2, bold);
    callout(p, CX + CW - 82, secY2 - 14, 72, 16, 3, bold);
    callout(p, CX + 5, trendY, CW - 10, trendH, 4, bold);

    let ly3 = MY + MH - 18;
    ly3 = annItem(p, 1, "Net Worth Total", "Auto-calculated sum of all assets minus all liabilities in real time.", ly3, bold, reg);
    ly3 = annItem(p, 2, "+ Add Asset", "Add property, vehicles, investment accounts, or any other asset.", ly3, bold, reg);
    ly3 = annItem(p, 3, "+ Add Liability", "Add mortgages, business loans, credit card balances, or other debts.", ly3, bold, reg);
    annItem(p, 4, "Trend Chart", "Monthly snapshot history  -  watch your net worth grow over time.", ly3, bold, reg);

    slideNum(p, 17, TOTAL, bold);
  }

  // ── 18. FIRE Calculator (text) ────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#f59e0b");
    slideTitle(p, "Retirement & FIRE Calculator", bold);
    let y = H - 130;
    const items = [
      "Set your current age, target retirement age, and monthly savings rate",
      "App calculates your FIRE number: 25x your annual retirement income target",
      "Track compound growth projection over time with live chart",
      "Sample profile: Age 42 -> retire at 58, $6,800/mo contributions",
      "Solo 401k, SEP-IRA, Roth IRA, spouse 401k, HSA  -  all tracked separately",
      "Adjust contribution amounts to see how retirement date changes",
      "FIRE progress ring on dashboard  -  know your % to financial independence daily",
    ];
    for (const item of items) { y = bullet(p, item, reg, y, "#f59e0b") - 8; }
    slideNum(p, 18, TOTAL, bold);
  }

  // ── 19. Retirement Page (mockup) ──────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Retirement", "Retirement & FIRE", bold, reg);
    mockTitle(p, "Retirement  -  FIRE Calculator & Projection", bold);
    annLegendHeader(p, bold);

    // Left panel: FIRE summary
    const lpW = (CW - 12) / 2;
    const lpX = CX + 5;

    p.drawText("FIRE Number", { x: lpX + 6, y: MY + MH - 48, size: 7, font: reg, color: W4 });
    p.drawText("$4,500,000", { x: lpX + 6, y: MY + MH - 68, size: 17, font: bold, color: hex("#f59e0b") });
    p.drawText("25x annual income target of $180,000", { x: lpX + 6, y: MY + MH - 80, size: 6, font: reg, color: W4 });

    // Progress bar
    p.drawText("FIRE Progress  -  61%", { x: lpX + 6, y: MY + MH - 96, size: 7, font: bold, color: W1 });
    mockProgressBar(p, lpX + 6, MY + MH - 113, lpW - 12, 12, 0.61, "#f59e0b");
    p.drawText("$2,745,000 saved of $4,500,000 goal", { x: lpX + 6, y: MY + MH - 128, size: 6, font: reg, color: W4 });

    // Key stats
    const stats = [
      { label: "Current Age",         val: "42" },
      { label: "Target Retire Age",   val: "58" },
      { label: "Years to FIRE",       val: "9.2 yrs" },
      { label: "Monthly Contribution",val: "$6,800" },
    ];
    let sy = MY + MH - 150;
    for (const s of stats) {
      p.drawRectangle({ x: lpX + 4, y: sy - 18, width: lpW - 8, height: 22, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
      p.drawText(s.label, { x: lpX + 10, y: sy - 6, size: 6, font: reg, color: W4 });
      p.drawText(s.val, { x: lpX + lpW - 10 - bold.widthOfTextAtSize(s.val, 9), y: sy - 12, size: 9, font: bold, color: W1 });
      sy -= 28;
    }

    // Account breakdown
    const accs = [
      { name: "Solo 401k", bal: "$820,000", color: "#3b82f6" },
      { name: "SEP-IRA",   bal: "$645,000", color: "#8b5cf6" },
      { name: "Roth IRA",  bal: "$280,000", color: "#22c55e" },
      { name: "HSA",       bal: "$42,000",  color: "#10b981" },
    ];
    let acy = sy - 10;
    for (const a of accs) {
      p.drawRectangle({ x: lpX + 4, y: acy - 14, width: lpW - 8, height: 18, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
      p.drawRectangle({ x: lpX + 4, y: acy - 14, width: 3, height: 18, color: hex(a.color) });
      p.drawText(a.name, { x: lpX + 12, y: acy - 6, size: 7, font: reg, color: W6 });
      p.drawText(a.bal, { x: lpX + lpW - 10 - reg.widthOfTextAtSize(a.bal, 7), y: acy - 6, size: 7, font: bold, color: hex(a.color) });
      acy -= 22;
    }

    // Right panel: compound growth chart
    const rpX = lpX + lpW + 6;
    const rpW = lpW - 6;
    const rpH = MH - 50;
    p.drawRectangle({ x: rpX, y: MY + 8, width: rpW, height: rpH, color: MCDC, borderColor: MBRDC, borderWidth: 0.5 });
    p.drawText("Compound Growth Projection", { x: rpX + 8, y: MY + rpH - 4, size: 7, font: bold, color: W4 });

    const projData = [2745000, 3100000, 3500000, 3950000, 4350000, 4500000];
    const projBarW = (rpW - 20) / projData.length;
    const projMaxV = 4800000;
    const yrs = ["Now","Yr2","Yr4","Yr6","Yr8","Yr10"];
    for (let i = 0; i < projData.length; i++) {
      const bh = (projData[i] / projMaxV) * (rpH - 30);
      const bxp = rpX + 8 + i * projBarW;
      p.drawRectangle({ x: bxp, y: MY + 12, width: projBarW - 3, height: bh, color: hex(projData[i] >= 4500000 ? "#22c55e" : "#f59e0b") });
      p.drawText(yrs[i], { x: bxp, y: MY + 8, size: 5.5, font: reg, color: W4 });
    }
    // FIRE target line
    const fireLineY = MY + 12 + (4500000 / projMaxV) * (rpH - 30);
    p.drawRectangle({ x: rpX + 4, y: fireLineY, width: rpW - 8, height: 0.5, color: GRENC });
    p.drawText("FIRE", { x: rpX + rpW - 22, y: fireLineY + 2, size: 5, font: bold, color: GRENC });

    // Callouts
    callout(p, lpX + 4, MY + MH - 70, lpW - 8, 22, 1, bold);
    callout(p, lpX + 4, MY + MH - 115, lpW - 8, 16, 2, bold);
    callout(p, lpX + 4, MY + MH - 138, lpW - 8, 24, 3, bold);
    callout(p, lpX + 4, acy + 4, lpW - 8, sy - acy, 4, bold);

    let lly = MY + MH - 18;
    lly = annItem(p, 1, "FIRE Number", "25x annual retirement income target. Aim for $4.5M to generate $180K/yr in retirement.", lly, bold, reg);
    lly = annItem(p, 2, "Progress Bar", "Current total savings divided by FIRE number. Updates automatically as accounts sync.", lly, bold, reg);
    lly = annItem(p, 3, "Years to FIRE", "Calculated from current savings rate and expected 7% compound growth.", lly, bold, reg);
    annItem(p, 4, "Account Types", "Track Solo 401k, SEP-IRA, Roth IRA, and HSA contributions separately.", lly, bold, reg);

    slideNum(p, 19, TOTAL, bold);
  }

  // ── 20. Mileage & Tax (text) ──────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#f97316");
    slideTitle(p, "Mileage & Tax Tracking", bold);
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
    for (const item of mItems) { y = bullet(p, item, reg, y, "#f97316") - 6; }
    p.drawText("Tax Estimator", { x: 64 + half + 16, y: H - 120, size: 14, font: bold, color: W1 });
    const tItems = [
      "Reads all tax-deductible transactions automatically",
      "Adds mileage deduction from logged trips",
      "Calculates SE tax (15.3% on net income)",
      "Shows quarterly estimate (Apr/Jun/Sep/Jan)",
      "Max Solo 401k & SEP-IRA to reduce SE tax",
    ];
    y = H - 148;
    for (const item of tItems) { y = bullet(p, item, reg, y, "#f97316", 64 + half + 16) - 6; }
    p.drawRectangle({ x: 64 + half + 8, y: 80, width: 0.5, height: H - 180, color: W2 });
    slideNum(p, 20, TOTAL, bold);
  }

  // ── 21. Mileage Page (mockup) ─────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p);
    drawMockupFrame(p, "Mileage", "Mileage Tracker", bold, reg);
    mockTitle(p, "Mileage Tracker  -  IRS Deduction Logging", bold);
    annLegendHeader(p, bold);

    // Summary cards row
    const scW = (CW - 18) / 3;
    const scY = MY + MH - 85;
    const scH = 44;
    const sCards = [
      { label: "Total Miles (2026)", val: "18,420 mi", color: "#f97316" },
      { label: "IRS Rate (2026)",    val: "$0.67/mi",  color: "#3b82f6" },
      { label: "Total Deduction",    val: "$12,341",   color: "#22c55e" },
    ];
    let scx = CX + 5;
    for (const sc of sCards) {
      mockCard(p, scx, scY, scW, scH, sc.label, sc.val, "", sc.color, bold, reg);
      scx += scW + 4;
    }

    // Log trip button
    mockBtn(p, CX + CW - 80, MY + MH - 50, 72, 18, "+ Log Trip", "#f97316", bold);

    // Table
    const cols3 = [
      { label: "Date",    w: 42 },
      { label: "Entity",  w: 85 },
      { label: "Miles",   w: 38 },
      { label: "Purpose", w: 110 },
      { label: "Deduct.", w: 40 },
    ];
    const tw = CW - 10;
    mockTH(p, CX + 5, MY + MH - 96, tw, cols3, bold);
    const ws3 = cols3.map(c => c.w);
    const mrows = [
      ["Jun 28", "AB Express LLC",   "342 mi", "Houston-Dallas freight run",          "$229.14"],
      ["Jun 27", "Amazing Blue Inc", "28 mi",  "Client meeting  -  downtown Dallas",  "$18.76"],
      ["Jun 26", "AB Express LLC",   "618 mi", "Dallas-Oklahoma City load",            "$414.06"],
      ["Jun 25", "Fargo Fluids LLC", "85 mi",  "PetroChem delivery  -  Beaumont TX",  "$56.95"],
      ["Jun 24", "Anderson Leasing", "42 mi",  "Vehicle inspection  -  Arlington",    "$28.14"],
      ["Jun 23", "AB Services LLC",  "19 mi",  "Bank deposit  -  Wells Fargo",        "$12.73"],
      ["Jun 22", "Amazing Blue Inc", "56 mi",  "Accountant meeting  -  Plano",        "$37.52"],
    ];
    let ry = MY + MH - 111;
    for (const row of mrows) {
      mockTableRow(p, CX + 5, ry, tw, row, ws3, reg, false);
      ry -= 16;
    }

    // Callouts
    callout(p, CX + 5, scY, scW * 3 + 8, scH, 1, bold);
    callout(p, CX + CW - 82, MY + MH - 52, 74, 20, 2, bold);
    callout(p, CX + 5 + ws3[0] + ws3[1] + ws3[2], MY + MH - 111, tw - ws3[0] - ws3[1] - ws3[2], 16, 3, bold);
    callout(p, CX + 5 + ws3[0], MY + MH - 127, ws3[1], 16 * 3, 4, bold);

    let lly = MY + MH - 18;
    lly = annItem(p, 1, "Deduction Summary", "Total miles x IRS rate = your mileage deduction. Automatically calculated.", lly, bold, reg);
    lly = annItem(p, 2, "+ Log Trip", "Record each business drive: entity, miles, and purpose for IRS documentation.", lly, bold, reg);
    lly = annItem(p, 3, "Purpose Field", "Describe the business reason. This is your IRS documentation if audited.", lly, bold, reg);
    annItem(p, 4, "Entity Column", "Assign each trip to the correct LLC. AB Express trips are typically the largest deduction.", lly, bold, reg);

    slideNum(p, 21, TOTAL, bold);
  }

  // ── 22. Going Live Checklist ──────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    slideTitle(p, "Going Live  -  Step-by-Step Checklist", bold);
    const checks = [
      "Get Plaid API keys: dashboard.plaid.com -> Team Settings -> Keys -> copy Client ID + Secret",
      "In Replit: click the Secrets icon -> add PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV=production",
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
      p.drawEllipse({ x: 74, y: y + 4, xScale: 7, yScale: 7, borderColor: GRENC, borderWidth: 1.5 });
      p.drawText(`${i + 1}`, { x: 71, y: y - 1, size: 8, font: bold, color: GRENC });
      y = bodyText(p, checks[i], reg, y, 10.5, W6, 92) - 6;
    }
    slideNum(p, 22, TOTAL, bold);
  }

  // ── 23. Weekly Routine ────────────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    slideTitle(p, "Weekly Routine (10 Minutes)", bold);
    p.drawText("Once live, auto-tagging does 80%+ of the work. You just review.", { x: 64, y: H - 108, size: 11, font: reg, color: W4 });
    const cols3 = [
      { label: "Every Monday",  items: ["Sync all bank accounts","Review new transactions","Classify any uncategorized items","Check dashboard alerts"] },
      { label: "End of Month",  items: ["Run P&L report per entity","Update net worth balances","Review budget progress","Update savings goal amounts"] },
      { label: "Quarterly",     items: ["Review Tax Estimator","Adjust quarterly tax payment","Review retirement contributions","Update mileage deduction total"] },
    ];
    const colW = (W - 128) / 3;
    for (let i = 0; i < cols3.length; i++) {
      const cx3 = 64 + i * colW;
      p.drawRectangle({ x: cx3, y: 80, width: colW - 16, height: H - 220, color: hex("#ffffff05") });
      p.drawText(cols3[i].label, { x: cx3 + 12, y: H - 148, size: 13, font: bold, color: W1 });
      let y = H - 176;
      for (const item of cols3[i].items) {
        y = bullet(p, item, reg, y, "#22c55e", cx3 + 12) - 8;
      }
    }
    slideNum(p, 23, TOTAL, bold);
  }

  // ── 24. Go Live with Real Data ────────────────────────────────────────────
  {
    const p = doc.addPage([W, H]);
    bg(p); accentBar(p, "#22c55e");
    slideTitle(p, "Go Live with Real Data  -  Plaid Setup", bold);
    p.drawText("Four steps to connect your real bank accounts via Plaid", { x: 64, y: H - 108, size: 11, font: reg, color: W4 });
    const plaidSteps = [
      { n: "1", label: "Get your Plaid keys", detail: "dashboard.plaid.com -> Team Settings -> Keys -> copy Client ID + Secret" },
      { n: "2", label: "Add to Replit Secrets", detail: "Click the Secrets icon in left sidebar -> add PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV" },
      { n: "3", label: "Restart the API Server", detail: "Workflows panel -> restart 'API Server' so it picks up the new keys" },
      { n: "4", label: "Connect your first bank", detail: "Accounts page -> Connect Bank Account -> follow Plaid Link -> select Chase Business" },
    ];
    let y = H - 148;
    for (const s of plaidSteps) {
      p.drawEllipse({ x: 78, y: y + 6, xScale: 12, yScale: 12, color: hex("#22c55e20") });
      p.drawText(s.n, { x: 74, y: y, size: 12, font: bold, color: GRENC });
      p.drawText(s.label, { x: 100, y, size: 13, font: bold, color: W1 });
      p.drawText(s.detail, { x: 100, y: y - 16, size: 10, font: reg, color: W6 });
      y -= 58;
    }
    divider(p, y + 20);
    p.drawText("Required Environment Variables", { x: 64, y: y - 4, size: 11, font: bold, color: W4 });
    const envVars = [
      { name: "PLAID_CLIENT_ID", value: "from dashboard.plaid.com", note: "same for sandbox & production" },
      { name: "PLAID_SECRET",    value: "sandbox key first, then production key", note: "two different values" },
      { name: "PLAID_ENV",       value: "sandbox or production", note: "sandbox = fake banks for testing" },
    ];
    y -= 30;
    for (const ev of envVars) {
      p.drawRectangle({ x: 64, y: y - 4, width: 160, height: 18, color: hex("#22c55e15") });
      p.drawText(ev.name,  { x: 68,  y, size: 10, font: mono,  color: GRENC });
      p.drawText(ev.value, { x: 232, y, size: 10, font: reg,   color: W6 });
      p.drawText(ev.note,  { x: W - 220, y, size: 9, font: reg, color: W4 });
      y -= 26;
    }
    p.drawRectangle({ x: 0, y: 0, width: W, height: 2, color: GRENC });
    slideNum(p, 24, TOTAL, bold);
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
