import { useState, useEffect } from "react";
import { TrendingUp, Target, Flame, Calendar, DollarSign, Percent } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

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

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function InputField({ label, value, onChange, type = "number", min, max, step, suffix }: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          min={min}
          max={max}
          step={step}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring pr-8"
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

export default function Retirement() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projection, setProjection] = useState<Projection | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    currentAge: "40",
    targetRetirementAge: "65",
    currentSavings: "0",
    monthlyContribution: "0",
    targetAnnualIncome: "80000",
    expectedReturnPct: "7",
    inflationPct: "3",
    socialSecurityMonthly: "0",
  });

  const load = () => {
    Promise.all([
      fetch(`${BASE}/api/retirement/profile`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/retirement/projection`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([p, proj]) => {
      setProfile(p);
      setProjection(proj);
      if (p) {
        setForm({
          currentAge: String(p.currentAge),
          targetRetirementAge: String(p.targetRetirementAge),
          currentSavings: String(p.currentSavings),
          monthlyContribution: String(p.monthlyContribution),
          targetAnnualIncome: String(p.targetAnnualIncome),
          expectedReturnPct: String(p.expectedReturnPct),
          inflationPct: String(p.inflationPct),
          socialSecurityMonthly: String(p.socialSecurityMonthly),
        });
      } else {
        setShowForm(true);
      }
      setLoading(false);
    });
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    setSaving(true);
    await fetch(`${BASE}/api/retirement/profile`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentAge: parseInt(form.currentAge),
        targetRetirementAge: parseInt(form.targetRetirementAge),
        currentSavings: parseFloat(form.currentSavings),
        monthlyContribution: parseFloat(form.monthlyContribution),
        targetAnnualIncome: parseFloat(form.targetAnnualIncome),
        expectedReturnPct: parseFloat(form.expectedReturnPct),
        inflationPct: parseFloat(form.inflationPct),
        socialSecurityMonthly: parseFloat(form.socialSecurityMonthly),
      }),
    });
    setSaving(false);
    setShowForm(false);
    load();
  };

  const f = (k: keyof typeof form) => (v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  const chartData = projection?.chartData.filter((d) => d.age >= (profile?.currentAge ?? 30)) ?? [];
  const retirementAge = profile?.targetRetirementAge ?? 65;

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Retirement & FIRE</h1>
          <p className="text-muted-foreground text-sm mt-1">Project your path to financial independence and early retirement</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors flex-shrink-0"
        >
          {showForm ? "Cancel" : profile ? "Edit Profile" : "Set Up"}
        </button>
      </div>

      {showForm && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-sm">Retirement Profile</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <InputField label="Current Age" value={form.currentAge} onChange={f("currentAge")} min={18} max={80} />
            <InputField label="Target Retirement Age" value={form.targetRetirementAge} onChange={f("targetRetirementAge")} min={30} max={80} />
            <InputField label="Current Savings" value={form.currentSavings} onChange={f("currentSavings")} step={1000} suffix="$" />
            <InputField label="Monthly Contribution" value={form.monthlyContribution} onChange={f("monthlyContribution")} step={100} suffix="$" />
            <InputField label="Target Annual Income" value={form.targetAnnualIncome} onChange={f("targetAnnualIncome")} step={5000} suffix="$" />
            <InputField label="Expected Return" value={form.expectedReturnPct} onChange={f("expectedReturnPct")} step={0.5} min={1} max={20} suffix="%" />
            <InputField label="Inflation Rate" value={form.inflationPct} onChange={f("inflationPct")} step={0.5} min={0} max={10} suffix="%" />
            <InputField label="Social Security (monthly)" value={form.socialSecurityMonthly} onChange={f("socialSecurityMonthly")} step={100} suffix="$" />
          </div>
          <div className="flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? "Saving..." : "Save & Recalculate"}
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />)}
        </div>
      )}

      {!loading && !profile && !showForm && (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
          <Flame className="w-10 h-10 mx-auto text-orange-400/60" />
          <p className="text-muted-foreground text-sm">Set up your retirement profile to see your FIRE number and projection chart.</p>
        </div>
      )}

      {projection && profile && !loading && (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2">
                <Flame className="w-4 h-4 text-orange-400" />
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">FIRE Number</p>
              </div>
              <p className="text-2xl font-bold text-orange-400">{formatCurrency(projection.fireNumber)}</p>
              <p className="text-xs text-muted-foreground mt-1">{formatCurrency(projection.incomeNeeded)}/yr needed</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-4 h-4 text-primary" />
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Progress</p>
              </div>
              <p className="text-2xl font-bold">{projection.progressPct.toFixed(1)}%</p>
              <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.min(100, projection.progressPct)}%` }} />
              </div>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-blue-400" />
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">FIRE Age</p>
              </div>
              <p className="text-2xl font-bold text-blue-400">
                {projection.fireAge != null ? `Age ${projection.fireAge}` : "After 90"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {projection.yearsToFire != null ? `${projection.yearsToFire} years away` : `Target: age ${retirementAge}`}
              </p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="w-4 h-4 text-green-500" />
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">At Retirement</p>
              </div>
              <p className="text-2xl font-bold text-green-500">{formatCurrency(projection.balanceAtTarget)}</p>
              <p className="text-xs text-muted-foreground mt-1">projected at age {retirementAge}</p>
            </div>
          </div>

          {/* Projection Chart */}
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
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1_000_000).toFixed(1)}M`} width={50} />
                <Tooltip
                  formatter={(v: number, name: string) => [formatCurrency(v), name === "balance" ? "Portfolio" : name === "contributions" ? "Total Contributed" : "FIRE Number"]}
                  labelFormatter={(age) => `Age ${age}`}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                />
                {projection.fireAge != null && (
                  <ReferenceLine x={projection.fireAge} stroke="#f97316" strokeDasharray="4 4" label={{ value: "FIRE", position: "top", fill: "#f97316", fontSize: 11 }} />
                )}
                <ReferenceLine x={retirementAge} stroke="#6366f1" strokeDasharray="4 4" label={{ value: "Target", position: "top", fill: "#6366f1", fontSize: 11 }} />
                <Area type="monotone" dataKey="fireNumber" stroke="#f97316" strokeWidth={1.5} strokeDasharray="5 5" fill="none" dot={false} />
                <Area type="monotone" dataKey="contributions" stroke="#64748b" strokeWidth={1} fill="none" dot={false} />
                <Area type="monotone" dataKey="balance" stroke="#6366f1" strokeWidth={2} fill="url(#balGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
            <div className="flex gap-5 mt-3 justify-end flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-indigo-500 rounded" />Portfolio Balance</div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-slate-500 rounded" />Total Contributed</div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><div className="w-3 h-0.5 bg-orange-400 rounded border-dashed" />FIRE Number</div>
            </div>
          </div>

          {/* Assumptions */}
          <div className="bg-muted/30 rounded-xl p-4 text-xs text-muted-foreground grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><span className="font-medium text-foreground">Return:</span> {profile.expectedReturnPct}% annually</div>
            <div><span className="font-medium text-foreground">Inflation:</span> {profile.inflationPct}% annually</div>
            <div><span className="font-medium text-foreground">4% Rule:</span> FIRE = income × 25</div>
            <div><span className="font-medium text-foreground">SS Income:</span> {formatCurrency(profile.socialSecurityMonthly)}/mo</div>
          </div>
        </>
      )}
    </div>
  );
}
