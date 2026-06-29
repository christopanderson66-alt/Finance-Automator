import { useState, useEffect, useCallback, useRef } from "react";
import {
  ChevronLeft, ChevronRight, TrendingUp, Wallet, ArrowRightLeft,
  Zap, Target, BarChart3, LineChart, Flame, Car, Receipt, Users,
  Shield, CheckCircle2, Building2, Star, Lightbulb, AlertCircle,
  Printer, X, Maximize2, Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

// ─── Slide data ────────────────────────────────────────────────────────────

const SLIDES = [
  {
    id: 1,
    title: "FinanceTracker",
    subtitle: "Complete Setup & User Guide",
    type: "cover" as const,
    accent: "#22c55e",
    notes: "Welcome to FinanceTracker — your unified financial command center for managing 5 LLCs, personal finances, and retirement planning in one place.",
  },
  {
    id: 2,
    title: "What This App Does",
    type: "overview" as const,
    accent: "#3b82f6",
    notes: "FinanceTracker replaces spreadsheets, multiple banking apps, and disconnected tools. Everything in one dark, fast, professional dashboard.",
    items: [
      { icon: Wallet,          label: "Bank Sync",          desc: "Connect all accounts via Plaid — read-only, secure" },
      { icon: ArrowRightLeft,  label: "Classify Transactions", desc: "Tag each transaction to the right company" },
      { icon: BarChart3,       label: "P&L Reports",        desc: "Profit & Loss per entity, every month" },
      { icon: Receipt,         label: "Tax Estimator",      desc: "Track deductions, estimate quarterly payments" },
      { icon: Flame,           label: "FIRE Calculator",    desc: "Know exactly when you can retire" },
      { icon: LineChart,       label: "Net Worth",          desc: "Complete asset & liability snapshot" },
    ],
  },
  {
    id: 3,
    title: "Your 5 Companies",
    type: "entities" as const,
    accent: "#8b5cf6",
    notes: "Each transaction, report, and P&L is tracked per entity. The entity field is the most important classification you make on each transaction.",
    entities: [
      { name: "Amazing Blue Inc",           color: "#3b82f6", desc: "Main holding company — consulting" },
      { name: "Amazing Blue Services LLC",  color: "#06b6d4", desc: "Service contracts & consulting" },
      { name: "Amazing Blue Express LLC",   color: "#8b5cf6", desc: "Freight & trucking operations" },
      { name: "Anderson Leasing LLC",       color: "#f59e0b", desc: "Fleet leasing — wife can see this" },
      { name: "Fargo Fluids LLC",           color: "#10b981", desc: "Chemical supply — PetroChem, Gulf Energy" },
    ],
  },
  {
    id: 4,
    title: "Demo Login Credentials",
    type: "credentials" as const,
    accent: "#22c55e",
    notes: "These credentials are pre-loaded with 6 months of sample data across all 5 companies — 231 transactions, budgets, retirement profile, savings goals, mileage, and subscriptions.",
    credentials: [
      { role: "Admin", user: "john",  pass: "Demo1234!", note: "Full access — all 5 companies + personal finances" },
      { role: "Spouse", user: "sarah", pass: "Demo1234!", note: "Personal + Anderson Leasing only" },
    ],
  },
  {
    id: 5,
    title: "Step 1 — Connect Bank Accounts",
    type: "step" as const,
    step: 1,
    accent: "#3b82f6",
    icon: Wallet,
    notes: "Use Plaid to connect bank accounts. Your credentials never touch this app — Plaid sends them directly to your bank. We receive read-only transaction data.",
    bullets: [
      "Go to Accounts → Connect Account",
      "Search for your bank by name in Plaid's window",
      "Log in through Plaid (credentials stay with Plaid, not us)",
      "Select the accounts you want to track",
      "Click Sync to pull up to 24 months of history",
      "Repeat for each bank connection — Chase, Wells Fargo, etc.",
    ],
    callout: { type: "tip" as const, text: "Connect business accounts first, personal last — keeps business data clean from day one." },
  },
  {
    id: 6,
    title: "Step 2 — Set Up Auto-Tagging Rules",
    type: "step" as const,
    step: 2,
    accent: "#f59e0b",
    icon: Zap,
    notes: "Auto-tagging rules are the highest-leverage feature. 20-30 well-set rules will automatically classify 80%+ of all transactions — retroactively and going forward.",
    bullets: [
      "Go to Business → Auto-Tagging in the sidebar",
      "Click Add Rule → enter a merchant pattern (e.g. 'Shell Oil')",
      "Set Category, Entity, Type, Tax Deductible",
      "Save — rule applies to ALL existing and future transactions",
      "Rules use substring matching: 'Shell' matches all Shell locations",
      "Priority rule: set these up BEFORE syncing real bank data",
    ],
    callout: { type: "warning" as const, text: "Set up rules before connecting real banks — your first sync will pre-classify everything automatically." },
  },
  {
    id: 7,
    title: "Key Auto-Tagging Rules to Create",
    type: "table" as const,
    accent: "#f59e0b",
    notes: "These 12 rules alone will handle the majority of your recurring business transactions across all 5 companies.",
    tableData: [
      ["Shell Oil",         "Transportation",    "Amazing Blue Inc",     "Business", "✓"],
      ["Pilot Flying J",    "Transportation",    "AB Express LLC",       "Business", "✓"],
      ["QuickBooks Online", "Subscriptions",     "Amazing Blue Inc",     "Business", "✓"],
      ["Salesforce CRM",    "Subscriptions",     "AB Services LLC",      "Business", "✓"],
      ["McLeod Software",   "Subscriptions",     "AB Express LLC",       "Business", "✓"],
      ["Progressive Comm.", "Insurance",         "AB Express LLC",       "Business", "✓"],
      ["Univar Solutions",  "Office & Supplies", "Fargo Fluids LLC",     "Business", "✓"],
      ["Amazon Business",   "Office & Supplies", "Amazing Blue Inc",     "Business", "✓"],
      ["Comcast Business",  "Utilities",         "(all entities)",       "Business", "✓"],
      ["H-E-B",             "Food & Dining",     "Personal",             "Home",     "✗"],
      ["Chase Mortgage",    "Housing",           "Personal",             "Home",     "✗"],
      ["Direct Deposit",    "Income",            "Personal",             "Home",     "✗"],
    ],
  },
  {
    id: 8,
    title: "Step 3 — Classify Transactions",
    type: "step" as const,
    step: 3,
    accent: "#06b6d4",
    icon: ArrowRightLeft,
    notes: "After syncing and running auto-tagging rules, you'll have uncategorized transactions left. These need manual classification. The goal is zero uncategorized by end of each week.",
    bullets: [
      "Go to Transactions — use filter to show 'uncategorized' only",
      "Click any transaction to open the edit panel",
      "Set Entity: which of your 5 LLCs (or Personal/None)",
      "Set Type: Business, Home, or Uncategorized",
      "Set Category: Transportation, Office & Supplies, Income, etc.",
      "Toggle Tax Deductible: on for legitimate business deductions",
      "Add a Note: optional — good for unusual transactions",
    ],
    callout: { type: "tip" as const, text: "Negative amounts (green) = income/credits. Positive amounts = expenses. This follows standard Plaid convention." },
  },
  {
    id: 9,
    title: "Step 4 — Set Up Budgets",
    type: "step" as const,
    step: 4,
    accent: "#ec4899",
    icon: Target,
    notes: "Budgets give you real-time spending alerts. The dashboard shows progress bars that go green → amber → red as you approach limits.",
    bullets: [
      "Go to Budgets → Add Budget",
      "Choose a category and period (monthly recommended)",
      "Set Type: Business or Home to scope the budget",
      "Dashboard shows 'X% used with Y days left' velocity alerts",
      "Rollover: unspent budget carries to next month (optional)",
    ],
    callout: { type: "tip" as const, text: "Suggested starting home budgets: Food $800, Transportation $600, Healthcare $400, Entertainment $300, Utilities $500." },
  },
  {
    id: 10,
    title: "Step 5 — Run P&L Reports",
    type: "step" as const,
    step: 5,
    accent: "#22c55e",
    icon: BarChart3,
    notes: "The P&L report is the heart of the business finance tracking. It requires clean entity tagging to be accurate — which is why Step 3 matters so much.",
    bullets: [
      "Go to Reports → P&L by Entity tab",
      "See revenue, expenses, and net profit per company per month",
      "Filter by date range — compare 6-month periods",
      "Tax Summary tab shows deductible expenses by category",
      "Export to share with your accountant or bookkeeper",
    ],
    callout: { type: "info" as const, text: "Sample P&L (6-month totals): Amazing Blue Inc $606k net | AB Express $395k | AB Services $306k | Fargo Fluids $200k | Anderson Leasing $115k." },
  },
  {
    id: 11,
    title: "Retirement & FIRE Calculator",
    type: "feature" as const,
    accent: "#ef4444",
    icon: Flame,
    notes: "The FIRE calculator shows when you can retire and how much monthly income you can sustain. It reads your retirement account balances and calculates compound growth.",
    featureItems: [
      { label: "Current age & target retirement age", detail: "Demo: Age 42 → target 58 (16 years)" },
      { label: "Total current retirement savings", detail: "Solo 401k + SEP-IRA + Roth IRA + spouse 401k + HSA" },
      { label: "Monthly contributions", detail: "What you add each month across all accounts" },
      { label: "Target annual income in retirement", detail: "How much you want to spend per year" },
      { label: "Expected return % & inflation %", detail: "Default: 8% return, 3% inflation (5% real)" },
      { label: "Social Security estimate", detail: "Add your projected SS benefit to reduce FIRE number" },
    ],
  },
  {
    id: 12,
    title: "Net Worth Tracker",
    type: "feature" as const,
    accent: "#6366f1",
    icon: LineChart,
    notes: "Update your net worth monthly to track wealth-building progress. The demo includes a full June 2026 snapshot as a template.",
    featureItems: [
      { label: "Primary Residence", detail: "$485,000 — Willow Creek Dr" },
      { label: "Business Checking Accounts", detail: "$145,780 across all 5 entities" },
      { label: "Retirement Accounts", detail: "$399,000 — Solo 401k, SEP-IRA, Roth, Spouse 401k, HSA" },
      { label: "Fleet Asset Value (Anderson Leasing)", detail: "$380,000 — 12 units" },
      { label: "Chase Home Mortgage", detail: "−$312,000 remaining" },
      { label: "SBA Loan (Anderson Leasing Fleet)", detail: "−$210,000 remaining" },
    ],
  },
  {
    id: 13,
    title: "Mileage & Tax Tracking",
    type: "twocol" as const,
    accent: "#f97316",
    notes: "Mileage and tax deductions are two of the biggest savings opportunities for self-employed business owners with 5 LLCs.",
    leftTitle: "Mileage Tracker",
    leftIcon: Car,
    leftItems: [
      "Log trips per entity with start/end location",
      "2026 IRS rate: $0.67/mile auto-calculated",
      "Purpose field = your documentation",
      "AB Express: log every load for major deductions",
      "Client meetings, supply runs, bank trips all count",
    ],
    rightTitle: "Tax Estimator",
    rightIcon: Receipt,
    rightItems: [
      "Reads all tax-deductible transactions automatically",
      "Adds mileage deduction from logged trips",
      "Calculates estimated SE tax (15.3% on net income)",
      "Shows quarterly payment estimate (Apr / Jun / Sep / Jan)",
      "Max Solo 401k & SEP-IRA to reduce SE tax",
    ],
  },
  {
    id: 14,
    title: "Going Live — Step-by-Step Checklist",
    type: "checklist" as const,
    accent: "#22c55e",
    notes: "Follow this exact order. Setting up tagging rules BEFORE connecting banks means your first sync is already classified — skipping this creates hours of manual cleanup.",
    checkItems: [
      { done: false, text: "Get Plaid API keys: go to dashboard.plaid.com → Team Settings → Keys — copy Client ID + Secret" },
      { done: false, text: "In Replit: click the 🔒 Secrets icon (left sidebar) → add PLAID_CLIENT_ID, PLAID_SECRET, and PLAID_ENV=production" },
      { done: false, text: "Restart the API Server workflow (top-right of editor) to load the new secrets" },
      { done: false, text: "Change demo passwords now — Settings → Users → click 'Change Password' for john and sarah" },
      { done: false, text: "Build out Auto-Tagging rules first — Business → Auto-Tagging (26 sample rules are already loaded as a starting point)" },
      { done: false, text: "Clear sample data — Settings → Data Management → Clear Sample Data (this deletes all demo transactions)" },
      { done: false, text: "Connect first bank account — Accounts page → Connect Bank Account → select Chase Business Checking" },
      { done: false, text: "Review first sync: Transactions → filter 'Uncategorized' → classify entity + type for each" },
      { done: false, text: "Connect remaining bank accounts one at a time (WF Business, WF Personal, etc.)" },
      { done: false, text: "Update Net Worth entries with real asset values and liability balances" },
      { done: false, text: "Update Retirement profile with real account balances and actual contribution amounts" },
      { done: false, text: "Set weekly reminder: Monday morning = sync all accounts + review dashboard" },
    ],
  },
  {
    id: 15,
    title: "Weekly Routine (10 Minutes)",
    type: "routine" as const,
    accent: "#22c55e",
    notes: "Once the system is running, weekly maintenance takes about 10 minutes. The auto-tagging rules do most of the work.",
    routineItems: [
      { day: "Every Monday", emoji: "📅", items: ["Sync all bank accounts", "Review new transactions", "Classify any uncategorized items", "Check dashboard alerts"] },
      { day: "End of Each Month", emoji: "📊", items: ["Run P&L report for each entity", "Update net worth balances", "Review budget progress", "Update savings goal amounts"] },
      { day: "Quarterly", emoji: "💰", items: ["Review Tax Estimator estimates", "Adjust quarterly tax payment", "Review retirement contributions", "Update mileage deduction total"] },
    ],
  },
  {
    id: 16,
    title: "Go Live with Real Data",
    type: "golive" as const,
    accent: "#22c55e",
    notes: "Use sandbox keys first to test the Plaid connection end-to-end before switching to production keys. Sandbox has fake bank accounts you can connect with test credentials.",
    plaidSteps: [
      { step: "1", label: "Get your Plaid keys", detail: "dashboard.plaid.com → Team Settings → Keys → copy Client ID + Secret" },
      { step: "2", label: "Add to Replit Secrets", detail: "Click 🔒 Secrets icon in left sidebar → add PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ENV" },
      { step: "3", label: "Restart the API Server", detail: "Workflows panel (top-right) → restart 'API Server' so it picks up the new keys" },
      { step: "4", label: "Connect your first bank", detail: "Accounts page → Connect Bank Account → follow Plaid Link flow → select Chase Business" },
    ],
    envVars: [
      { name: "PLAID_CLIENT_ID", value: "from dashboard.plaid.com", note: "same for sandbox & production" },
      { name: "PLAID_SECRET",    value: "sandbox key first, then production key", note: "two different values" },
      { name: "PLAID_ENV",       value: '"sandbox" or "production"', note: "sandbox = fake banks for testing" },
    ],
  },
];

// ─── Slide renderers ─────────────────────────────────────────────────────────

function SlideWrapper({ children, accent = "#22c55e", number, total }: {
  children: React.ReactNode; accent?: string; number: number; total: number;
}) {
  return (
    <div className="relative w-full h-full bg-[#0a0f1e] overflow-hidden select-none">
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a0f1e] via-[#0d1428] to-[#0a0f1e]" />
      <div className="absolute top-0 right-0 w-96 h-96 rounded-full opacity-[0.06]" style={{ background: `radial-gradient(circle, ${accent}, transparent)`, transform: "translate(30%, -30%)" }} />
      <div className="absolute bottom-0 left-0 w-64 h-64 rounded-full opacity-[0.04]" style={{ background: `radial-gradient(circle, ${accent}, transparent)`, transform: "translate(-30%, 30%)" }} />
      <div className="relative z-10 h-full flex flex-col">
        {children}
      </div>
      <div className="absolute bottom-4 right-6 text-xs text-white/20 font-mono">{number} / {total}</div>
      <div className="absolute bottom-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(to right, transparent, ${accent}40, transparent)` }} />
    </div>
  );
}

function AccentBar({ color }: { color: string }) {
  return <div className="w-12 h-1 rounded-full mb-4" style={{ backgroundColor: color }} />;
}

function CoverSlide({ slide, n, total }: { slide: typeof SLIDES[0]; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col items-center justify-center px-16 text-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-8" style={{ backgroundColor: slide.accent + "20", border: `1px solid ${slide.accent}40` }}>
          <TrendingUp className="w-8 h-8" style={{ color: slide.accent }} />
        </div>
        <h1 className="text-6xl font-black text-white mb-4 tracking-tight">{slide.title}</h1>
        <p className="text-2xl text-white/50 font-light">{(slide as any).subtitle}</p>
        <div className="mt-12 flex items-center gap-3 text-white/30 text-sm">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: slide.accent }} />
          <span>Anderson Family Financial Command Center</span>
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: slide.accent }} />
          <span>2026 Setup Guide</span>
        </div>
      </div>
    </SlideWrapper>
  );
}

