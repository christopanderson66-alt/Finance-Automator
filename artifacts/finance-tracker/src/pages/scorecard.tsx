import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, CheckCircle, AlertTriangle, XCircle, DollarSign, Target, Flame, Building2, ChevronLeft, ChevronRight, BarChart2 } from "lucide-react";
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}
function fmtPct(n: number, decimals = 1) { return `${n.toFixed(decimals)}%`; }

function monthLabel(str: string) {
  const [y, m] = str.split("-");
  return new Date(parseInt(y), parseInt(m) - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}
function prevMonth(str: string) {
  const [y, m] = str.split("-");
  const d = new Date(parseInt(y), parseInt(m) - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function nextMonth(str: string) {
  const [y, m] = str.split("-");
  const d = new Date(parseInt(y), parseInt(m), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function isCurrentMonth(str: string) { return str === currentMonth(); }

type ScorecardData = {
  month: string;
  income: number;
  expenses: number;
  netCashFlow: number;
  savingsRate: number;
  priorMonthIncome: number;
  entityBreakdown: Array<{ entityId: number | null; entityName: string; entityColor: string; revenue: number; expenses: number; netProfit: number }>;
  totalBizProfit: number;
  budgetAdherence: number | null;
  onTrack: number;
  overBudget: number;
  totalBudgets: number;
  currentSavingsTotal: number;
  fireNumber: number;
  fireProgressPct: number;
  fireProgressDelta: number;
  accountCount: number;
  verdict: "on_track" | "keep_going" | "behind" | "no_data";
  verdictReason: string;
};

const VERDICT_CONFIG = {
  on_track:   { label: "On Track",   color: "text-green-400",  bg: "bg-green-500/10 border-green-500/30",  icon: CheckCircle },
  keep_going: { label: "Keep Going", color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/30", icon: AlertTriangle },
  behind:     { label: "Behind",     color: "text-red-400",    bg: "bg-red-500/10 border-red-500/30",       icon: XCircle },
  no_data:    { label: "No Data",    color: "text-muted-foreground", bg: "bg-muted/30 border-border",       icon: AlertTriangle },
};

function StatCard({ label, value, sub, icon: Icon, color = "" }: { label: string; value: string; sub?: string; icon: React.ElementType; color?: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-4 h-4 ${color || "text-muted-foreground"}`} />
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

type HistoryRow = { month: string; income: number; expenses: number; netCashFlow: number; savingsRate: number };

export default function Scorecard() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<ScorecardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"month" | "trend">("month");
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(`${BASE}/api/scorecard?month=${month}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [month]);

  useEffect(() => {
    if (view !== "trend") return;
    setHistoryLoading(true);
    fetch(`${BASE}/api/scorecard/history?months=12`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setHistory(Array.isArray(d) ? d : []); setHistoryLoading(false); });
  }, [view]);

  const verdict = data ? VERDICT_CONFIG[data.verdict] : null;
  const VerdictIcon = verdict?.icon ?? AlertTriangle;

  const avgSavingsRate = history.length
    ? history.filter((h) => h.income > 0).reduce((s, h) => s + h.savingsRate, 0) / Math.max(1, history.filter((h) => h.income > 0).length)
    : 0;

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monthly Scorecard</h1>
          <p className="text-muted-foreground text-sm mt-1">Your closed-loop monthly financial check-in</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* View toggle */}
          <div className="flex gap-1 bg-muted/30 rounded-xl p-1 border border-border">
            <button onClick={() => setView("month")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${view === "month" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>This Month</button>
            <button onClick={() => setView("trend")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${view === "trend" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}><BarChart2 className="w-3 h-3" />12-Month Trend</button>
          </div>
          {/* Month Navigator — only in month view */}
          {view === "month" && (
            <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-2">
              <button onClick={() => setMonth(prevMonth(month))} className="p-1 rounded hover:bg-muted transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium min-w-[140px] text-center">{monthLabel(month)}</span>
              <button onClick={() => setMonth(nextMonth(month))} disabled={isCurrentMonth(month)} className="p-1 rounded hover:bg-muted transition-colors disabled:opacity-30">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---- 12-Month Trend View ---- */}
      {view === "trend" && (
        <div className="space-y-6">
          {historyLoading && <div className="h-64 bg-card border border-border rounded-xl animate-pulse" />}
          {!historyLoading && history.length > 0 && (
            <>
              {/* Summary stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-card border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Monthly Income</p>
                  <p className="text-xl font-bold text-green-500 mt-1">{fmt(history.reduce((s, h) => s + h.income, 0) / history.length)}</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Monthly Expenses</p>
                  <p className="text-xl font-bold text-red-400 mt-1">{fmt(history.reduce((s, h) => s + h.expenses, 0) / history.length)}</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Savings Rate</p>
                  <p className={`text-xl font-bold mt-1 ${avgSavingsRate >= 20 ? "text-green-500" : avgSavingsRate >= 10 ? "text-yellow-400" : "text-red-400"}`}>{avgSavingsRate.toFixed(1)}%</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Saved (12 mo)</p>
                  <p className="text-xl font-bold text-indigo-400 mt-1">{fmt(history.reduce((s, h) => s + Math.max(0, h.netCashFlow), 0))}</p>
                </div>
              </div>

              {/* Income vs Expenses bars */}
              <div className="bg-card border border-border rounded-xl p-6 space-y-3">
                <p className="text-sm font-semibold">Income vs Expenses (12 months)</p>
                <ResponsiveContainer width="100%" height={220}>
                  <ComposedChart data={history} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="month" tickFormatter={(v) => { const [y, m] = v.split("-"); return new Date(parseInt(y), parseInt(m) - 1).toLocaleDateString("en-US", { month: "short" }); }} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={40} />
                    <Tooltip formatter={(v: number, n: string) => [fmt(v), n === "income" ? "Income" : n === "expenses" ? "Expenses" : "Net"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="income" name="income" fill="#22c55e" opacity={0.7} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="expenses" name="expenses" fill="#ef4444" opacity={0.7} radius={[3, 3, 0, 0]} />
                    <Line type="monotone" dataKey="netCashFlow" name="net" stroke="#818cf8" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Savings rate trend */}
              <div className="bg-card border border-border rounded-xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">Monthly Savings Rate</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-green-500 inline-block rounded" />≥ 20% (great)</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-yellow-400 inline-block rounded" />10–20%</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-red-400 inline-block rounded" />&lt; 10%</span>
                  </div>
                </div>
                <div className="space-y-2">
                  {history.map((h) => {
                    const color = h.savingsRate >= 20 ? "#22c55e" : h.savingsRate >= 10 ? "#facc15" : "#f87171";
                    const label = new Date(parseInt(h.month.split("-")[0]), parseInt(h.month.split("-")[1]) - 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
                    return (
                      <div key={h.month} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-10 flex-shrink-0 text-right">{label}</span>
                        <div className="flex-1 h-5 bg-muted/40 rounded-full overflow-hidden relative">
                          <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, h.savingsRate))}%`, backgroundColor: color }} />
                          {h.income === 0 && <span className="absolute inset-0 flex items-center pl-2 text-xs text-muted-foreground/50">No income data</span>}
                        </div>
                        <span className="text-xs font-medium w-12 flex-shrink-0" style={{ color }}>{h.savingsRate.toFixed(1)}%</span>
                        <span className="text-xs text-muted-foreground w-24 flex-shrink-0 hidden sm:block">{fmt(h.netCashFlow)} net</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {!historyLoading && history.length === 0 && (
            <div className="bg-card border border-border rounded-xl p-10 text-center space-y-2">
              <BarChart2 className="w-10 h-10 mx-auto text-muted-foreground/30" />
              <p className="font-medium">No history yet</p>
              <p className="text-sm text-muted-foreground">Connect bank accounts and sync transactions to see 12-month trends.</p>
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="space-y-4">
          <div className="h-20 bg-card border border-border rounded-xl animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1,2,3,4].map((i) => <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />)}
          </div>
        </div>
      )}

      {!loading && data && (
        <>
          {/* Verdict Banner */}
          {verdict && (
            <div className={`rounded-xl border p-5 flex items-start gap-4 ${verdict.bg}`}>
              <VerdictIcon className={`w-7 h-7 flex-shrink-0 mt-0.5 ${verdict.color}`} />
              <div className="flex-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <p className={`text-xl font-bold ${verdict.color}`}>{verdict.label}</p>
                  <span className="text-muted-foreground text-sm">for {monthLabel(month)}</span>
                </div>
                {data.verdictReason && <p className="text-sm mt-1 text-foreground/80">{data.verdictReason}</p>}
              </div>
              {data.savingsRate > 0 && (
                <div className="text-right flex-shrink-0">
                  <p className={`text-3xl font-bold tabular-nums ${verdict.color}`}>{fmtPct(data.savingsRate)}</p>
                  <p className="text-xs text-muted-foreground">savings rate</p>
                </div>
              )}
            </div>
          )}

          {/* Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Income"
              value={fmt(data.income)}
              icon={TrendingUp}
              color="text-green-500"
              sub={data.priorMonthIncome > 0 ? `${data.income >= data.priorMonthIncome ? "+" : ""}${fmt(data.income - data.priorMonthIncome)} vs prior` : undefined}
            />
            <StatCard
              label="Expenses"
              value={fmt(data.expenses)}
              icon={TrendingDown}
              color="text-red-400"
            />
            <StatCard
              label="Net Cash Flow"
              value={fmt(data.netCashFlow)}
              icon={DollarSign}
              color={data.netCashFlow >= 0 ? "text-green-500" : "text-red-400"}
              sub="saved this month"
            />
            <StatCard
              label="Budget Adherence"
              value={data.budgetAdherence !== null ? `${data.budgetAdherence}%` : "—"}
              icon={Target}
              color={
                data.budgetAdherence === null ? "" :
                data.budgetAdherence >= 80 ? "text-green-500" :
                data.budgetAdherence >= 60 ? "text-yellow-400" : "text-red-400"
              }
              sub={data.totalBudgets > 0 ? `${data.onTrack} of ${data.totalBudgets} categories on track` : "No budgets set"}
            />
          </div>

          {/* FIRE Progress */}
          {data.fireNumber > 0 && (
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400" />
                  <h2 className="text-sm font-semibold">FIRE Progress</h2>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-bold text-orange-400 tabular-nums">{fmtPct(data.fireProgressPct)}</span>
                  <span className="text-xs text-muted-foreground ml-2">of {fmt(data.fireNumber)}</span>
                </div>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-orange-400 rounded-full transition-all" style={{ width: `${Math.min(100, data.fireProgressPct)}%` }} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Portfolio Value</p>
                  <p className="font-semibold">{fmt(data.currentSavingsTotal)}</p>
                  <p className="text-xs text-muted-foreground">{data.accountCount} accounts tracked</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Still Need</p>
                  <p className="font-semibold">{fmt(Math.max(0, data.fireNumber - data.currentSavingsTotal))}</p>
                </div>
                {data.fireProgressDelta > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground">Est. Monthly Progress</p>
                    <p className="font-semibold text-orange-400">+{fmtPct(data.fireProgressDelta, 2)}</p>
                    <p className="text-xs text-muted-foreground">toward FIRE number</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {data.fireNumber === 0 && (
            <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
              <Flame className="w-8 h-8 text-orange-400/40 flex-shrink-0" />
              <div>
                <p className="font-medium text-sm">FIRE number not configured</p>
                <p className="text-xs text-muted-foreground mt-0.5">Set up your retirement profile and add account balances to see your FIRE progress here.</p>
              </div>
              <a href="/retirement" className="ml-auto flex-shrink-0 px-3 py-1.5 rounded-lg border border-border text-xs hover:bg-muted transition-colors">Set Up →</a>
            </div>
          )}

          {/* LLC / Entity Breakdown */}
          {data.entityBreakdown.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold">Business P&L — {monthLabel(month)}</h2>
                </div>
                <div className="text-right">
                  <span className={`font-bold text-lg ${data.totalBizProfit >= 0 ? "text-green-500" : "text-red-400"}`}>{fmt(data.totalBizProfit)}</span>
                  <p className="text-xs text-muted-foreground">total net profit</p>
                </div>
              </div>
              <div className="space-y-2">
                {data.entityBreakdown.map((e) => (
                  <div key={e.entityId ?? "personal"} className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: e.entityColor }} />
                    <span className="text-sm flex-1 min-w-0 truncate">{e.entityName}</span>
                    <div className="flex items-center gap-4 text-sm text-right flex-shrink-0">
                      <span className="text-muted-foreground hidden sm:block">{fmt(e.revenue)} rev</span>
                      <span className="text-muted-foreground hidden sm:block">{fmt(e.expenses)} exp</span>
                      <span className={`font-semibold w-20 ${e.netProfit >= 0 ? "text-green-500" : "text-red-400"}`}>{fmt(e.netProfit)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Budget Detail */}
          {data.totalBudgets > 0 && data.overBudget > 0 && (
            <div className={`rounded-xl border p-4 ${data.overBudget > 0 ? "border-amber-500/30 bg-amber-500/8" : "border-green-500/30 bg-green-500/8"}`}>
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <p className="text-sm font-medium text-amber-300">{data.overBudget} categor{data.overBudget === 1 ? "y" : "ies"} over budget this month</p>
              </div>
              <p className="text-xs text-muted-foreground">Review your Budgets page to see which categories need attention.</p>
              <a href="/budgets" className="mt-2 inline-block text-xs text-amber-400 hover:underline">Review budgets →</a>
            </div>
          )}

          {/* No data state */}
          {data.income === 0 && data.expenses === 0 && (
            <div className="bg-card border border-border rounded-xl p-10 text-center space-y-2">
              <p className="font-medium">No transactions found for {monthLabel(month)}</p>
              <p className="text-sm text-muted-foreground">Connect bank accounts or import transactions to see your monthly scorecard.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
