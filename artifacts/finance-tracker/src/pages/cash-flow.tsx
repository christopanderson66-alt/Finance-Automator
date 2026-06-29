import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, DollarSign, AlertTriangle, CheckCircle, Zap } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

type Forecast = {
  currentBalance: number;
  avgMonthlyIncome: number;
  avgMonthlyExpenses: number;
  avgMonthlyNet: number;
  balance90Days: number;
  willGoNegative: boolean;
  negativeDate: string | null;
  weeklyForecast: Array<{ week: string; projectedBalance: number; income: number; expenses: number }>;
  historicalMonths: number;
};

type VelocityItem = {
  budgetId: number;
  categoryName: string;
  categoryColor: string;
  budgetAmount: number;
  spent: number;
  remaining: number;
  pctUsed: number;
  projectedPct: number;
  daysLeft: number;
  dayOfMonth: number;
  daysInMonth: number;
  status: "ok" | "warning" | "over";
};

export default function CashFlow() {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [velocity, setVelocity] = useState<VelocityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${BASE}/api/budget-intelligence/forecast`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/budget-intelligence/velocity`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([f, v]) => {
      setForecast(f);
      setVelocity(Array.isArray(v) ? v : []);
      setLoading(false);
    });
  }, []);

  const warnings = velocity.filter((v) => v.status !== "ok");
  const netPositive = (forecast?.avgMonthlyNet ?? 0) >= 0;

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cash Flow & Forecast</h1>
        <p className="text-muted-foreground text-sm mt-1">90-day projection and spending velocity alerts</p>
      </div>

      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />)}
        </div>
      )}

      {!loading && forecast && (
        <>
          {/* Negative balance warning */}
          {forecast.willGoNegative && forecast.negativeDate && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-300">Cash shortfall projected</p>
                <p className="text-xs text-muted-foreground mt-0.5">At current rates, your bank balance may go negative around <strong className="text-foreground">{new Date(forecast.negativeDate).toLocaleDateString("en-US", { month: "long", day: "numeric" })}</strong>. Consider reducing expenses or moving savings.</p>
              </div>
            </div>
          )}

          {/* Key metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2"><DollarSign className="w-4 h-4 text-muted-foreground" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Current Balance</p></div>
              <p className="text-2xl font-bold">{fmt(forecast.currentBalance)}</p>
              <p className="text-xs text-muted-foreground mt-1">across all accounts</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-4 h-4 text-green-500" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Income</p></div>
              <p className="text-2xl font-bold text-green-500">{fmt(forecast.avgMonthlyIncome)}</p>
              <p className="text-xs text-muted-foreground mt-1">per month (90-day avg)</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2"><TrendingDown className="w-4 h-4 text-red-400" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Expenses</p></div>
              <p className="text-2xl font-bold text-red-400">{fmt(forecast.avgMonthlyExpenses)}</p>
              <p className="text-xs text-muted-foreground mt-1">per month (90-day avg)</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2">
                {netPositive ? <TrendingUp className="w-4 h-4 text-green-500" /> : <TrendingDown className="w-4 h-4 text-red-400" />}
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Monthly Net</p>
              </div>
              <p className={`text-2xl font-bold ${netPositive ? "text-green-500" : "text-red-400"}`}>{fmt(forecast.avgMonthlyNet)}</p>
              <p className="text-xs text-muted-foreground mt-1">projected in 90 days: {fmt(forecast.balance90Days)}</p>
            </div>
          </div>

          {/* 90-Day Forecast Chart */}
          <div className="bg-card border border-border rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold">90-Day Balance Forecast</h2>
            <p className="text-xs text-muted-foreground">Based on trailing 90-day income and expense patterns</p>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={forecast.weeklyForecast} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="balForecastGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={45} />
                <Tooltip formatter={(v: number) => [fmt(v), "Projected Balance"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="projectedBalance" stroke="#6366f1" strokeWidth={2} fill="url(#balForecastGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
            <p className="text-xs text-muted-foreground text-center">Based on {forecast.historicalMonths} months of transaction history</p>
          </div>

          {/* Spending Velocity */}
          <div className="bg-card border border-border rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-yellow-400" />
                <h2 className="text-sm font-semibold">Budget Velocity</h2>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />Over</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />Warning</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 inline-block" />On Track</span>
              </div>
            </div>

            {velocity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No monthly budgets set. Go to Budgets to create them.</p>
            ) : (
              <>
                {warnings.length > 0 && (
                  <div className="rounded-lg bg-yellow-500/8 border border-yellow-500/20 p-3 text-xs text-yellow-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    {warnings.length} categor{warnings.length === 1 ? "y" : "ies"} at risk — pace is above budget with {velocity[0]?.daysLeft ?? "?"} days left this month
                  </div>
                )}
                <div className="space-y-4">
                  {velocity.map((v) => (
                    <div key={v.budgetId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: v.categoryColor }} />
                          <span className="font-medium">{v.categoryName}</span>
                          {v.status === "over" && <span className="text-xs bg-red-500/15 text-red-400 px-1.5 py-0.5 rounded-full">Over budget</span>}
                          {v.status === "warning" && <span className="text-xs bg-yellow-500/15 text-yellow-400 px-1.5 py-0.5 rounded-full">At risk</span>}
                        </div>
                        <div className="text-right">
                          <span className="font-medium">{fmt(v.spent)}</span>
                          <span className="text-muted-foreground"> / {fmt(v.budgetAmount)}</span>
                        </div>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${v.status === "over" ? "bg-red-400" : v.status === "warning" ? "bg-yellow-400" : "bg-green-500"}`}
                          style={{ width: `${Math.min(100, v.pctUsed)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{v.pctUsed.toFixed(0)}% used ({v.dayOfMonth} of {v.daysInMonth} days)</span>
                        <span>
                          {v.projectedPct > 100
                            ? <span className="text-red-400">Projected: {fmt(v.budgetAmount * v.projectedPct / 100)} ({v.projectedPct.toFixed(0)}%)</span>
                            : <span className="text-muted-foreground">{fmt(v.remaining)} left</span>}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
