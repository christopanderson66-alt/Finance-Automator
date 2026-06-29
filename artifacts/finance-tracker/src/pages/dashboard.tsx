import { useState } from "react";
import { useGetDashboardSummary, useGetSpendingByCategory, useGetRecentTransactions, useGetBudgetStatus } from "@workspace/api-client-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { TrendingUp, TrendingDown, Wallet, ArrowUpDown, BarChart2, AlertTriangle } from "lucide-react";

type ViewType = "all" | "home" | "business";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function Dashboard() {
  const [view, setView] = useState<ViewType>("all");
  const month = new Date().toISOString().slice(0, 7);
  const params = { month, type: view === "all" ? undefined : view };

  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary(params);
  const { data: spending } = useGetSpendingByCategory(params);
  const { data: recent } = useGetRecentTransactions();
  const { data: budgetStatus } = useGetBudgetStatus({ month });

  const tabs: { label: string; value: ViewType }[] = [
    { label: "All", value: "all" },
    { label: "Home", value: "home" },
    { label: "Business", value: "business" },
  ];

  const overduebudgets = budgetStatus?.filter((b) => b.percentUsed >= 90) ?? [];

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

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Balance"
          value={summaryLoading ? null : formatCurrency(summary?.totalBalance ?? 0)}
          icon={<Wallet className="w-4 h-4" />}
          color="text-foreground"
        />
        <SummaryCard
          label="Monthly Income"
          value={summaryLoading ? null : formatCurrency(summary?.monthlyIncome ?? 0)}
          icon={<TrendingUp className="w-4 h-4" />}
          color="text-green-500"
        />
        <SummaryCard
          label="Monthly Expenses"
          value={summaryLoading ? null : formatCurrency(summary?.monthlyExpenses ?? 0)}
          icon={<TrendingDown className="w-4 h-4" />}
          color="text-red-400"
        />
        <SummaryCard
          label="Net Cash Flow"
          value={summaryLoading ? null : formatCurrency(summary?.netCashFlow ?? 0)}
          icon={<BarChart2 className="w-4 h-4" />}
          color={(summary?.netCashFlow ?? 0) >= 0 ? "text-green-500" : "text-red-400"}
        />
      </div>

      {/* Budget Alerts */}
      {overduebudgets.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
          <div className="text-sm">
            <span className="font-medium text-amber-500">Budget alerts:</span>{" "}
            <span className="text-muted-foreground">
              {overduebudgets.map((b) => `${b.categoryName} (${b.percentUsed}% used)`).join(", ")}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by Category */}
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4">Spending by Category</h2>
          {!spending || spending.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">No spending data for this period</div>
          ) : (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width={160} height={160}>
                <PieChart>
                  <Pie data={spending} dataKey="amount" cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={2}>
                    {spending.map((entry, i) => (
                      <Cell key={i} fill={entry.categoryColor} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatCurrency(v)} labelFormatter={() => ""} />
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
          <h2 className="text-sm font-semibold mb-4">Budget Status</h2>
          {!budgetStatus || budgetStatus.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">No budgets set. Create one in Budgets.</div>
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

      {/* Recent Transactions */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <ArrowUpDown className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Recent Transactions</h2>
        </div>
        {!recent || recent.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">No recent transactions. Connect a bank account to get started.</div>
        ) : (
          <div className="divide-y divide-border">
            {recent.map((tx) => (
              <div key={tx.id} className="flex items-center py-3 gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{tx.merchantName}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(tx.date)}{tx.accountName ? ` · ${tx.accountName}` : ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  {tx.categoryName && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hidden sm:block">
                      {tx.categoryName}
                    </span>
                  )}
                  <span className={`text-sm font-semibold tabular-nums ${tx.amount < 0 ? "text-green-500" : "text-foreground"}`}>
                    {tx.amount < 0 ? "+" : ""}
                    {formatCurrency(Math.abs(tx.amount))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, icon, color }: { label: string; value: string | null; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>
      </div>
      {value === null ? (
        <div className="h-8 w-32 bg-muted rounded animate-pulse" />
      ) : (
        <p className={`text-2xl font-bold tracking-tight ${color}`}>{value}</p>
      )}
    </div>
  );
}
