import { useState, useEffect } from "react";
import { Target, TrendingDown, DollarSign, ChevronUp, ChevronDown, Flame } from "lucide-react";
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}
function fmtPrecise(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

type Loan = {
  id: number;
  loanName: string;
  lenderName: string | null;
  loanType: string;
  originalBalance: string;
  currentBalance: string;
  interestRatePct: string;
  monthlyPayment: string;
  entityId: number | null;
};

type DebtItem = {
  id: string;
  name: string;
  balance: number;
  interestRate: number;
  minPayment: number;
  isCC: boolean;
};

type PayoffMonth = { month: number; label: string; balances: Record<string, number>; totalBalance: number };

function computePayoff(debts: DebtItem[], extra: number, method: "avalanche" | "snowball"): { schedule: PayoffMonth[]; totalInterest: number; totalMonths: number } {
  if (!debts.length) return { schedule: [], totalInterest: 0, totalMonths: 0 };

  const state = debts.map((d) => ({ ...d, remaining: d.balance }));
  const schedule: PayoffMonth[] = [];
  let totalInterest = 0;
  let month = 0;

  while (state.some((d) => d.remaining > 0.01) && month < 600) {
    month++;
    const now = new Date();
    now.setMonth(now.getMonth() + month - 1);
    const label = now.toLocaleDateString("en-US", { month: "short", year: "2-digit" });

    // Apply interest
    let interestThisMonth = 0;
    for (const d of state) {
      if (d.remaining <= 0) continue;
      const monthly = (d.interestRate / 100) / 12;
      const interest = d.remaining * monthly;
      d.remaining += interest;
      interestThisMonth += interest;
    }
    totalInterest += interestThisMonth;

    // Min payments on all
    let payments = debts.reduce((s, d) => s + d.minPayment, 0);
    for (const d of state) {
      if (d.remaining <= 0) continue;
      const pay = Math.min(d.remaining, d.minPayment);
      d.remaining = Math.max(0, d.remaining - pay);
    }

    // Extra payment to highest priority
    let extraRemaining = extra;
    const sorted = [...state].filter((d) => d.remaining > 0.01).sort((a, b) => {
      if (method === "avalanche") return b.interestRate - a.interestRate;
      return a.remaining - b.remaining;
    });
    for (const d of sorted) {
      if (extraRemaining <= 0) break;
      const pay = Math.min(d.remaining, extraRemaining);
      d.remaining = Math.max(0, d.remaining - pay);
      extraRemaining -= pay;
    }
    // Freed min payments go to next target too (snowball/avalanche effect)

    const snap: Record<string, number> = {};
    for (const d of state) snap[d.id] = Math.max(0, d.remaining);
    schedule.push({ month, label, balances: snap, totalBalance: state.reduce((s, d) => s + Math.max(0, d.remaining), 0) });
  }

  return { schedule, totalInterest, totalMonths: month };
}

function monthsToLabel(m: number): string {
  const y = Math.floor(m / 12);
  const mo = m % 12;
  const parts = [];
  if (y) parts.push(`${y} yr${y > 1 ? "s" : ""}`);
  if (mo) parts.push(`${mo} mo`);
  return parts.join(" ") || "< 1 mo";
}

export default function DebtFreedom() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [extra, setExtra] = useState(500);
  const [method, setMethod] = useState<"avalanche" | "snowball">("avalanche");
  const [manualDebts, setManualDebts] = useState<DebtItem[]>([]);

  useEffect(() => {
    fetch(`${BASE}/api/loans`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        setLoans(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const loanDebts: DebtItem[] = loans.map((l) => ({
    id: `loan-${l.id}`,
    name: l.loanName || l.lenderName || "Loan",
    balance: parseFloat(l.currentBalance ?? l.originalBalance ?? "0"),
    interestRate: parseFloat(l.interestRatePct ?? "0"),
    minPayment: parseFloat(l.monthlyPayment ?? "0"),
    isCC: l.loanType === "credit_card",
  }));

  const allDebts = [...loanDebts, ...manualDebts].filter((d) => d.balance > 0 && d.minPayment > 0);
  const { schedule, totalInterest, totalMonths } = computePayoff(allDebts, extra, method);
  const { schedule: scheduleNo, totalInterest: interestNo, totalMonths: monthsNo } = computePayoff(allDebts, 0, method);

  const totalDebt = allDebts.reduce((s, d) => s + d.balance, 0);
  const interestSaved = Math.max(0, interestNo - totalInterest);
  const monthsSaved = Math.max(0, monthsNo - totalMonths);

  // Chart: show total balance over time (monthly, sampled every 3 months for readability)
  const chartData = schedule
    .filter((_, i) => i % 3 === 0 || i === schedule.length - 1)
    .map((s) => ({ label: s.label, balance: Math.round(s.totalBalance) }));

  const addManualDebt = () => {
    setManualDebts((prev) => [...prev, {
      id: `manual-${Date.now()}`,
      name: "Credit Card",
      balance: 5000,
      interestRate: 20,
      minPayment: 150,
      isCC: true,
    }]);
  };

  const updateManual = (id: string, field: keyof DebtItem, val: string | number) => {
    setManualDebts((prev) => prev.map((d) => d.id === id ? { ...d, [field]: field === "name" ? val : parseFloat(String(val)) || 0 } : d));
  };

  const removeManual = (id: string) => setManualDebts((prev) => prev.filter((d) => d.id !== id));

  const sorted = [...allDebts].sort((a, b) => method === "avalanche" ? b.interestRate - a.interestRate : a.balance - b.balance);

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Debt Freedom Planner</h1>
        <p className="text-muted-foreground text-sm mt-1">Avalanche (highest rate first) or snowball (lowest balance first) payoff calculator</p>
      </div>

      {loading && <div className="h-24 bg-card border border-border rounded-xl animate-pulse" />}

      {!loading && (
        <>
          {/* Controls */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold">Payoff Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Extra monthly payment beyond minimums</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                  <input type="number" value={extra} onChange={(e) => setExtra(parseFloat(e.target.value) || 0)} step={100} min={0}
                    className="w-full bg-background border border-border rounded-lg pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Payoff strategy</label>
                <div className="flex gap-2">
                  {(["avalanche", "snowball"] as const).map((m) => (
                    <button key={m} onClick={() => setMethod(m)}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${method === m ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
                      {m === "avalanche" ? "Avalanche" : "Snowball"}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">{method === "avalanche" ? "Saves the most interest — attack highest rate first" : "Best motivation — knock out smallest balance first"}</p>
              </div>
            </div>
          </div>

          {/* Summary */}
          {allDebts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><TrendingDown className="w-4 h-4 text-red-400" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Total Debt</p></div>
                  <p className="text-2xl font-bold text-red-400">{fmt(totalDebt)}</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><Target className="w-4 h-4 text-green-500" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Debt-Free In</p></div>
                  <p className="text-2xl font-bold text-green-500">{monthsToLabel(totalMonths)}</p>
                  {monthsSaved > 0 && <p className="text-xs text-green-500/70 mt-1">{monthsToLabel(monthsSaved)} faster than no extra</p>}
                </div>
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><DollarSign className="w-4 h-4 text-orange-400" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Total Interest</p></div>
                  <p className="text-2xl font-bold text-orange-400">{fmt(totalInterest)}</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><Flame className="w-4 h-4 text-yellow-400" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Interest Saved</p></div>
                  <p className="text-2xl font-bold text-yellow-400">{fmt(interestSaved)}</p>
                  <p className="text-xs text-muted-foreground mt-1">vs minimum payments only</p>
                </div>
              </div>

              {/* Payoff order */}
              <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">{method === "avalanche" ? "Avalanche" : "Snowball"} Order</h2>
                  <span className="text-xs text-muted-foreground">{extra > 0 ? `+${fmt(extra)}/mo extra` : "Minimums only"}</span>
                </div>
                <div className="space-y-3">
                  {sorted.map((d, i) => {
                    const lastEntry = schedule.findIndex((s) => (s.balances[d.id] ?? 0) < 1);
                    const monthsToPayoff = lastEntry >= 0 ? lastEntry + 1 : totalMonths;
                    return (
                      <div key={d.id} className="flex items-center gap-4">
                        <div className="w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-bold flex-shrink-0">{i + 1}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium truncate">{d.name}</span>
                            <div className="flex items-center gap-3 text-xs text-right flex-shrink-0">
                              <span className="text-muted-foreground">{d.interestRate}% APR</span>
                              <span className="font-medium">{fmt(d.balance)}</span>
                              <span className="text-green-500">→ {monthsToLabel(monthsToPayoff)}</span>
                            </div>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: "100%" }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Balance paydown chart */}
              {chartData.length > 1 && (
                <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                  <h2 className="text-sm font-semibold">Balance Over Time</h2>
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} width={40} />
                      <Tooltip formatter={(v: number) => [fmt(v), "Remaining debt"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                      <Area type="monotone" dataKey="balance" stroke="#ef4444" strokeWidth={2} fill="url(#debtGrad)" dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          ) : (
            <div className="bg-card border border-border rounded-xl p-10 text-center space-y-2">
              <Target className="w-10 h-10 mx-auto text-muted-foreground/30" />
              <p className="font-medium">No debts found</p>
              <p className="text-sm text-muted-foreground">Add loans in the Loans page, or add credit cards below to plan your payoff.</p>
            </div>
          )}

          {/* Manual CC entry */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Add Credit Cards / Other Debts</h2>
              <button onClick={addManualDebt} className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90">+ Add Debt</button>
            </div>
            {manualDebts.length === 0 && <p className="text-xs text-muted-foreground">Add credit cards or other debts not tracked in Loans to include them in the payoff plan.</p>}
            {manualDebts.map((d) => (
              <div key={d.id} className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                <div className="space-y-1 sm:col-span-1">
                  <label className="text-xs text-muted-foreground">Name</label>
                  <input type="text" value={d.name} onChange={(e) => updateManual(d.id, "name", e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Balance ($)</label>
                  <input type="number" value={d.balance} onChange={(e) => updateManual(d.id, "balance", e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">APR (%)</label>
                  <input type="number" value={d.interestRate} onChange={(e) => updateManual(d.id, "interestRate", e.target.value)} step={0.5} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1 flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground">Min Payment ($)</label>
                    <input type="number" value={d.minPayment} onChange={(e) => updateManual(d.id, "minPayment", e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                  </div>
                  <button onClick={() => removeManual(d.id)} className="mt-5 p-2 rounded-lg border border-border hover:bg-destructive/10 hover:text-destructive transition-colors flex-shrink-0">×</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
