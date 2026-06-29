import { useState, useEffect, useCallback } from "react";
import { TrendingUp, Target, Flame, Calendar, DollarSign, Percent, Plus, Pencil, Trash2, CheckCircle, AlertTriangle, Building2, X } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const CY = new Date().getFullYear();

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}
function fmtShort(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return fmt(n);
}

type Profile = {
  id: number;
  currentAge: number;
  targetRetirementAge: number;
  currentSavings: number;
  monthlyContribution: number;
  targetAnnualIncome: number;
  expectedReturnPct: number;
  inflationPct: number;
  socialSecurityMonthly: number;
};
type Projection = {
  fireNumber: number;
  balanceAtTarget: number;
  progressPct: number;
  fireAge: number | null;
  yearsToFire: number | null;
  chartData: Array<{ age: number; balance: number; contributions: number; fireNumber: number }>;
  incomeNeeded: number;
  annualSS: number;
};
type RetirementAccount = {
  id: number;
  accountName: string;
  accountType: string;
  whose: string;
  institution: string | null;
  currentBalance: number;
  asOfDate: string;
  includeInFireCalc: boolean;
  notes: string | null;
  ytdContributions: number;
  annualLimit: number | null;
  limitLabel: string;
  limitNote: string | null;
  limitPct: number | null;
};

const ACCOUNT_TYPES = [
  { value: "sep_ira",           label: "SEP-IRA" },
  { value: "solo_401k",         label: "Solo 401(k)" },
  { value: "roth_ira",          label: "Roth IRA (You)" },
  { value: "traditional_ira",   label: "Traditional IRA (You)" },
  { value: "spouse_401k",       label: "Spouse 401(k)" },
  { value: "spouse_roth_ira",   label: "Spouse Roth IRA" },
  { value: "hsa",               label: "HSA" },
  { value: "taxable_brokerage", label: "Taxable Brokerage" },
  { value: "cash_savings",      label: "Cash Savings" },
  { value: "pension",           label: "Pension" },
  { value: "other",             label: "Other" },
];

const LIMIT_COLOR = (pct: number | null) =>
  pct === null ? "bg-muted" :
  pct >= 100 ? "bg-green-500" :
  pct >= 75 ? "bg-blue-500" :
  pct >= 50 ? "bg-indigo-500" :
  "bg-slate-500";

