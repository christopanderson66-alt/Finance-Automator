import { useState, useEffect } from "react";
import {
  useGetDashboardSummary,
  useGetSpendingByCategory,
  useGetRecentTransactions,
  useGetBudgetStatus,
  useGetMonthlyReport,
  useGetRecurringTransactions,
} from "@workspace/api-client-react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
} from "recharts";
import {
  TrendingUp, TrendingDown, Wallet, BarChart2, AlertTriangle,
  ArrowUpDown, RefreshCcw, ArrowRight, Plus, LineChart, Flame, Target,
  CheckCircle2, Circle, X, Briefcase, Users, BookOpen, Rocket,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ViewType = "all" | "home" | "business";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatMonth(m: string) {
  const [y, mo] = m.split("-");
  return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString("en-US", { month: "short" });
}

// --- Empty state when no accounts connected ---
function EmptyDashboard() {
  return (
    <div className="flex flex-col items-center justify-center py-24 space-y-6 max-w-sm mx-auto text-center">
      <div className="w-16 h-16 rounded-2xl bg-green-500/10 flex items-center justify-center">
        <TrendingUp className="w-8 h-8 text-green-500" />
      </div>
      <div>
        <h2 className="text-xl font-semibold">Welcome to FinanceTracker</h2>
        <p className="text-muted-foreground text-sm mt-2">Connect your bank account to start tracking your finances automatically.</p>
      </div>
      <div className="space-y-3 w-full">
        <a href="/accounts" className="flex items-center justify-between w-full bg-card border border-border rounded-xl p-4 hover:border-primary/50 hover:bg-card/80 transition-all group text-left">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium">Connect Bank Account</p>
              <p className="text-xs text-muted-foreground">Sync via Plaid — read-only, secure</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </a>
        <a href="/import" className="flex items-center justify-between w-full bg-card border border-border rounded-xl p-4 hover:border-primary/50 hover:bg-card/80 transition-all group text-left">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Plus className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <p className="text-sm font-medium">Import Transactions</p>
              <p className="text-xs text-muted-foreground">Amazon CSV or scan a receipt</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-amber-500 transition-colors" />
        </a>
        <a href="/budgets" className="flex items-center justify-between w-full bg-card border border-border rounded-xl p-4 hover:border-primary/50 hover:bg-card/80 transition-all group text-left">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
              <BarChart2 className="w-4 h-4 text-green-500" />
            </div>
            <div>
              <p className="text-sm font-medium">Set Up Budgets</p>
              <p className="text-xs text-muted-foreground">Track spending by category</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-green-500 transition-colors" />
        </a>
      </div>
    </div>
  );
}

// ─── Getting Started Checklist ──────────────────────────────────────────────
type OnboardingStatus = {
  hasEntities: boolean;
  hasAccounts: boolean;
  hasSpouse: boolean;
  hasBudgets: boolean;
  hasRetirementProfile: boolean;
  isComplete: boolean;
};

const DISMISS_KEY = "ft_setup_dismissed";

function GettingStarted({ onDismiss }: { onDismiss: () => void }) {
  const [status, setStatus] = useState<OnboardingStatus | null>(null);

  useEffect(() => {
    fetch(`${BASE}/api/onboarding/status`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setStatus(d))
      .catch(() => {});
  }, []);

  const steps: Array<{
    key: keyof OnboardingStatus;
    icon: React.ReactNode;
    title: string;
    desc: string;
    href: string;
    cta: string;
  }> = [
    {
      key: "hasEntities",
      icon: <Briefcase className="w-4 h-4" />,
      title: "Add your business entities",
      desc: "Name each LLC so transactions can be tagged by company.",
      href: "/settings",
      cta: "Go to Settings →",
    },
    {
      key: "hasAccounts",
      icon: <Wallet className="w-4 h-4" />,
      title: "Connect a bank account",
      desc: "Sync via Plaid (read-only) or import a CSV to get transactions flowing.",
      href: "/accounts",
      cta: "Go to Accounts →",
    },
    {
      key: "hasSpouse",
      icon: <Users className="w-4 h-4" />,
      title: "Invite your spouse",
      desc: "Create her login so she gets the Spouse View with high-level numbers.",
      href: "/settings",
      cta: "Go to Settings →",
    },
    {
      key: "hasBudgets",
      icon: <BarChart2 className="w-4 h-4" />,
      title: "Set up budgets",
      desc: "Monthly budgets per category so the dashboard can show you over/under.",
      href: "/budgets",
      cta: "Go to Budgets →",
    },
    {
      key: "hasRetirementProfile",
      icon: <Flame className="w-4 h-4" />,
      title: "Configure your FIRE target",
      desc: "Enter age, current savings, and monthly contributions to see your retirement projection.",
      href: "/retirement",
      cta: "Go to Retirement →",
    },
  ];

  const completedCount = status
    ? steps.filter((s) => status[s.key]).length
    : 0;
  const totalSteps = steps.length;

  if (status?.isComplete) {
    return (
      <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-green-500">Setup complete!</p>
            <p className="text-xs text-muted-foreground">All {totalSteps} setup steps are done. You're fully configured.</p>
          </div>
        </div>
        <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground p-1 rounded transition-colors" title="Dismiss">
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Rocket className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold">Getting Started</p>
            <p className="text-xs text-muted-foreground">
              {status
                ? `${completedCount} of ${totalSteps} steps complete`
                : "Complete these steps to get the most out of FinanceTracker"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {status && (
            <div className="hidden sm:flex items-center gap-2">
              <div className="h-1.5 w-32 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${(completedCount / totalSteps) * 100}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">{Math.round((completedCount / totalSteps) * 100)}%</span>
            </div>
          )}
          <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground p-1 rounded transition-colors" title="Dismiss checklist">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Steps */}
      <div className="divide-y divide-border">
        {steps.map((step, i) => {
          const done = status ? !!status[step.key] : false;
          return (
            <div key={step.key} className={`flex items-start gap-4 px-5 py-4 transition-colors ${done ? "opacity-50" : "hover:bg-muted/30"}`}>
              {/* Step number / check */}
              <div className={`mt-0.5 flex-shrink-0 ${done ? "text-green-500" : "text-muted-foreground"}`}>
                {done
                  ? <CheckCircle2 className="w-5 h-5" />
                  : (
                    <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/40 flex items-center justify-center">
                      <span className="text-[10px] font-bold text-muted-foreground">{i + 1}</span>
                    </div>
                  )}
              </div>

              {/* Icon */}
              <div className={`mt-0.5 flex-shrink-0 ${done ? "text-green-500/50" : "text-muted-foreground"}`}>
                {step.icon}
              </div>

              {/* Text */}
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${done ? "line-through text-muted-foreground" : ""}`}>{step.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{step.desc}</p>
              </div>

              {/* CTA */}
              {!done && (
                <a
                  href={step.href}
                  className="flex-shrink-0 text-xs font-medium text-primary hover:underline whitespace-nowrap mt-0.5"
                >
                  {step.cta}
                </a>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer tip */}
      <div className="px-5 py-3 border-t border-border bg-muted/20">
        <p className="text-[11px] text-muted-foreground">
          <BookOpen className="w-3 h-3 inline mr-1 -mt-0.5" />
          Tip: Once bank accounts are connected, use <strong>Auto-Tagging</strong> in the sidebar to automatically classify your recurring merchants.
        </p>
      </div>
    </div>
  );
}

type NetWorthSummary = { totalAssets: number; totalLiabilities: number; netWorth: number };
type RetirementProjection = { fireNumber: number; progressPct: number; fireAge: number | null; yearsToFire: number | null; balanceAtTarget: number };
type VelocityItem = {
  categoryId: number;
  categoryName: string;
  categoryColor: string;
  budgetAmount: number;
  spent: number;
  remaining: number;
  pctUsed: number;
  projectedPct: number;
  daysLeft: number;
  status: "ok" | "warning" | "over";
};

type DashSummary = { monthlyIncome: number; monthlyExpenses: number; netCashFlow: number; totalBalance: number; accountCount: number; transactionCount: number };
function SpouseQuickView({ summary, netWorth, retirement }: { summary: DashSummary | undefined; netWorth: NetWorthSummary | null; retirement: RetirementProjection | null }) {
  const month = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Overview</h1>
          <p className="text-muted-foreground text-sm mt-1">{month}</p>
        </div>
        <span className="text-xs bg-indigo-500/15 text-indigo-400 px-2.5 py-1 rounded-full">Spouse View</span>
      </div>

      {/* Big 3 numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {netWorth && (
          <div className="bg-card border border-border rounded-2xl p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Net Worth</p>
            <p className={`text-3xl font-bold tabular-nums ${netWorth.netWorth >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(netWorth.netWorth)}</p>
            <p className="text-xs text-muted-foreground mt-1">{formatCurrency(netWorth.totalAssets)} assets · {formatCurrency(netWorth.totalLiabilities)} debts</p>
          </div>
        )}
        <div className="bg-card border border-border rounded-2xl p-6">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">This Month's Income</p>
          <p className="text-3xl font-bold tabular-nums text-green-500">{formatCurrency(summary?.monthlyIncome ?? 0)}</p>
          <p className="text-xs text-muted-foreground mt-1">vs {formatCurrency(summary?.monthlyExpenses ?? 0)} expenses</p>
        </div>
        <div className={`bg-card border rounded-2xl p-6 ${(summary?.netCashFlow ?? 0) >= 0 ? "border-green-500/20 bg-green-500/5" : "border-red-500/20 bg-red-500/5"}`}>
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Net This Month</p>
          <p className={`text-3xl font-bold tabular-nums ${(summary?.netCashFlow ?? 0) >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(summary?.netCashFlow ?? 0)}</p>
          <p className="text-xs text-muted-foreground mt-1">{(summary?.netCashFlow ?? 0) >= 0 ? "On track" : "Over spending"}</p>
        </div>
      </div>

      {/* Retirement progress */}
      {retirement && (
        <div className="bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold">Retirement Progress</p>
            <p className="text-sm font-bold text-orange-400">{retirement.progressPct.toFixed(1)}%</p>
          </div>
          <div className="h-3 bg-muted rounded-full overflow-hidden mb-3">
            <div className="h-full bg-orange-400 rounded-full transition-all" style={{ width: `${Math.min(100, retirement.progressPct)}%` }} />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>FIRE number: {formatCurrency(retirement.fireNumber)}</span>
            {retirement.fireAge != null && <span>On track to retire at age {retirement.fireAge} ({retirement.yearsToFire}y away)</span>}
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground text-center">Switch to admin view for detailed transactions, budgets, and settings.</p>
    </div>
  );
}

export default function Dashboard() {
  const [view, setView] = useState<ViewType>("all");
  const [showSetup, setShowSetup] = useState(() => localStorage.getItem(DISMISS_KEY) !== "1");

  function dismissSetup() {
    localStorage.setItem(DISMISS_KEY, "1");
    setShowSetup(false);
  }
  const month = new Date().toISOString().slice(0, 7);
  const params = { month, type: view === "all" ? undefined : view };

  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary(params);
  const { data: spending } = useGetSpendingByCategory(params);
  const { data: recent } = useGetRecentTransactions();
  const { data: budgetStatus } = useGetBudgetStatus({ month });
  const { data: monthly } = useGetMonthlyReport({ months: 6, type: view === "all" ? undefined : view });
  const { data: recurring } = useGetRecurringTransactions();

  const [netWorth, setNetWorth] = useState<NetWorthSummary | null>(null);
  const [retirement, setRetirement] = useState<RetirementProjection | null>(null);
  const [velocity, setVelocity] = useState<VelocityItem[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${BASE}/api/net-worth/summary`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setNetWorth(d))
      .catch(() => {});
    fetch(`${BASE}/api/retirement/projection`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setRetirement(d))
      .catch(() => {});
    fetch(`${BASE}/api/budget-intelligence/velocity`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : [])
      .then((d) => setVelocity(d))
      .catch(() => {});
    fetch(`${BASE}/api/users/me`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d?.role && setUserRole(d.role))
      .catch(() => {});
  }, []);

  const tabs: { label: string; value: ViewType }[] = [
    { label: "All", value: "all" },
    { label: "Home", value: "home" },
    { label: "Business", value: "business" },
  ];

  const overBudgets = budgetStatus?.filter((b) => b.percentUsed >= 90) ?? [];
  const hasData = (summary?.accountCount ?? 0) > 0 || (summary?.transactionCount ?? 0) > 0;
  const isFirstLoad = summaryLoading;

  // Trend data — net cash flow over 6 months
  const trendData = monthly?.map((m) => ({
    month: formatMonth(m.month),
    income: m.income,
    expenses: m.expenses,
    net: m.net,
  })) ?? [];

  const netPositive = (summary?.netCashFlow ?? 0) >= 0;

  if (userRole === "spouse") {
    return (
      <div className="p-8">
        <SpouseQuickView summary={summary as DashSummary | undefined} netWorth={netWorth} retirement={retirement} />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">{new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {!showSetup && (
            <button
              onClick={() => { localStorage.removeItem(DISMISS_KEY); setShowSetup(true); }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border rounded-lg px-2.5 py-1.5 transition-colors"
            >
              <Rocket className="w-3 h-3" />
              Setup guide
            </button>
          )}
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {tabs.map((t) => (
              <button
                key={t.value}
                onClick={() => setView(t.value)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${view === t.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Getting Started checklist */}
      {showSetup && <GettingStarted onDismiss={dismissSetup} />}

      {/* Empty state */}
      {!isFirstLoad && !hasData && <EmptyDashboard />}

      {(isFirstLoad || hasData) && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard label="Total Balance" value={summaryLoading ? null : formatCurrency(summary?.totalBalance ?? 0)} icon={<Wallet className="w-4 h-4" />} color="text-foreground" />
            <SummaryCard label="Monthly Income" value={summaryLoading ? null : formatCurrency(summary?.monthlyIncome ?? 0)} icon={<TrendingUp className="w-4 h-4" />} color="text-green-500" />
            <SummaryCard label="Monthly Expenses" value={summaryLoading ? null : formatCurrency(summary?.monthlyExpenses ?? 0)} icon={<TrendingDown className="w-4 h-4" />} color="text-red-400" />
            <SummaryCard
              label="Net Cash Flow"
              value={summaryLoading ? null : formatCurrency(summary?.netCashFlow ?? 0)}
              icon={<BarChart2 className="w-4 h-4" />}
              color={netPositive ? "text-green-500" : "text-red-400"}
              trend={trendData.length >= 2 ? trendData : undefined}
            />
          </div>

          {/* Net Worth + Retirement row */}
          {(netWorth || retirement) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {netWorth && (
                <a href="/net-worth" className="bg-card border border-border rounded-xl p-5 hover:border-primary/40 transition-colors group">
                  <div className="flex items-center gap-2 mb-3">
                    <LineChart className="w-4 h-4 text-muted-foreground" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Net Worth</p>
                    <ArrowRight className="w-3 h-3 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <p className={`text-2xl font-bold ${netWorth.netWorth >= 0 ? "text-green-500" : "text-red-400"}`}>
                    {formatCurrency(netWorth.netWorth)}
                  </p>
                  <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                    <span className="text-green-500">↑ {formatCurrency(netWorth.totalAssets)} assets</span>
                    <span className="text-red-400">↓ {formatCurrency(netWorth.totalLiabilities)} liabilities</span>
                  </div>
                </a>
              )}
              {retirement && (
                <a href="/retirement" className="bg-card border border-border rounded-xl p-5 hover:border-primary/40 transition-colors group">
                  <div className="flex items-center gap-2 mb-3">
                    <Flame className="w-4 h-4 text-orange-400" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Retirement / FIRE</p>
                    <ArrowRight className="w-3 h-3 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="flex items-end gap-3">
                    <p className="text-2xl font-bold">{retirement.progressPct.toFixed(1)}%</p>
                    <p className="text-sm text-muted-foreground mb-0.5">toward FIRE number</p>
                  </div>
                  <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-orange-400 rounded-full transition-all" style={{ width: `${Math.min(100, retirement.progressPct)}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    {retirement.fireAge != null ? `FIRE at age ${retirement.fireAge} (${retirement.yearsToFire}y away)` : `Target: ${formatCurrency(retirement.fireNumber)}`}
                  </p>
                </a>
              )}
            </div>
          )}

          {/* Budget Alerts */}
          {overBudgets.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <span className="font-medium text-amber-500">Budget alerts: </span>
                <span className="text-muted-foreground">
                  {overBudgets.map((b) => `${b.categoryName} (${b.percentUsed}% used)`).join(", ")}
                </span>
              </div>
            </div>
          )}

          {/* Spending Velocity Intelligence */}
          {velocity.filter((v) => v.status !== "ok").length > 0 && (
            <div className="bg-card border border-border rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Spending Velocity</h2>
                <span className="text-xs text-muted-foreground ml-1">— at current pace, projected month-end</span>
              </div>
              <div className="space-y-2.5">
                {velocity.filter((v) => v.status !== "ok").map((item) => (
                  <div key={item.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: item.categoryColor }} />
                        <span className="font-medium">{item.categoryName}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{formatCurrency(item.spent)} of {formatCurrency(item.budgetAmount)}</span>
                        <span className={`font-semibold tabular-nums ${item.status === "over" ? "text-red-400" : "text-amber-400"}`}>
                          {item.pctUsed}% used
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden relative">
                      <div
                        className={`h-full rounded-full transition-all ${item.status === "over" ? "bg-red-500" : "bg-amber-400"}`}
                        style={{ width: `${Math.min(100, item.pctUsed)}%` }}
                      />
                      {/* Projected end marker */}
                      {item.projectedPct > item.pctUsed && item.projectedPct < 150 && (
                        <div
                          className="absolute top-0 h-full w-0.5 bg-amber-300/60"
                          style={{ left: `${Math.min(100, item.projectedPct)}%` }}
                          title={`Projected: ${item.projectedPct}% by end of month`}
                        />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.status === "over"
                        ? `Over budget by ${formatCurrency(item.spent - item.budgetAmount)} — ${item.daysLeft} days left this month`
                        : `On track to reach ${item.projectedPct}% by month-end — ${item.daysLeft} days left, ${formatCurrency(item.remaining)} remaining`
                      }
                    </p>
                  </div>
                ))}
              </div>
              <a href="/budgets" className="text-xs text-primary hover:underline flex items-center gap-1">
                Manage budgets <ArrowRight className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* 6-Month Trend */}
          {trendData.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-sm font-semibold mb-4">6-Month Trend</h2>
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={trendData} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f87171" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f87171" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.abs(v / 1000).toFixed(0)}k`} width={36} />
                  <Tooltip
                    formatter={(v: number, name: string) => [formatCurrency(v), name === "income" ? "Income" : name === "expenses" ? "Expenses" : "Net"]}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Area type="monotone" dataKey="income" stroke="#22c55e" strokeWidth={2} fill="url(#incomeGrad)" dot={false} />
                  <Area type="monotone" dataKey="expenses" stroke="#f87171" strokeWidth={2} fill="url(#expGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex gap-4 mt-3 justify-end">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-green-500 rounded" />Income</div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-red-400 rounded" />Expenses</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Spending by Category */}
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-sm font-semibold mb-4">Spending by Category</h2>
              {!spending || spending.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 gap-3 text-center">
                  <p className="text-sm text-muted-foreground">No spending data for this period</p>
                  <a href="/transactions" className="text-xs text-primary hover:underline">View transactions →</a>
                </div>
              ) : (
                <div className="flex items-center gap-6">
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie data={spending} dataKey="amount" cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={2}>
                        {spending.map((entry, i) => <Cell key={i} fill={entry.categoryColor} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatCurrency(v)} labelFormatter={() => ""} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2 min-w-0">
                    {spending.slice(0, 6).map((cat, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.categoryColor }} />
                        <span className="flex-1 truncate text-muted-foreground">{cat.categoryName}</span>
                        <span className="font-medium tabular-nums">{cat.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Budget Status */}
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold">Budget Status</h2>
                {budgetStatus && budgetStatus.length > 0 && (
                  <a href="/budgets" className="text-xs text-primary hover:underline">See all →</a>
                )}
              </div>
              {!budgetStatus || budgetStatus.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 gap-3 text-center">
                  <p className="text-sm text-muted-foreground">No budgets set up yet</p>
                  <a href="/budgets" className="text-xs text-primary hover:underline">Create your first budget →</a>
                </div>
              ) : (
                <div className="space-y-3">
                  {budgetStatus.slice(0, 5).map((b) => (
                    <div key={b.id} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{b.categoryName}</span>
                        <span className={`font-medium tabular-nums ${b.percentUsed >= 100 ? "text-red-400" : b.percentUsed >= 75 ? "text-amber-500" : "text-green-500"}`}>
                          {formatCurrency(b.spent)} / {formatCurrency(b.amount)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${b.percentUsed >= 100 ? "bg-red-400" : b.percentUsed >= 75 ? "bg-amber-500" : "bg-green-500"}`}
                          style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recurring Subscriptions */}
          {recurring && recurring.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <RefreshCcw className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Recurring & Subscriptions</h2>
                <span className="text-xs text-muted-foreground ml-auto">Detected automatically</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recurring.slice(0, 6).map((r, i) => {
                  const monthlyEst = r.amount * ({ weekly: 4.33, biweekly: 2.17, monthly: 1, quarterly: 0.33, yearly: 0.083 }[r.frequency] ?? 1);
                  return (
                    <div key={i} className="flex items-center gap-3 bg-muted/30 rounded-lg px-3 py-2.5">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: r.categoryColor ?? "#64748b" }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{r.merchantName}</p>
                        <p className="text-xs text-muted-foreground capitalize">{r.frequency} · last {formatDate(r.lastDate)}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-semibold tabular-nums">{formatCurrency(r.amount)}</p>
                        {r.frequency !== "monthly" && <p className="text-xs text-muted-foreground">~{formatCurrency(monthlyEst)}/mo</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Transactions */}
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ArrowUpDown className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Recent Transactions</h2>
              </div>
              {recent && recent.length > 0 && (
                <a href="/transactions" className="text-xs text-primary hover:underline">See all →</a>
              )}
            </div>
            {!recent || recent.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-sm text-muted-foreground">No recent transactions</p>
                <div className="flex gap-3 justify-center text-xs">
                  <a href="/accounts" className="text-primary hover:underline">Connect a bank →</a>
                  <span className="text-muted-foreground">or</span>
                  <a href="/import" className="text-primary hover:underline">Import transactions →</a>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {recent.map((tx) => (
                  <div key={tx.id} className="flex items-center py-3 gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{tx.merchantName}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(tx.date)}{tx.accountName ? ` · ${tx.accountName}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {tx.categoryName && <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hidden sm:block">{tx.categoryName}</span>}
                      <span className={`text-sm font-semibold tabular-nums ${tx.amount < 0 ? "text-green-500" : "text-foreground"}`}>
                        {tx.amount < 0 ? "+" : ""}{formatCurrency(Math.abs(tx.amount))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCard({
  label, value, icon, color, trend,
}: {
  label: string;
  value: string | null;
  icon: React.ReactNode;
  color: string;
  trend?: Array<{ net: number }>;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-5 relative overflow-hidden">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
      </div>
      {value === null ? (
        <div className="h-8 w-32 bg-muted rounded animate-pulse" />
      ) : (
        <p className={`text-2xl font-bold tracking-tight ${color}`}>{value}</p>
      )}
      {trend && trend.length >= 2 && (
        <div className="absolute bottom-0 right-0 w-20 h-10 opacity-30">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend}>
              <Area type="monotone" dataKey="net" stroke="#22c55e" strokeWidth={1.5} fill="none" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
