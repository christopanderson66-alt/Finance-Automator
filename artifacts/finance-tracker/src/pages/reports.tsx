import { useState, useEffect } from "react";
import { useGetMonthlyReport, useGetSpendingByCategory } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ViewType = "all" | "home" | "business";
type ReportTab = "overview" | "pl";

type PLEntity = {
  entityId: number;
  entityName: string;
  months: Array<{ month: string; revenue: number; expenses: number; net: number; txCount: number }>;
};

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatMonth(m: string) {
  const [year, month] = m.split("-");
  return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

function PLReport() {
  const [plData, setPLData] = useState<PLEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState<number | "all">("all");

  useEffect(() => {
    fetch(`${BASE}/api/reports/pl?months=12`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setPLData(d.entities ?? []); setLoading(false); });
  }, []);

  const entitiesWithData = plData.filter((e) => e.months.length > 0);

  const allMonthsSet = new Set<string>();
  for (const e of entitiesWithData) {
    for (const m of e.months) allMonthsSet.add(m.month);
  }
  const allMonths = Array.from(allMonthsSet).sort();

  const displayEntity = selectedEntity === "all" ? null : plData.find((e) => e.entityId === selectedEntity);

  const chartData = (() => {
    if (displayEntity) {
      return displayEntity.months.map((m) => ({
        month: formatMonth(m.month),
        Revenue: m.revenue,
        Expenses: m.expenses,
        Net: m.net,
      }));
    }
    return allMonths.map((mo) => {
      const row: Record<string, unknown> = { month: formatMonth(mo) };
      let totalRevenue = 0, totalExpenses = 0;
      for (const e of entitiesWithData) {
        const mData = e.months.find((m) => m.month === mo);
        if (mData) {
          totalRevenue += mData.revenue;
          totalExpenses += mData.expenses;
        }
      }
      row.Revenue = totalRevenue;
      row.Expenses = totalExpenses;
      row.Net = totalRevenue - totalExpenses;
      return row;
    });
  })();

  const summaryEntities = displayEntity ? [displayEntity] : entitiesWithData;
  const totalRevenue = summaryEntities.reduce((s, e) => s + e.months.reduce((ms, m) => ms + m.revenue, 0), 0);
  const totalExpenses = summaryEntities.reduce((s, e) => s + e.months.reduce((ms, m) => ms + m.expenses, 0), 0);
  const totalNet = totalRevenue - totalExpenses;

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Loading P&L data...</div>;

  return (
    <div className="space-y-8">
      {/* Entity Selector */}
      <div className="flex items-center gap-3">
        <select
          value={selectedEntity}
          onChange={(e) => setSelectedEntity(e.target.value === "all" ? "all" : parseInt(e.target.value))}
          className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="all">All Companies (Combined)</option>
          {entitiesWithData.map((e) => <option key={e.entityId} value={e.entityId}>{e.entityName}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">Last 12 months · Transactions tagged to a company</span>
      </div>

      {entitiesWithData.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center text-muted-foreground text-sm space-y-2">
          <p className="font-medium">No business P&L data yet</p>
          <p className="text-xs">Tag transactions to a company in the Transactions page to see P&L here.</p>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">12-Month Revenue</p>
              <p className="text-2xl font-bold text-green-500 mt-2">{formatCurrency(totalRevenue)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">12-Month Expenses</p>
              <p className="text-2xl font-bold text-red-400 mt-2">{formatCurrency(totalExpenses)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Net Profit</p>
              <p className={`text-2xl font-bold mt-2 ${totalNet >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(totalNet)}</p>
            </div>
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-sm font-semibold mb-6">Monthly P&L — {displayEntity?.entityName ?? "All Companies"}</h2>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: number, name: string) => [formatCurrency(v), name]} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }} />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "16px" }} />
                  <Bar dataKey="Revenue" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="hsl(0 84% 60%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Per-entity summary table */}
          {selectedEntity === "all" && entitiesWithData.length > 0 && (
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-border">
                <h2 className="text-sm font-semibold">By Company</h2>
              </div>
              <div className="divide-y divide-border">
                {entitiesWithData.map((e) => {
                  const rev = e.months.reduce((s, m) => s + m.revenue, 0);
                  const exp = e.months.reduce((s, m) => s + m.expenses, 0);
                  const net = rev - exp;
                  return (
                    <div key={e.entityId} className="flex items-center px-5 py-3.5 gap-4">
                      <p className="flex-1 text-sm font-medium">{e.entityName}</p>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Revenue</p>
                        <p className="text-sm font-semibold text-green-500 tabular-nums">{formatCurrency(rev)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Expenses</p>
                        <p className="text-sm font-semibold text-red-400 tabular-nums">{formatCurrency(exp)}</p>
                      </div>
                      <div className="text-right min-w-[90px]">
                        <p className="text-xs text-muted-foreground">Net</p>
                        <p className={`text-sm font-bold tabular-nums ${net >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(net)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function Reports() {
  const [view, setView] = useState<ViewType>("all");
  const [reportTab, setReportTab] = useState<ReportTab>("overview");
  const month = new Date().toISOString().slice(0, 7);
  const params = { type: view === "all" ? undefined : view };

  const { data: monthly, isLoading: monthlyLoading } = useGetMonthlyReport({ months: 6, ...params });
  const { data: spending } = useGetSpendingByCategory({ month, ...params });

  const viewTabs: { label: string; value: ViewType }[] = [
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
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground text-sm mt-1">Financial overview and business P&L</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Report type tabs */}
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            <button onClick={() => setReportTab("overview")} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${reportTab === "overview" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>Overview</button>
            <button onClick={() => setReportTab("pl")} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${reportTab === "pl" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>P&L by Company</button>
          </div>
          {reportTab === "overview" && (
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              {viewTabs.map((t) => (
                <button key={t.value} onClick={() => setView(t.value)} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${view === t.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {reportTab === "pl" ? (
        <PLReport />
      ) : (
        <>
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
                  <Tooltip formatter={(v: number, name: string) => [formatCurrency(v), name]} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }} />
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
                      {spending.map((entry, i) => <Cell key={i} fill={entry.categoryColor} />)}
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
        </>
      )}
    </div>
  );
}
