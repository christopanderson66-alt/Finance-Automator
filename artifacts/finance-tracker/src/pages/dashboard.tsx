import { useState } from "react";
import { useLink } from "wouter";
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
  ArrowUpDown, RefreshCcw, ArrowRight, Plus,
} from "lucide-react";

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

export default function Dashboard() {
  const [view, setView] = useState<ViewType>("all");
  const month = new Date().toISOString().slice(0, 7);
  const params = { month, type: view === "all" ? undefined : view };

  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary(params);
  const { data: spending } = useGetSpendingByCategory(params);
  const { data: recent } = useGetRecentTransactions();
  const { data: budgetStatus } = useGetBudgetStatus({ month });
  const { data: monthly } = useGetMonthlyReport({ months: 6, type: view === "all" ? undefined : view });
  const { data: recurring } = useGetRecurringTransactions();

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

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">{new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
        </div>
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