function InputField({ label, value, onChange, type = "number", min, max, step, suffix }: {
  label: string; value: string | number; onChange: (v: string) => void;
  type?: string; min?: number; max?: number; step?: number; suffix?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="relative">
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} min={min} max={max} step={step}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring pr-8" />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

type Tab = "projection" | "accounts" | "contributions";

export default function Retirement() {
  const [tab, setTab] = useState<Tab>("projection");
  const [year, setYear] = useState(CY);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projection, setProjection] = useState<Projection | null>(null);
  const [accounts, setAccounts] = useState<RetirementAccount[]>([]);
  const [accountTotal, setAccountTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [editAccount, setEditAccount] = useState<RetirementAccount | null>(null);
  const [showLogContrib, setShowLogContrib] = useState<RetirementAccount | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribDate, setContribDate] = useState(new Date().toISOString().slice(0, 10));
  const [contribNote, setContribNote] = useState("");

  const [form, setForm] = useState({
    currentAge: "40", targetRetirementAge: "65", currentSavings: "0",
    monthlyContribution: "0", targetAnnualIncome: "80000",
    expectedReturnPct: "7", inflationPct: "3", socialSecurityMonthly: "0",
  });
  const [acctForm, setAcctForm] = useState({
    accountName: "", accountType: "sep_ira", whose: "self", institution: "",
    currentBalance: "0", asOfDate: new Date().toISOString().slice(0, 10),
    includeInFireCalc: true, notes: "",
  });

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${BASE}/api/retirement/profile`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/retirement/projection`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/retirement-accounts?year=${year}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/retirement-accounts/total`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([p, proj, accts, totRes]) => {
      setProfile(p);
      setProjection(proj);
      setAccounts(Array.isArray(accts) ? accts : []);
      setAccountTotal(totRes?.total ?? null);
      if (p) setForm({
        currentAge: String(p.currentAge),
        targetRetirementAge: String(p.targetRetirementAge),
        currentSavings: String(p.currentSavings),
        monthlyContribution: String(p.monthlyContribution),
        targetAnnualIncome: String(p.targetAnnualIncome),
        expectedReturnPct: String(p.expectedReturnPct),
        inflationPct: String(p.inflationPct),
        socialSecurityMonthly: String(p.socialSecurityMonthly),
      });
      else setShowForm(true);
      setLoading(false);
    });
  }, [year]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const handleSave = async () => {
    setSaving(true);
    // Use account total as currentSavings if we have accounts
    const savingsToUse = accountTotal != null && accountTotal > 0 ? accountTotal : parseFloat(form.currentSavings);
    await fetch(`${BASE}/api/retirement/profile`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentAge: parseInt(form.currentAge),
        targetRetirementAge: parseInt(form.targetRetirementAge),
        currentSavings: savingsToUse,
        monthlyContribution: parseFloat(form.monthlyContribution),
        targetAnnualIncome: parseFloat(form.targetAnnualIncome),
        expectedReturnPct: parseFloat(form.expectedReturnPct),
        inflationPct: parseFloat(form.inflationPct),
        socialSecurityMonthly: parseFloat(form.socialSecurityMonthly),
      }),
    });
    setSaving(false);
    setShowForm(false);
    loadAll();
  };

  const saveAccount = async () => {
    setSaving(true);
    const payload = { ...acctForm, currentBalance: parseFloat(acctForm.currentBalance) };
    if (editAccount) {
      await fetch(`${BASE}/api/retirement-accounts/${editAccount.id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setEditAccount(null);
    } else {
      await fetch(`${BASE}/api/retirement-accounts`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setShowAddAccount(false);
    }
    setSaving(false);
    loadAll();
  };

  const deleteAccount = async (id: number) => {
    if (!confirm("Delete this account?")) return;
    await fetch(`${BASE}/api/retirement-accounts/${id}`, { method: "DELETE", credentials: "include" });
    loadAll();
  };

  const openEditAccount = (a: RetirementAccount) => {
    setAcctForm({
      accountName: a.accountName, accountType: a.accountType, whose: a.whose,
      institution: a.institution ?? "", currentBalance: String(a.currentBalance),
      asOfDate: a.asOfDate, includeInFireCalc: a.includeInFireCalc, notes: a.notes ?? "",
    });
    setEditAccount(a);
    setShowAddAccount(true);
  };

  const logContribution = async () => {
    if (!showLogContrib || !contribAmount) return;
    setSaving(true);
    await fetch(`${BASE}/api/retirement-accounts/${showLogContrib.id}/contributions`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxYear: year, amountContributed: parseFloat(contribAmount), contributionDate: contribDate, notes: contribNote || null }),
    });
    setShowLogContrib(null);
    setContribAmount(""); setContribDate(new Date().toISOString().slice(0, 10)); setContribNote("");
    setSaving(false);
    loadAll();
  };

  const f = (k: keyof typeof form) => (v: string) => setForm((p) => ({ ...p, [k]: v }));
  const af = (k: keyof typeof acctForm) => (v: string | boolean) => setAcctForm((p) => ({ ...p, [k]: v }));

  const chartData = projection?.chartData.filter((d) => d.age >= (profile?.currentAge ?? 30)) ?? [];
  const retirementAge = profile?.targetRetirementAge ?? 65;
  const totalBalance = accountTotal != null && accountTotal > 0 ? accountTotal : (profile?.currentSavings ?? 0);

  // Accounts with limits (for contributions tab)
  const accountsWithLimits = accounts.filter((a) => a.annualLimit !== null);
  const totalContribLimit = accountsWithLimits.reduce((s, a) => s + (a.annualLimit ?? 0), 0);
  const totalYtdContrib = accounts.reduce((s, a) => s + a.ytdContributions, 0);

  const TABS: { id: Tab; label: string }[] = [
    { id: "projection", label: "Projection" },
    { id: "accounts",   label: `Accounts${accounts.length > 0 ? ` (${accounts.length})` : ""}` },
    { id: "contributions", label: `Contributions ${year}` },
  ];

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Retirement & FIRE</h1>
          <p className="text-muted-foreground text-sm mt-1">Project your path to financial independence</p>
        </div>
        <div className="flex items-center gap-2">
          {tab === "contributions" && (
            <select value={year} onChange={(e) => setYear(parseInt(e.target.value))} className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
              {[CY, CY - 1, CY - 2].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
          <button onClick={() => setShowForm((v) => !v)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors flex-shrink-0">
            {showForm ? "Cancel" : profile ? "Edit Profile" : "Set Up"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/30 rounded-xl p-1 w-fit">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === t.id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Profile Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-sm">Retirement Profile</h2>
          {accountTotal != null && accountTotal > 0 && (
            <div className="rounded-lg bg-blue-500/10 border border-blue-500/30 px-3 py-2 text-xs text-blue-300">
              Current savings will be auto-filled from your {accounts.length} tracked accounts ({fmt(accountTotal)} total).
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <InputField label="Current Age" value={form.currentAge} onChange={f("currentAge")} min={18} max={80} />
            <InputField label="Target Retirement Age" value={form.targetRetirementAge} onChange={f("targetRetirementAge")} min={30} max={80} />
            {(accountTotal == null || accountTotal === 0) && (
              <InputField label="Current Savings" value={form.currentSavings} onChange={f("currentSavings")} step={1000} suffix="$" />
            )}
            <InputField label="Monthly Contribution" value={form.monthlyContribution} onChange={f("monthlyContribution")} step={100} suffix="$" />
            <InputField label="Target Annual Income" value={form.targetAnnualIncome} onChange={f("targetAnnualIncome")} step={5000} suffix="$" />
            <InputField label="Expected Return" value={form.expectedReturnPct} onChange={f("expectedReturnPct")} step={0.5} min={1} max={20} suffix="%" />
            <InputField label="Inflation Rate" value={form.inflationPct} onChange={f("inflationPct")} step={0.5} min={0} max={10} suffix="%" />
            <InputField label="Social Security (monthly)" value={form.socialSecurityMonthly} onChange={f("socialSecurityMonthly")} step={100} suffix="$" />
          </div>
          <div className="flex justify-end">
            <button onClick={handleSave} disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
              {saving ? "Saving..." : "Save & Recalculate"}
            </button>
          </div>
        </div>
      )}

      {loading && <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[1,2,3,4].map((i) => <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />)}</div>}

      {/* ── PROJECTION TAB ── */}
      {!loading && tab === "projection" && (
        <>
          {!profile && !showForm && (
            <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
              <Flame className="w-10 h-10 mx-auto text-orange-400/60" />
              <p className="text-muted-foreground text-sm">Set up your retirement profile to see your FIRE number and projection chart.</p>
            </div>
          )}

          {projection && profile && (
            <>
              {/* Account total banner */}
              {accountTotal != null && accountTotal > 0 && (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/8 px-4 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-sm">
                    <Building2 className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <span className="text-indigo-300">Portfolio value from <strong>{accounts.length} tracked accounts</strong></span>
                  </div>
                  <span className="text-indigo-300 font-bold text-lg tabular-nums">{fmt(accountTotal)}</span>
                </div>
              )}

              {/* Key Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><Flame className="w-4 h-4 text-orange-400" /><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">FIRE Number</p></div>
                  <p className="text-2xl font-bold text-orange-400">{fmt(projection.fireNumber)}</p>
                  <p className="text-xs text-muted-foreground mt-1">{fmt(projection.incomeNeeded)}/yr needed</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><Target className="w-4 h-4 text-primary" /><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Progress</p></div>
                  <p className="text-2xl font-bold">{projection.progressPct.toFixed(1)}%</p>
                  <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, projection.progressPct)}%` }} /></div>
                </div>
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><Calendar className="w-4 h-4 text-blue-400" /><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">FIRE Age</p></div>
                  <p className="text-2xl font-bold text-blue-400">{projection.fireAge != null ? `Age ${projection.fireAge}` : "After 90"}</p>
                  <p className="text-xs text-muted-foreground mt-1">{projection.yearsToFire != null ? `${projection.yearsToFire} years away` : `Target: age ${retirementAge}`}</p>
                </div>
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-2"><DollarSign className="w-4 h-4 text-green-500" /><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">At Retirement</p></div>
                  <p className="text-2xl font-bold text-green-500">{fmt(projection.balanceAtTarget)}</p>
                  <p className="text-xs text-muted-foreground mt-1">projected at age {retirementAge}</p>
                </div>
              </div>

              {/* Chart */}
              <div className="bg-card border border-border rounded-xl p-6">
                <h2 className="text-sm font-semibold mb-4">Growth Projection</h2>
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="age" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} label={{ value: "Age", position: "insideBottom", offset: -5, fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => fmtShort(v)} width={55} />
                    <Tooltip formatter={(v: number, name: string) => [fmt(v), name === "balance" ? "Portfolio" : name === "contributions" ? "Total Contributed" : "FIRE Number"]} labelFormatter={(age) => `Age ${age}`} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    {projection.fireAge != null && <ReferenceLine x={projection.fireAge} stroke="#f97316" strokeDasharray="4 4" label={{ value: "FIRE", position: "top", fill: "#f97316", fontSize: 11 }} />}
                    <ReferenceLine x={retirementAge} stroke="#6366f1" strokeDasharray="4 4" label={{ value: "Target", position: "top", fill: "#6366f1", fontSize: 11 }} />
                    <Area type="monotone" dataKey="fireNumber" stroke="#f97316" strokeWidth={1.5} strokeDasharray="5 5" fill="none" dot={false} />
                    <Area type="monotone" dataKey="contributions" stroke="#64748b" strokeWidth={1} fill="none" dot={false} />
                    <Area type="monotone" dataKey="balance" stroke="#6366f1" strokeWidth={2} fill="url(#balGrad)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
                <div className="flex gap-5 mt-3 justify-end flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-indigo-500 rounded" />Portfolio</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-slate-500 rounded" />Contributed</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-orange-400 rounded" />FIRE Number</div>
                </div>
              </div>

              <div className="bg-muted/30 rounded-xl p-4 text-xs text-muted-foreground grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div><span className="font-medium text-foreground">Return:</span> {profile.expectedReturnPct}% annually</div>
                <div><span className="font-medium text-foreground">Inflation:</span> {profile.inflationPct}% annually</div>
                <div><span className="font-medium text-foreground">4% Rule:</span> FIRE = income × 25</div>
                <div><span className="font-medium text-foreground">SS Income:</span> {fmt(profile.socialSecurityMonthly)}/mo</div>
              </div>
            </>
          )}
        </>
      )}

      {/* ── ACCOUNTS TAB ── */}
      {!loading && tab === "accounts" && (
        <div className="space-y-4">
          {/* Add / Edit Form */}
          {showAddAccount && (
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold">{editAccount ? "Edit Account" : "Add Retirement Account"}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Account Name</label>
                  <input autoFocus type="text" value={acctForm.accountName} onChange={(e) => af("accountName")(e.target.value)} placeholder="e.g. Fidelity SEP-IRA" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Account Type</label>
                  <select value={acctForm.accountType} onChange={(e) => af("accountType")(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
                    {ACCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Whose</label>
                  <select value={acctForm.whose} onChange={(e) => af("whose")(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                    <option value="self">Mine</option>
                    <option value="spouse">Spouse</option>
                    <option value="joint">Joint</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Institution</label>
                  <input type="text" value={acctForm.institution} onChange={(e) => af("institution")(e.target.value)} placeholder="Fidelity, Vanguard, Schwab..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Current Balance ($)</label>
                  <input type="number" value={acctForm.currentBalance} onChange={(e) => af("currentBalance")(e.target.value)} step={100} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Balance As Of</label>
                  <input type="date" value={acctForm.asOfDate} onChange={(e) => af("asOfDate")(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input type="checkbox" checked={acctForm.includeInFireCalc} onChange={(e) => af("includeInFireCalc")(e.target.checked)} className="rounded" />
                    Include in FIRE calculation
                  </label>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => { setShowAddAccount(false); setEditAccount(null); }} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
                <button onClick={saveAccount} disabled={saving || !acctForm.accountName} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50">{saving ? "Saving…" : editAccount ? "Update" : "Add Account"}</button>
              </div>
            </div>
          )}

          {/* Accounts List */}
          {accounts.length === 0 && !showAddAccount ? (
            <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
              <Building2 className="w-10 h-10 mx-auto text-muted-foreground/30" />
              <p className="font-medium">No accounts tracked yet</p>
              <p className="text-sm text-muted-foreground">Add your SEP-IRA, Solo 401(k), Roth IRA, spouse's 401(k), HSA, and brokerage accounts. Balances will auto-feed your FIRE projection.</p>
              <button onClick={() => setShowAddAccount(true)} className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">+ Add First Account</button>
            </div>
          ) : (
            <>
              {/* Total */}
              {accounts.length > 0 && (
                <div className="bg-card border border-border rounded-xl px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Portfolio Value</p>
                    <p className="text-2xl font-bold text-green-500 mt-1">{fmt(accounts.reduce((s, a) => s + a.currentBalance, 0))}</p>
                  </div>
                  {!showAddAccount && <button onClick={() => { setShowAddAccount(true); setEditAccount(null); setAcctForm({ accountName: "", accountType: "sep_ira", whose: "self", institution: "", currentBalance: "0", asOfDate: new Date().toISOString().slice(0, 10), includeInFireCalc: true, notes: "" }); }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:opacity-90"><Plus className="w-3.5 h-3.5" />Add Account</button>}
                </div>
              )}

              {/* Account Cards */}
              {(["self", "spouse", "joint"] as const).map((whose) => {
                const group = accounts.filter((a) => a.whose === whose);
                if (!group.length) return null;
                const groupLabel = whose === "self" ? "Your Accounts" : whose === "spouse" ? "Spouse Accounts" : "Joint Accounts";
                const groupTotal = group.reduce((s, a) => s + a.currentBalance, 0);
                return (
                  <div key={whose} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{groupLabel}</p>
                      <p className="text-xs font-medium">{fmt(groupTotal)}</p>
                    </div>
                    {group.map((a) => (
                      <div key={a.id} className="bg-card border border-border rounded-xl p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium text-sm">{a.accountName}</p>
                              {!a.includeInFireCalc && <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">excluded from FIRE</span>}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">{a.limitLabel}{a.institution ? ` · ${a.institution}` : ""} · as of {a.asOfDate}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="font-bold text-lg tabular-nums text-green-500">{fmt(a.currentBalance)}</p>
                          </div>
                        </div>
                        <div className="flex gap-2 mt-3">
                          <button onClick={() => { setShowLogContrib(a); setContribAmount(""); }} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 transition-colors"><Plus className="w-3 h-3" />Log Contribution</button>
                          <button onClick={() => openEditAccount(a)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted transition-colors"><Pencil className="w-3 h-3" />Edit</button>
                          <button onClick={() => deleteAccount(a.id)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"><Trash2 className="w-3 h-3" />Delete</button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </>
          )}

          {/* Log contribution modal */}
          {showLogContrib && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
              <div className="bg-card border border-border rounded-xl p-6 w-full max-w-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Log Contribution — {showLogContrib.accountName}</h3>
                  <button onClick={() => setShowLogContrib(null)}><X className="w-4 h-4 text-muted-foreground" /></button>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Amount ($)</label>
                    <input autoFocus type="number" value={contribAmount} onChange={(e) => setContribAmount(e.target.value)} step={100} placeholder="500" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Date</label>
                    <input type="date" value={contribDate} onChange={(e) => setContribDate(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Note (optional)</label>
                    <input type="text" value={contribNote} onChange={(e) => setContribNote(e.target.value)} placeholder="Q1 contribution..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                  </div>
                  {showLogContrib.annualLimit && (
                    <div className="text-xs text-muted-foreground rounded-lg bg-muted/40 px-3 py-2">
                      YTD contributed: <strong>{fmt(showLogContrib.ytdContributions)}</strong> of {fmt(showLogContrib.annualLimit)} {year} limit
                      {showLogContrib.limitNote && <div className="mt-0.5 text-muted-foreground/70">{showLogContrib.limitNote}</div>}
                    </div>
                  )}
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setShowLogContrib(null)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
                  <button onClick={logContribution} disabled={saving || !contribAmount} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50">{saving ? "Saving…" : "Log"}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── CONTRIBUTIONS TAB ── */}
      {!loading && tab === "contributions" && (
        <div className="space-y-5">
          {/* Year summary */}
          {accounts.length > 0 && (
            <div className="bg-card border border-border rounded-xl px-5 py-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{year} Contribution Summary</p>
                <div className="text-right">
                  <p className="font-bold text-lg tabular-nums">{fmt(totalYtdContrib)}</p>
                  {totalContribLimit > 0 && <p className="text-xs text-muted-foreground">of {fmt(totalContribLimit)} in tax-advantaged limits</p>}
                </div>
              </div>
              {totalContribLimit > 0 && (
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${Math.min(100, (totalYtdContrib / totalContribLimit) * 100)}%` }} />
                </div>
              )}
            </div>
          )}

          {accounts.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-10 text-center space-y-2">
              <p className="font-medium">Add accounts first</p>
              <p className="text-sm text-muted-foreground">Go to the Accounts tab to add your retirement accounts, then track contributions here.</p>
              <button onClick={() => setTab("accounts")} className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">Go to Accounts →</button>
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map((a) => {
                const pct = a.limitPct;
                const remaining = a.annualLimit != null ? Math.max(0, a.annualLimit - a.ytdContributions) : null;
                const maxed = a.annualLimit != null && a.ytdContributions >= a.annualLimit;
                return (
                  <div key={a.id} className="bg-card border border-border rounded-xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-sm">{a.accountName}</p>
                          <span className="text-xs text-muted-foreground">{a.whose === "self" ? "You" : a.whose === "spouse" ? "Spouse" : "Joint"}</span>
                          {maxed && <span className="text-xs bg-green-500/15 text-green-500 px-1.5 py-0.5 rounded-full flex items-center gap-1"><CheckCircle className="w-3 h-3" />Maxed</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{a.limitLabel}</p>
                        {a.limitNote && <p className="text-xs text-muted-foreground/70 mt-0.5">{a.limitNote}</p>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold tabular-nums">{fmt(a.ytdContributions)}</p>
                        {a.annualLimit && <p className="text-xs text-muted-foreground">of {fmt(a.annualLimit)}</p>}
                      </div>
                    </div>
                    {a.annualLimit != null && (
                      <>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${LIMIT_COLOR(pct)}`} style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{(pct ?? 0).toFixed(1)}% used</span>
                          {remaining !== null && remaining > 0 && <span className="text-indigo-400">{fmt(remaining)} remaining</span>}
                          {maxed && <span className="text-green-500">Limit reached ✓</span>}
                        </div>
                      </>
                    )}
                    {a.annualLimit === null && (
                      <p className="text-xs text-muted-foreground">No annual contribution limit</p>
                    )}
                    <button onClick={() => { setShowLogContrib(a); setContribAmount(""); }} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 transition-colors w-fit">
                      <Plus className="w-3 h-3" />Log Contribution
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Contribution log modal (reused) */}
          {showLogContrib && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
              <div className="bg-card border border-border rounded-xl p-6 w-full max-w-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Log Contribution — {showLogContrib.accountName}</h3>
                  <button onClick={() => setShowLogContrib(null)}><X className="w-4 h-4 text-muted-foreground" /></button>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Amount ($)</label>
                    <input autoFocus type="number" value={contribAmount} onChange={(e) => setContribAmount(e.target.value)} step={100} placeholder="500" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Date</label>
                    <input type="date" value={contribDate} onChange={(e) => setContribDate(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Note (optional)</label>
                    <input type="text" value={contribNote} onChange={(e) => setContribNote(e.target.value)} placeholder="Q1 contribution..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                  </div>
                  {showLogContrib.annualLimit && (
                    <div className="text-xs text-muted-foreground rounded-lg bg-muted/40 px-3 py-2">
                      YTD: <strong>{fmt(showLogContrib.ytdContributions)}</strong> of {fmt(showLogContrib.annualLimit)} limit
                    </div>
                  )}
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setShowLogContrib(null)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
                  <button onClick={logContribution} disabled={saving || !contribAmount} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50">{saving ? "Saving…" : "Log"}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
