import { useState, useEffect } from "react";
import { CalendarDays, RefreshCw, Building2, CreditCard, DollarSign } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);
}

type Subscription = {
  id: number;
  serviceName: string;
  amount: string;
  billingCycle: string;
  nextBillingDate: string | null;
  category: string | null;
  entityId: number | null;
};

type Loan = {
  id: number;
  loanName: string;
  lenderName: string | null;
  monthlyPayment: string;
  nextPaymentDate: string | null;
  loanType: string;
  entityId: number | null;
};

type BillItem = {
  id: string;
  name: string;
  amount: number;
  dueDate: string | null;
  dayOfMonth: number | null;
  type: "subscription" | "loan";
  cycle: string;
  entityId: number | null;
};

function getDaysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - new Date().setHours(0, 0, 0, 0);
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function cycleLabel(c: string) {
  const map: Record<string, string> = { monthly: "Monthly", yearly: "Annual", weekly: "Weekly", quarterly: "Quarterly" };
  return map[c] ?? c;
}

function monthlyEquiv(amount: number, cycle: string): number {
  if (cycle === "yearly") return amount / 12;
  if (cycle === "weekly") return amount * 4.33;
  if (cycle === "quarterly") return amount / 3;
  return amount;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function BillCalendar() {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"upcoming" | "month">("upcoming");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");

  useEffect(() => {
    Promise.all([
      fetch(`${BASE}/api/subscriptions`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/loans`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([s, l]) => {
      setSubs(Array.isArray(s) ? s : []);
      setLoans(Array.isArray(l) ? l : []);
      setLoading(false);
    });
  }, []);

  const bills: BillItem[] = [
    ...subs.map((s): BillItem => ({
      id: `sub-${s.id}`, name: s.serviceName, amount: parseFloat(s.amount),
      dueDate: s.nextBillingDate, dayOfMonth: null,
      type: "subscription", cycle: s.billingCycle, entityId: s.entityId,
    })),
    ...loans.map((l): BillItem => ({
      id: `loan-${l.id}`, name: l.loanName || l.lenderName || "Loan",
      amount: parseFloat(l.monthlyPayment ?? "0"),
      dueDate: l.nextPaymentDate, dayOfMonth: null,
      type: "loan", cycle: "monthly", entityId: l.entityId,
    })),
  ].filter((b) => b.amount > 0);

  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  // Sort
  const sorted = [...bills].sort((a, b) => {
    if (sortBy === "amount") return b.amount - a.amount;
    const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
    const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
    return da - db;
  });

  // Total monthly
  const totalMonthly = bills.reduce((s, b) => s + monthlyEquiv(b.amount, b.cycle), 0);
  const totalAnnual = totalMonthly * 12;

  // Group by month for month view
  const billsByMonth: Record<number, BillItem[]> = {};
  for (let m = 0; m < 12; m++) billsByMonth[m] = [];
  for (const b of bills) {
    if (!b.dueDate) {
      // No date — show in current month
      billsByMonth[currentMonth].push(b);
    } else {
      const d = new Date(b.dueDate);
      // Subscriptions: figure out which months they hit
      if (b.cycle === "monthly") {
        const dayOfMonth = d.getDate();
        for (let m = 0; m < 12; m++) billsByMonth[m].push(b);
      } else if (b.cycle === "yearly") {
        billsByMonth[d.getMonth()].push(b);
      } else if (b.cycle === "quarterly") {
        const startMonth = d.getMonth();
        for (let i = 0; i < 12; i += 3) billsByMonth[(startMonth + i) % 12].push(b);
      } else {
        billsByMonth[d.getMonth() % 12].push(b);
      }
    }
  }

  // Upcoming bills (next 60 days)
  const upcoming = sorted.filter((b) => {
    const d = getDaysUntil(b.dueDate);
    return d !== null && d >= 0 && d <= 60;
  });
  const overdue = sorted.filter((b) => {
    const d = getDaysUntil(b.dueDate);
    return d !== null && d < 0;
  });

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bill Calendar</h1>
          <p className="text-muted-foreground text-sm mt-1">All subscriptions and loan payments in one view</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as "date" | "amount")} className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
            <option value="date">Sort by Date</option>
            <option value="amount">Sort by Amount</option>
          </select>
          <div className="flex gap-1 bg-muted/30 rounded-xl p-1">
            {(["upcoming", "month"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${view === v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {v === "upcoming" ? "Upcoming" : "By Month"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><DollarSign className="w-3.5 h-3.5 text-muted-foreground" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Monthly Total</p></div>
          <p className="text-xl font-bold">{fmt(totalMonthly)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{fmt(totalAnnual)}/yr</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><RefreshCw className="w-3.5 h-3.5 text-muted-foreground" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Subscriptions</p></div>
          <p className="text-xl font-bold">{subs.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{fmt(subs.reduce((s, sub) => s + monthlyEquiv(parseFloat(sub.amount), sub.billingCycle), 0))}/mo</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1"><Building2 className="w-3.5 h-3.5 text-muted-foreground" /><p className="text-xs text-muted-foreground uppercase tracking-wider">Loan Payments</p></div>
          <p className="text-xl font-bold">{loans.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{fmt(loans.reduce((s, l) => s + parseFloat(l.monthlyPayment ?? "0"), 0))}/mo</p>
        </div>
      </div>

      {loading && <div className="h-24 bg-card border border-border rounded-xl animate-pulse" />}

      {!loading && bills.length === 0 && (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-2">
          <CalendarDays className="w-10 h-10 mx-auto text-muted-foreground/30" />
          <p className="font-medium">No bills tracked yet</p>
          <p className="text-sm text-muted-foreground">Add subscriptions and loans to see your bill calendar.</p>
          <div className="flex gap-3 justify-center mt-3">
            <a href="/subscriptions" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">Add Subscriptions</a>
            <a href="/loans" className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Add Loans</a>
          </div>
        </div>
      )}

      {/* Overdue */}
      {overdue.length > 0 && (
        <div className="bg-card border border-red-500/30 rounded-xl p-5 space-y-3">
          <p className="text-xs font-semibold text-red-400 uppercase tracking-wider">Overdue</p>
          {overdue.map((b) => (
            <BillRow key={b.id} b={b} days={getDaysUntil(b.dueDate)} />
          ))}
        </div>
      )}

      {/* Upcoming view */}
      {view === "upcoming" && !loading && bills.length > 0 && (
        <div className="space-y-6">
          {/* Next 7 days */}
          {(() => {
            const week = sorted.filter((b) => { const d = getDaysUntil(b.dueDate); return d !== null && d >= 0 && d <= 7; });
            if (!week.length) return null;
            return (
              <div className="bg-card border border-amber-500/30 rounded-xl p-5 space-y-3">
                <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Due This Week</p>
                {week.map((b) => <BillRow key={b.id} b={b} days={getDaysUntil(b.dueDate)} />)}
              </div>
            );
          })()}
          {/* Next 8-30 days */}
          {(() => {
            const month = sorted.filter((b) => { const d = getDaysUntil(b.dueDate); return d !== null && d >= 8 && d <= 30; });
            if (!month.length) return null;
            return (
              <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">This Month</p>
                {month.map((b) => <BillRow key={b.id} b={b} days={getDaysUntil(b.dueDate)} />)}
              </div>
            );
          })()}
          {/* Undated recurring */}
          {(() => {
            const undated = sorted.filter((b) => !b.dueDate);
            if (!undated.length) return null;
            return (
              <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Recurring (No Specific Date)</p>
                {undated.map((b) => <BillRow key={b.id} b={b} days={null} />)}
              </div>
            );
          })()}
          {/* All bills (no due date filter) */}
          {(() => {
            const rest = sorted.filter((b) => { const d = getDaysUntil(b.dueDate); return d !== null && d > 30; });
            if (!rest.length) return null;
            return (
              <div className="bg-card border border-border rounded-xl p-5 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Upcoming (30+ days)</p>
                {rest.map((b) => <BillRow key={b.id} b={b} days={getDaysUntil(b.dueDate)} />)}
              </div>
            );
          })()}
        </div>
      )}

      {/* Month view */}
      {view === "month" && !loading && bills.length > 0 && (
        <div className="space-y-4">
          {MONTHS.map((m, idx) => {
            const monthBills = billsByMonth[idx] ?? [];
            const monthTotal = monthBills.reduce((s, b) => s + (b.cycle === "yearly" ? b.amount : b.amount), 0);
            const isCurrentMonth = idx === currentMonth;
            return (
              <div key={m} className={`bg-card border rounded-xl overflow-hidden ${isCurrentMonth ? "border-indigo-500/30" : "border-border"}`}>
                <div className={`px-5 py-3 flex items-center justify-between ${isCurrentMonth ? "bg-indigo-500/5" : ""}`}>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{m} {currentYear}</p>
                    {isCurrentMonth && <span className="text-xs bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded-full">Current</span>}
                  </div>
                  <p className="text-sm font-bold">{fmt(monthTotal)}</p>
                </div>
                {monthBills.length > 0 && (
                  <div className="px-5 pb-4 space-y-2 pt-1">
                    {monthBills.map((b) => <BillRow key={b.id} b={b} days={null} compact />)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BillRow({ b, days, compact = false }: { b: BillItem; days: number | null; compact?: boolean }) {
  const isOverdue = days !== null && days < 0;
  const isUrgent = days !== null && days <= 7 && days >= 0;
  return (
    <div className={`flex items-center gap-3 ${compact ? "py-1.5" : "py-2"}`}>
      <div className="flex-shrink-0">
        {b.type === "subscription"
          ? <RefreshCw className={`w-3.5 h-3.5 ${isOverdue ? "text-red-400" : "text-muted-foreground"}`} />
          : <Building2 className={`w-3.5 h-3.5 ${isOverdue ? "text-red-400" : "text-muted-foreground"}`} />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{b.name}</p>
        <p className="text-xs text-muted-foreground">{cycleLabel(b.cycle)}</p>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        {days !== null && (
          <span className={`text-xs px-1.5 py-0.5 rounded-full ${isOverdue ? "bg-red-500/15 text-red-400" : isUrgent ? "bg-amber-500/15 text-amber-400" : "bg-muted text-muted-foreground"}`}>
            {isOverdue ? `${Math.abs(days)}d overdue` : days === 0 ? "Today" : `${days}d`}
          </span>
        )}
        <span className="text-sm font-semibold w-20 text-right">{fmt(b.amount)}</span>
      </div>
    </div>
  );
}
