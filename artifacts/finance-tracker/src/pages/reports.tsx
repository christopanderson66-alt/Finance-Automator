import { useState } from "react";
import { useGetMonthlyReport, useGetSpendingByCategory } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";

type ViewType = "all" | "home" | "business";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatMonth(m: string) {
  const [year, month] = m.split("-");
  return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

export default function Reports() {
  const [view, setView] = useState<ViewType>("all");
  const month = new Date().toISOString().slice(0, 7);
  const params = { type: view === "all" ? undefined : view };

  const { data: monthly, isLoading: monthlyLoading } = useGetMonthlyReport({ months: 6, ...params });
  const { data: spending } = useGetSpendingByCategory({ month, ...params });

  const tabs: { label: string; value: ViewType }[] = [
    { label: "All", value: "all" },
    { label: "Home", value: "home" },
    { label: "Business", value: "business" },
  ];

  const totalIncome = monthly?.reduce((s, m) => s + m.income, 0) ?? 0;
  const totalExpenses = monthly?.reduce((s, m) => s + m.expenses, 0) ?? 0;
  const avgNet = monthly?.length ? (totalIncome - totalExpenses) / monthly.length : 0;

  const chartData = monthly?.map((m) => ({
    month: formatMonth(m.month),
    Income: m.income,
    Expenses: m.expenses,
    Net: m.net,
  }));

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground text-sm mt-1">Last 6 months financial overview</p>
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {tabs.map((t) => (
            <button key={t.value} onClick={() => setView(t.value)} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${view === t.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">6-Month Income</p>
          <p className="text-2xl font-bold text-green-500 mt-2">{formatCurrency(totalIncome)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">6-Month Expenses</p>
          <p className="text-2xl font-bold text-red-400 mt-2">{formatCurrency(totalExpenses)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Avg Monthly Net</p>
          <p className={`text-2xl font-bold mt-2 ${avgNet >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(avgNet)}</p>
        </div>
      </div>

      {/* Monthly Bar Chart */}
      <div className="bg-card border border-border rounded-xl p-6">
        <h2 className="text-sm font-semibold mb-6">Monthly Income vs. Expenses</h2>
        {monthlyLoading ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Loading...</div>
        ) : !chartData || chartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data available</div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(v: number, name: string) => [formatCurrency(v), name]}
                contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "16px" }} />
              <Bar dataKey="Income" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Expenses" fill="hsl(0 84% 60%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Spending Breakdown */}
      <div className="bg-card border border-border rounded-xl p-6">
        <h2 className="text-sm font-semibold mb-6">Spending Breakdown — {new Date().toLocaleDateString("en-US", { month: "long" })}</h2>
        {!spending || spending.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">No spending data for this month</div>
        ) : (
          <div className="flex flex-col md:flex-row gap-8 items-start">
            <ResponsiveContainer width={180} height={180}>
              <PieChart>
                <Pie data={spending} dataKey="amount" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {spending.map((entry, i) => (
                    <Cell key={i} fill={entry.categoryColor} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {spending.map((cat, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.categoryColor }} />
                  <span className="flex-1 text-sm text-muted-foreground">{cat.categoryName}</span>
                  <span className="text-sm font-medium tabular-nums">{formatCurrency(cat.amount)}</span>
                  <span className="text-xs text-muted-foreground w-10 text-right">{cat.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