function OverviewSlide({ slide, n, total }: { slide: typeof SLIDES[1]; n: number; total: number }) {
  const s = slide as any;
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-12 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-4xl font-bold text-white mb-8">{slide.title}</h2>
        <div className="grid grid-cols-3 gap-4 flex-1">
          {s.items.map(({ icon: Icon, label, desc }: any) => (
            <div key={label} className="rounded-xl p-5 border border-white/5 bg-white/3 flex flex-col gap-3 hover:bg-white/5 transition-colors" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: slide.accent + "20" }}>
                <Icon className="w-5 h-5" style={{ color: slide.accent }} />
              </div>
              <div>
                <p className="text-white font-semibold text-sm mb-1">{label}</p>
                <p className="text-white/40 text-xs leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SlideWrapper>
  );
}

function EntitiesSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-12 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-4xl font-bold text-white mb-2">{slide.title}</h2>
        <p className="text-white/40 text-sm mb-8">Every transaction is tagged to one of these entities — this drives your P&L reports.</p>
        <div className="space-y-3 flex-1 flex flex-col justify-center">
          {slide.entities.map((e: any, i: number) => (
            <div key={e.name} className="flex items-center gap-4 rounded-xl px-5 py-4 border border-white/5" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="text-2xl font-black text-white/10 w-8 text-center">{i + 1}</div>
              <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: e.color }} />
              <div className="flex-1">
                <p className="text-white font-semibold text-sm">{e.name}</p>
                <p className="text-white/40 text-xs">{e.desc}</p>
              </div>
              <div className="w-3 h-3 rounded-full opacity-40" style={{ backgroundColor: e.color }} />
            </div>
          ))}
        </div>
      </div>
    </SlideWrapper>
  );
}

function CredentialsSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-12 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-4xl font-bold text-white mb-2">{slide.title}</h2>
        <p className="text-white/40 text-sm mb-8">Sample data loaded — 231 transactions, 6 months, all 5 entities. Explore freely before connecting real accounts.</p>
        <div className="grid grid-cols-2 gap-6 flex-1 items-center">
          {slide.credentials.map((c: any) => (
            <div key={c.user} className="rounded-2xl p-8 border" style={{ border: `1px solid ${slide.accent}30`, background: `${slide.accent}08` }}>
              <p className="text-sm font-medium text-white/50 mb-4 uppercase tracking-widest">{c.role}</p>
              <div className="space-y-3 mb-5">
                <div className="flex gap-3 items-center">
                  <span className="text-white/30 text-xs w-20">username</span>
                  <code className="text-white font-mono text-xl font-bold">{c.user}</code>
                </div>
                <div className="flex gap-3 items-center">
                  <span className="text-white/30 text-xs w-20">password</span>
                  <code className="font-mono text-xl font-bold" style={{ color: slide.accent }}>{c.pass}</code>
                </div>
              </div>
              <p className="text-white/40 text-xs leading-relaxed">{c.note}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-lg px-4 py-3 text-xs text-amber-400/70" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}>
          ⚠️  Change these passwords immediately when switching to real data. Go to Settings → Users.
        </div>
      </div>
    </SlideWrapper>
  );
}

function StepSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  const Icon = slide.icon;
  const calloutColors: Record<string, string> = { tip: "#8b5cf6", warning: "#f59e0b", info: "#3b82f6" };
  const calloutBg: Record<string, string> = { tip: "rgba(139,92,246,0.08)", warning: "rgba(245,158,11,0.08)", info: "rgba(59,130,246,0.08)" };
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-10 pb-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xl font-black text-white" style={{ backgroundColor: slide.accent }}>
            {slide.step}
          </div>
          <div>
            <AccentBar color={slide.accent} />
            <h2 className="text-3xl font-bold text-white">{slide.title}</h2>
          </div>
        </div>
        <div className="flex gap-8 flex-1">
          <div className="flex-1 space-y-2.5">
            {slide.bullets.map((b: string, i: number) => (
              <div key={i} className="flex items-start gap-3 rounded-lg px-4 py-2.5" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}>
                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold" style={{ backgroundColor: slide.accent + "30", color: slide.accent }}>{i + 1}</div>
                <p className="text-white/70 text-sm leading-relaxed">{b}</p>
              </div>
            ))}
          </div>
          <div className="w-64 flex flex-col gap-4">
            <div className="flex-1 rounded-xl flex items-center justify-center" style={{ background: slide.accent + "10", border: `1px solid ${slide.accent}20` }}>
              <Icon className="w-24 h-24 opacity-30" style={{ color: slide.accent }} />
            </div>
            {slide.callout && (
              <div className="rounded-lg px-4 py-3 text-xs leading-relaxed" style={{ background: calloutBg[slide.callout.type], border: `1px solid ${calloutColors[slide.callout.type]}30`, color: calloutColors[slide.callout.type] + "cc" }}>
                {slide.callout.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </SlideWrapper>
  );
}

function TableSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-10 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-3xl font-bold text-white mb-1">{slide.title}</h2>
        <p className="text-white/40 text-xs mb-5">Set these rules in Business → Auto-Tagging before connecting real banks.</p>
        <div className="flex-1 overflow-hidden rounded-xl border border-white/5" style={{ background: "rgba(255,255,255,0.01)" }}>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/5" style={{ background: slide.accent + "15" }}>
                {["Merchant Pattern","Category","Entity","Type","Tax Ded."].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-white/60 font-semibold uppercase tracking-wide text-xs">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slide.tableData.map((row: string[], i: number) => (
                <tr key={i} className="border-b border-white/3 hover:bg-white/2 transition-colors">
                  {row.map((cell, j) => (
                    <td key={j} className={cn("px-4 py-2", j === 0 ? "font-mono text-white/80" : "text-white/50", j === 4 && cell === "✓" ? "text-green-400" : "")}>
                      {j === 0 ? <code className="text-xs">{cell}</code> : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SlideWrapper>
  );
}

function FeatureSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  const Icon = slide.icon;
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-12 pb-8">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ backgroundColor: slide.accent + "20" }}>
            <Icon className="w-6 h-6" style={{ color: slide.accent }} />
          </div>
          <div>
            <AccentBar color={slide.accent} />
            <h2 className="text-3xl font-bold text-white">{slide.title}</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 flex-1 content-start">
          {slide.featureItems.map(({ label, detail }: any, i: number) => (
            <div key={i} className="rounded-xl p-4 border border-white/5" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="flex items-start gap-2 mb-1">
                <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: slide.accent }} />
                <p className="text-white text-sm font-semibold">{label}</p>
              </div>
              <p className="text-white/40 text-xs ml-3.5">{detail}</p>
            </div>
          ))}
        </div>
      </div>
    </SlideWrapper>
  );
}

function TwoColSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  const LeftIcon = slide.leftIcon;
  const RightIcon = slide.rightIcon;
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-12 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-3xl font-bold text-white mb-8">{slide.title}</h2>
        <div className="grid grid-cols-2 gap-6 flex-1">
          {[
            { title: slide.leftTitle, Icon: LeftIcon, items: slide.leftItems, color: "#f97316" },
            { title: slide.rightTitle, Icon: RightIcon, items: slide.rightItems, color: "#ec4899" },
          ].map(({ title, Icon, items, color }) => (
            <div key={title} className="rounded-2xl p-6 border border-white/5 flex flex-col" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: color + "20" }}>
                  <Icon className="w-5 h-5" style={{ color }} />
                </div>
                <h3 className="text-white font-bold text-sm">{title}</h3>
              </div>
              <div className="space-y-2.5">
                {items.map((item: string, i: number) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color }} />
                    <p className="text-white/60 text-xs leading-relaxed">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </SlideWrapper>
  );
}

function ChecklistSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-10 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-3xl font-bold text-white mb-2">{slide.title}</h2>
        <p className="text-white/40 text-xs mb-6">Follow this exact order — deviating causes extra cleanup work.</p>
        <div className="grid grid-cols-2 gap-2.5 flex-1 content-start">
          {slide.checkItems.map(({ text }: any, i: number) => (
            <div key={i} className="flex items-start gap-3 rounded-lg px-4 py-3 border border-white/5" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="w-5 h-5 rounded border flex-shrink-0 mt-0.5 flex items-center justify-center text-xs font-bold" style={{ borderColor: slide.accent + "40", backgroundColor: slide.accent + "10", color: slide.accent }}>{i + 1}</div>
              <p className="text-white/70 text-xs leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </SlideWrapper>
  );
}

function RoutineSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-16 pt-12 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-3xl font-bold text-white mb-2">{slide.title}</h2>
        <p className="text-white/40 text-sm mb-8">Once live, the system largely runs itself. Auto-tagging does 80%+ of the work.</p>
        <div className="grid grid-cols-3 gap-5 flex-1 items-center">
          {slide.routineItems.map(({ day, emoji, items }: any) => (
            <div key={day} className="rounded-2xl p-6 border border-white/5 h-full flex flex-col" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="text-3xl mb-3">{emoji}</div>
              <p className="text-sm font-bold text-white mb-4">{day}</p>
              <div className="space-y-2 flex-1">
                {items.map((item: string, i: number) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: slide.accent }} />
                    <p className="text-white/50 text-xs leading-relaxed">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </SlideWrapper>
  );
}

function ClosingSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col items-center justify-center px-16 text-center">
        <div className="w-20 h-20 rounded-full flex items-center justify-center mb-8" style={{ backgroundColor: slide.accent + "20", border: `1px solid ${slide.accent}40` }}>
          <CheckCircle2 className="w-10 h-10" style={{ color: slide.accent }} />
        </div>
        <h1 className="text-5xl font-black text-white mb-4">{slide.title}</h1>
        <p className="text-white/40 text-lg mb-10">You have everything you need to get started.</p>
        <div className="space-y-3 text-sm text-white/40 mb-12">
          <p>📖 Full User Guide available at <strong className="text-white/60">User Guide</strong> in the sidebar</p>
          <p>📧 Each feature has step-by-step instructions with tips and warnings</p>
          <p>🔄 Set up a weekly 10-minute review routine for best results</p>
        </div>
        <div className="flex items-center gap-3 text-white/20 text-xs">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: slide.accent }} />
          <span>Start with sample data → Set up rules → Clear demo → Go live</span>
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: slide.accent }} />
        </div>
      </div>
    </SlideWrapper>
  );
}

function GoLiveSlide({ slide, n, total }: { slide: any; n: number; total: number }) {
  return (
    <SlideWrapper accent={slide.accent} number={n} total={total}>
      <div className="flex-1 flex flex-col px-14 pt-10 pb-8">
        <AccentBar color={slide.accent} />
        <h2 className="text-3xl font-bold text-white mb-1">{slide.title}</h2>
        <p className="text-white/40 text-sm mb-7">Four steps to connect your real bank accounts via Plaid</p>

        <div className="grid grid-cols-2 gap-5 mb-6">
          {slide.plaidSteps.map(({ step, label, detail }: any) => (
            <div key={step} className="rounded-xl p-5 border border-white/5 flex gap-4" style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-black" style={{ backgroundColor: slide.accent + "20", color: slide.accent }}>
                {step}
              </div>
              <div>
                <p className="text-sm font-semibold text-white mb-1">{label}</p>
                <p className="text-xs text-white/45 leading-relaxed">{detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-white/5 overflow-hidden" style={{ background: "rgba(0,0,0,0.3)" }}>
          <div className="px-5 py-2.5 border-b border-white/5 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: slide.accent }} />
            <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Required Environment Variables</span>
          </div>
          <div className="divide-y divide-white/5">
            {slide.envVars.map(({ name, value, note }: any) => (
              <div key={name} className="px-5 py-3 flex items-center gap-4">
                <code className="text-xs font-mono px-2 py-1 rounded w-44 flex-shrink-0" style={{ backgroundColor: slide.accent + "15", color: slide.accent }}>{name}</code>
                <span className="text-xs text-white/50 flex-1">{value}</span>
                <span className="text-xs text-white/25 italic">{note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SlideWrapper>
  );
}

function renderSlide(slide: any, n: number, total: number) {
  switch (slide.type) {
    case "cover":       return <CoverSlide slide={slide} n={n} total={total} />;
    case "overview":    return <OverviewSlide slide={slide} n={n} total={total} />;
    case "entities":    return <EntitiesSlide slide={slide} n={n} total={total} />;
    case "credentials": return <CredentialsSlide slide={slide} n={n} total={total} />;
    case "step":        return <StepSlide slide={slide} n={n} total={total} />;
    case "table":       return <TableSlide slide={slide} n={n} total={total} />;
    case "feature":     return <FeatureSlide slide={slide} n={n} total={total} />;
    case "twocol":      return <TwoColSlide slide={slide} n={n} total={total} />;
    case "checklist":   return <ChecklistSlide slide={slide} n={n} total={total} />;
    case "routine":     return <RoutineSlide slide={slide} n={n} total={total} />;
    case "closing":     return <ClosingSlide slide={slide} n={n} total={total} />;
    case "golive":      return <GoLiveSlide slide={slide} n={n} total={total} />;
    default:            return null;
  }
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function Guide() {
  const [current, setCurrent] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [printMode, setPrintMode] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const captureRef = useRef<HTMLDivElement>(null);
  const total = SLIDES.length;
  const slide = SLIDES[current];

  const prev = useCallback(() => setCurrent(c => Math.max(0, c - 1)), []);
  const next = useCallback(() => setCurrent(c => Math.min(total - 1, c + 1)), [total]);

  const handlePrint = useCallback(() => {
    setPrintMode(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintMode(false), 800);
    }, 150);
  }, []);

  const downloadPDF = useCallback(async () => {
    setDownloading(true);
    setPrintMode(true);
    try {
      await new Promise(r => setTimeout(r, 400));
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);
      const W = 1280, H = 720;
      const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [W, H], compress: true });
      const slides = captureRef.current?.querySelectorAll<HTMLElement>(".capture-slide");
      if (!slides) return;
      for (let i = 0; i < slides.length; i++) {
        const canvas = await html2canvas(slides[i], {
          scale: 1,
          useCORS: true,
          backgroundColor: "#0a0f1e",
          width: W,
          height: H,
          logging: false,
        });
        if (i > 0) pdf.addPage([W, H], "landscape");
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H);
      }
      pdf.save("FinanceTracker-Setup-Guide.pdf");
    } finally {
      setPrintMode(false);
      setDownloading(false);
    }
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next();
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") prev();
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [prev, next]);

  if (printMode) {
    return (
      <>
        <style>{`
          @media print {
            @page { size: landscape; margin: 0; }
            body * { visibility: hidden; }
            #guide-print-root, #guide-print-root * { visibility: visible; }
            #guide-print-root { position: absolute; top: 0; left: 0; width: 100%; }
            .capture-slide { page-break-after: always; break-after: page; }
          }
        `}</style>
        {downloading && (
          <div className="fixed inset-0 z-[9999] bg-black/80 flex flex-col items-center justify-center gap-4">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <p className="text-white text-sm font-medium">Generating PDF… this takes about 20 seconds</p>
          </div>
        )}
        <div id="guide-print-root" ref={captureRef}>
          {SLIDES.map((s, i) => (
            <div key={s.id} className="capture-slide" style={{ width: 1280, height: 720, overflow: "hidden", position: "relative" }}>
              {renderSlide(s, i + 1, total)}
            </div>
          ))}
        </div>
      </>
    );
  }

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="flex-1 relative">
          {renderSlide(slide, current + 1, total)}
        </div>
        <div className="flex items-center justify-between px-6 py-3 bg-black/80 border-t border-white/5">
          <div className="flex gap-2">
            {SLIDES.map((_, i) => (
              <button key={i} onClick={() => setCurrent(i)} className={cn("w-2 h-2 rounded-full transition-all", i === current ? "bg-white scale-125" : "bg-white/20 hover:bg-white/40")} />
            ))}
          </div>
          <div className="flex items-center gap-4">
            <button onClick={prev} disabled={current === 0} className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-all">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-white/30 text-sm font-mono">{current + 1} / {total}</span>
            <button onClick={next} disabled={current === total - 1} className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-all">
              <ChevronRight className="w-5 h-5" />
            </button>
            <button onClick={() => setFullscreen(false)} className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-card/50 flex-shrink-0">
        <div className="flex items-center gap-3">
          <TrendingUp className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Setup Guide</span>
          <span className="text-xs text-muted-foreground">— {slide.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={downloadPDF} disabled={downloading} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border disabled:opacity-50 disabled:cursor-not-allowed">
            {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            {downloading ? "Generating…" : "Download PDF"}
          </button>
          <button onClick={() => setFullscreen(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border">
            <Maximize2 className="w-3.5 h-3.5" />
            Present
          </button>
          <Link href="/help">
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-border">
              Text Guide
            </button>
          </Link>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Slide thumbnail sidebar */}
        <div className="w-44 border-r border-border overflow-y-auto bg-sidebar/20 flex-shrink-0">
          <div className="p-2 space-y-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setCurrent(i)}
                className={cn(
                  "w-full text-left rounded-lg overflow-hidden border transition-all",
                  i === current ? "border-primary/60 ring-1 ring-primary/30" : "border-border hover:border-border/80"
                )}
              >
                <div className="h-20 relative" style={{ backgroundColor: "#0a0f1e" }}>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center px-2">
                      <div className="w-1 h-1 rounded-full mx-auto mb-1" style={{ backgroundColor: s.accent }} />
                      <p className="text-xs font-medium leading-tight" style={{ color: i === current ? "white" : "rgba(255,255,255,0.4)", fontSize: "9px" }}>{s.title}</p>
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(to right, transparent, ${s.accent}60, transparent)` }} />
                </div>
                <div className="px-2 py-1 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{i + 1}</span>
                  {i === current && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Main slide view */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Slide */}
          <div className="flex-1 flex items-center justify-center p-6 bg-neutral-900/50 min-h-0">
            <div className="w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl border border-white/5" style={{ aspectRatio: "16/9" }}>
              {renderSlide(slide, current + 1, total)}
            </div>
          </div>

          {/* Controls + notes */}
          <div className="border-t border-border flex-shrink-0">
            <div className="flex items-center justify-between px-6 py-3">
              <button onClick={prev} disabled={current === 0} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 transition-all border border-border">
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <div className="flex items-center gap-2">
                {SLIDES.map((_, i) => (
                  <button key={i} onClick={() => setCurrent(i)} className={cn("rounded-full transition-all", i === current ? "w-6 h-2 bg-primary" : "w-2 h-2 bg-muted hover:bg-muted-foreground")} />
                ))}
              </div>
              <button onClick={next} disabled={current === total - 1} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 transition-all border border-border">
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            {slide.notes && (
              <div className="px-6 pb-4">
                <div className="rounded-lg px-4 py-2.5 bg-muted/40 border border-border">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground/60 mr-2">📋 Notes:</span>
                    {slide.notes}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
