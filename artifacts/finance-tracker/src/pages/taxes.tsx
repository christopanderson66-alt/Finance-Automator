import { useState, useEffect, useCallback } from "react";
import {
  Receipt, AlertTriangle, CheckCircle, TrendingDown, TrendingUp, DollarSign,
  Plus, Trash2, Building2, ChevronDown, ChevronRight, X, Pencil, Info,
  Clock, Shield, Lightbulb, Zap, Star, ExternalLink, PiggyBank,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const CY = new Date().getFullYear();

function fmt(n: number, decimals = 0) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: decimals }).format(n);
}
function pct(n: number) { return `${n.toFixed(1)}%`; }

type TaxProfile = {
  id?: number; taxYear: number; filingStatus: string;
  spouseW2Income: string; priorYearTaxFederal: string; priorYearTaxState: string;
  stateName: string; stateRate: string; statePersonalExemption: string;
  healthInsurancePremiumAnnual: string; sepIraContributionYtd: string;
  homeOfficeSqFt: string; homeTotalSqFt: string;
  homeAnnualRentMortgage: string; homeAnnualUtilities: string;
  useItemized: boolean; itemizedDeductions: string;
};

type EntityConfig = { entityId: number; entityName: string; entityColor: string; config: { businessStructure: string; scorporationSalary: string; isQbiEligible: boolean } | null };
type QuarterlyPayment = { id: number; taxYear: number; quarter: number; jurisdiction: string; amountPaid: string; paymentDate: string; notes?: string };
type TaxAdjustment = { id: number; taxYear: number; itemType: string; category: string; description: string; amount: string; entityId?: number | null; entityName?: string | null; appliesTo: string };

type TaxEstimate = {
  taxYear: number; asOfDate: string; currentQuarter: number;
  grossIncome: number; spouseW2: number; totalNetProfit: number; manualIncome: number;
  halfSETax: number; healthInsuranceDeduction: number; sepIra: number;
  homeOfficeDeduction: number; manualDeductions: number; totalAboveTheLine: number;
  agi: number; qbiDeduction: number; deductionUsed: number; taxableIncome: number;
  seTax: number; federalIncomeTax: number; totalFederalTax: number;
  stateTax: number; totalTaxDue: number; effectiveRate: number; selfEmploymentEffectiveRate: number;
  federalPaid: number; statePaid: number; federalBalance: number; stateBalance: number; totalBalance: number;
  quarterlyOwed: Record<number, { federal: number; state: number; dueDate: string }>;
  paymentsByQuarter: Record<string, number>;
  safeHarborFederal: number; safeHarborState: number;
  entityBreakdown: Array<{
    entityId: number; entityName: string; entityColor: string; businessStructure: string;
    revenue: number; deductibleExpenses: number; mileageDeduction: number; netProfit: number;
    seIncome: number; qbiIncome: number; isQbiEligible: boolean;
  }>;
  totalSEIncome: number; totalQBI: number; stateRate: number; stateName: string; filingStatus: string;
  error?: string;
};

// ---- Shared ----
function SectionCard({ title, children, icon }: { title: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center gap-2">
        {icon}
        <h2 className="font-semibold text-sm">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function Row({ label, value, sub, highlight, bold }: { label: string; value: string; sub?: string; highlight?: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <div>
        <span className={`text-sm ${bold ? "font-semibold" : "text-muted-foreground"}`}>{label}</span>
        {sub && <span className="text-xs text-muted-foreground ml-2">{sub}</span>}
      </div>
      <span className={`text-sm tabular-nums font-medium ${highlight ?? ""}`}>{value}</span>
    </div>
  );
}

function Divider() { return <div className="border-t border-border my-2" />; }

// ---- Quarterly Timeline ----
const QUARTER_LABELS = ["Q1 (Jan–Mar)", "Q2 (Apr–May)", "Q3 (Jun–Aug)", "Q4 (Sep–Dec)"];

function QuarterlyTimeline({ estimate, payments, onAddPayment }: {
  estimate: TaxEstimate;
  payments: QuarterlyPayment[];
  onAddPayment: (q: number, j: string) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((q) => {
        const info = estimate.quarterlyOwed[q];
        const fedPaid = estimate.paymentsByQuarter[`federal_${q}`] ?? 0;
        const statePaid = estimate.paymentsByQuarter[`state_${q}`] ?? 0;
        const totalOwed = info.federal + info.state;
        const totalPaid = fedPaid + statePaid;
        const balance = Math.max(0, totalOwed - totalPaid);
        const isPast = info.dueDate < today;
        const isCurrent = q === estimate.currentQuarter;
        const isOverdue = isPast && balance > 0;

        return (
          <div key={q} className={`rounded-xl border p-4 space-y-3 ${isCurrent ? "border-primary/50 bg-primary/5" : isOverdue ? "border-red-500/40 bg-red-500/5" : "border-border"}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isCurrent ? "bg-primary/20 text-primary" : isOverdue ? "bg-red-500/20 text-red-400" : "bg-muted text-muted-foreground"}`}>
                  Q{q}
                </span>
                <span className="text-sm font-medium">{QUARTER_LABELS[q - 1]}</span>
                {isCurrent && <span className="text-xs text-primary font-medium">← Current</span>}
                {isOverdue && <span className="text-xs text-red-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Overdue</span>}
              </div>
              <span className="text-xs text-muted-foreground">Due {info.dueDate}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Federal</p>
                <p className="font-semibold">{fmt(info.federal)} estimated</p>
                <p className={fedPaid >= info.federal ? "text-xs text-green-500" : "text-xs text-muted-foreground"}>
                  {fedPaid > 0 ? `${fmt(fedPaid)} paid` : "Not paid"}
                  {fedPaid >= info.federal && " ✓"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Michigan</p>
                <p className="font-semibold">{fmt(info.state)} estimated</p>
                <p className={statePaid >= info.state ? "text-xs text-green-500" : "text-xs text-muted-foreground"}>
                  {statePaid > 0 ? `${fmt(statePaid)} paid` : "Not paid"}
                  {statePaid >= info.state && " ✓"}
                </p>
              </div>
            </div>

            {balance > 0 && (
              <div className="flex items-center justify-between bg-muted/40 rounded-lg px-3 py-2">
                <span className="text-sm text-muted-foreground">Balance remaining</span>
                <span className="font-bold text-amber-400">{fmt(balance)}</span>
              </div>
            )}
            {balance <= 0 && totalPaid > 0 && (
              <div className="flex items-center gap-1.5 text-xs text-green-500">
                <CheckCircle className="w-3.5 h-3.5" />Quarter paid in full
              </div>
            )}

            <div className="flex gap-2">
              <button onClick={() => onAddPayment(q, "federal")} className="flex-1 text-xs py-1.5 rounded-lg border border-border hover:bg-muted transition-colors">
                + Log federal payment
              </button>
              <button onClick={() => onAddPayment(q, "state")} className="flex-1 text-xs py-1.5 rounded-lg border border-border hover:bg-muted transition-colors">
                + Log state payment
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- Profile Form ----
function ProfileForm({ initial, year, onSave, onCancel, saving }: {
  initial: Partial<TaxProfile> | null; year: number; onSave: (data: TaxProfile) => void; onCancel: () => void; saving: boolean;
}) {
  const [form, setForm] = useState<TaxProfile>({
    taxYear: year,
    filingStatus: initial?.filingStatus ?? "mfj",
    spouseW2Income: initial?.spouseW2Income ?? "0",
    priorYearTaxFederal: initial?.priorYearTaxFederal ?? "0",
    priorYearTaxState: initial?.priorYearTaxState ?? "0",
    stateName: initial?.stateName ?? "michigan",
    stateRate: initial?.stateRate ?? "0.0425",
    statePersonalExemption: initial?.statePersonalExemption ?? "11200",
    healthInsurancePremiumAnnual: initial?.healthInsurancePremiumAnnual ?? "0",
    sepIraContributionYtd: initial?.sepIraContributionYtd ?? "0",
    homeOfficeSqFt: initial?.homeOfficeSqFt ?? "0",
    homeTotalSqFt: initial?.homeTotalSqFt ?? "0",
    homeAnnualRentMortgage: initial?.homeAnnualRentMortgage ?? "0",
    homeAnnualUtilities: initial?.homeAnnualUtilities ?? "0",
    useItemized: initial?.useItemized ?? false,
    itemizedDeductions: initial?.itemizedDeductions ?? "0",
  });

  const f = (k: keyof TaxProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));
  const fBool = (k: keyof TaxProfile) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.checked }));

  const homeOfficePct = parseFloat(form.homeTotalSqFt) > 0
    ? ((parseFloat(form.homeOfficeSqFt) / parseFloat(form.homeTotalSqFt)) * 100).toFixed(1)
    : "0";

  const isFirstTime = !initial?.id;

  return (
    <div className="space-y-6">
      {/* Prior-year cheat sheet — shown on first setup or when prior-year fields are still zero */}
      {(isFirstTime || (parseFloat(form.priorYearTaxFederal) === 0 && parseFloat(form.priorYearTaxState) === 0)) && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/8 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <p className="text-sm font-semibold text-amber-300">Grab your prior-year tax return before filling this out</p>
          </div>
          <p className="text-xs text-amber-200/70 leading-relaxed">
            You'll need 3–4 numbers from your most recent filed return. These drive the safe-harbor calculation so you don't get underpayment penalties.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="bg-black/20 rounded-lg px-3 py-2 space-y-0.5">
              <p className="font-semibold text-amber-300">Federal 1040</p>
              <p className="text-amber-100/70"><span className="font-mono bg-black/30 px-1 rounded">Line 11</span> — Adjusted Gross Income</p>
              <p className="text-amber-100/70"><span className="font-mono bg-black/30 px-1 rounded">Line 24</span> — Total Tax (enter below as "Prior Year Federal Tax")</p>
            </div>
            <div className="bg-black/20 rounded-lg px-3 py-2 space-y-0.5">
              <p className="font-semibold text-amber-300">Michigan MI-1040</p>
              <p className="text-amber-100/70"><span className="font-mono bg-black/30 px-1 rounded">Line 21</span> — Michigan Income Tax (enter below as "Prior Year Michigan Tax")</p>
            </div>
            <div className="bg-black/20 rounded-lg px-3 py-2 space-y-0.5">
              <p className="font-semibold text-amber-300">Schedule SE (if you have one)</p>
              <p className="text-amber-100/70">Shows self-employment tax paid — already calculated here automatically</p>
            </div>
            <div className="bg-black/20 rounded-lg px-3 py-2 space-y-0.5">
              <p className="font-semibold text-amber-300">Where to find returns</p>
              <p className="text-amber-100/70">Your accountant's Canopy portal → Documents, or ask him for a PDF copy of your most recent 1040</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Filing & Year */}
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Tax Year</label>
          <input type="number" value={form.taxYear} onChange={f("taxYear")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Filing Status</label>
          <select value={form.filingStatus} onChange={f("filingStatus")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="mfj">Married Filing Jointly</option>
            <option value="single">Single</option>
            <option value="hoh">Head of Household</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Spouse W-2 Income (annual)</label>
          <input type="number" value={form.spouseW2Income} onChange={f("spouseW2Income")} step="1000" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Self-Employed Health Insurance (annual premium)</label>
          <input type="number" value={form.healthInsurancePremiumAnnual} onChange={f("healthInsurancePremiumAnnual")} step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">SEP-IRA / Solo 401k Contributed YTD</label>
          <input type="number" value={form.sepIraContributionYtd} onChange={f("sepIraContributionYtd")} step="1000" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          <p className="text-xs text-muted-foreground">2025 SEP-IRA max: $70,000 (25% of net profit)</p>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">State Tax Rate</label>
          <div className="flex gap-2">
            <input type="number" value={form.stateRate} onChange={f("stateRate")} step="0.0001" min="0" max="0.2" className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
            <span className="flex items-center text-sm text-muted-foreground">{(parseFloat(form.stateRate || "0") * 100).toFixed(2)}%</span>
          </div>
          <p className="text-xs text-muted-foreground">Michigan flat rate: 4.25%</p>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Michigan Personal Exemption (MFJ = $11,200)</label>
          <input type="number" value={form.statePersonalExemption} onChange={f("statePersonalExemption")} step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Prior Year Federal Tax (for safe harbor)</label>
          <input type="number" value={form.priorYearTaxFederal} onChange={f("priorYearTaxFederal")} step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Prior Year Michigan Tax (for safe harbor)</label>
          <input type="number" value={form.priorYearTaxState} onChange={f("priorYearTaxState")} step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
      </div>

      {/* Home Office */}
      <div className="border border-border rounded-xl p-4 space-y-3">
        <p className="text-sm font-medium">Home Office Deduction</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Office sq ft</label>
            <input type="number" value={form.homeOfficeSqFt} onChange={f("homeOfficeSqFt")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Home total sq ft</label>
            <input type="number" value={form.homeTotalSqFt} onChange={f("homeTotalSqFt")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Annual rent/mortgage</label>
            <input type="number" value={form.homeAnnualRentMortgage} onChange={f("homeAnnualRentMortgage")} step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Annual utilities</label>
            <input type="number" value={form.homeAnnualUtilities} onChange={f("homeAnnualUtilities")} step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
          </div>
        </div>
        {parseFloat(homeOfficePct) > 0 && (
          <p className="text-xs text-green-500">
            {homeOfficePct}% of home → estimated deduction: {fmt((parseFloat(form.homeAnnualRentMortgage) + parseFloat(form.homeAnnualUtilities)) * parseFloat(homeOfficePct) / 100)}
          </p>
        )}
      </div>

      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button onClick={() => onSave(form)} disabled={saving} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </div>
  );
}

// ---- Add Payment Modal ----
function AddPaymentModal({ year, defaultQ, defaultJ, onSave, onClose }: {
  year: number; defaultQ: number; defaultJ: string; onSave: (data: Record<string, unknown>) => void; onClose: () => void; saving?: boolean;
}) {
  const [quarter, setQuarter] = useState(String(defaultQ));
  const [jurisdiction, setJurisdiction] = useState(defaultJ);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4 mx-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Log Quarterly Payment</h3>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Quarter</label>
            <select value={quarter} onChange={(e) => setQuarter(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
              {[1,2,3,4].map((q) => <option key={q} value={q}>Q{q} — {QUARTER_LABELS[q-1]}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Jurisdiction</label>
            <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
              <option value="federal">Federal (IRS)</option>
              <option value="state">Michigan</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Amount Paid</label>
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" step="0.01" autoFocus className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Payment Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          </div>
          <div className="space-y-1 col-span-2">
            <label className="text-xs text-muted-foreground">Notes (optional)</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. IRS EFTPS, check #1234..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
          <button
            onClick={() => onSave({ taxYear: year, quarter: parseInt(quarter), jurisdiction, amountPaid: amount, paymentDate: date, notes: notes || null })}
            disabled={!amount || isNaN(parseFloat(amount))}
            className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            Log Payment
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Main Page ----
type Tab = "overview" | "profile" | "entities" | "deductions" | "payments" | "taxfund";

export default function Taxes() {
  const [year, setYear] = useState(CY);
  const [tab, setTab] = useState<Tab>("overview");
  const [profile, setProfile] = useState<TaxProfile | null>(null);
  const [estimate, setEstimate] = useState<TaxEstimate | null>(null);
  const [entityConfigs, setEntityConfigs] = useState<EntityConfig[]>([]);
  const [payments, setPayments] = useState<QuarterlyPayment[]>([]);
  const [adjustments, setAdjustments] = useState<TaxAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [paymentModal, setPaymentModal] = useState<{ q: number; j: string } | null>(null);
  const [showAddAdj, setShowAddAdj] = useState(false);
  const [adjForm, setAdjForm] = useState({ itemType: "deduction", category: "Other Deduction", description: "", amount: "", entityId: "", appliesTo: "both" });
  const [bracketPos, setBracketPos] = useState<Record<string, unknown> | null>(null);
  const [sepIraData, setSepIraData] = useState<Record<string, unknown> | null>(null);
  const [strategies, setStrategies] = useState<Record<string, unknown> | null>(null);
  const [strategiesLoading, setStrategiesLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${BASE}/api/taxes/profile?year=${year}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/taxes/entity-configs`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/taxes/quarterly-payments?year=${year}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/taxes/adjustments?year=${year}`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([p, ec, qp, adj]) => {
      setProfile(p);
      setEntityConfigs(ec ?? []);
      setPayments(qp ?? []);
      setAdjustments(adj ?? []);
      setShowProfileForm(!p); // auto-open form if no profile
      setLoading(false);
    });
  }, [year]);

  const loadEstimate = useCallback(() => {
    setEstimateLoading(true);
    fetch(`${BASE}/api/taxes/estimate?year=${year}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setEstimate(d); setEstimateLoading(false); });
  }, [year]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (profile) loadEstimate(); }, [profile, loadEstimate]);
  const loadStrategies = useCallback(() => {
    setStrategiesLoading(true);
    fetch(`${BASE}/api/taxes/strategies?year=${year}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setStrategies(d); setStrategiesLoading(false); });
  }, [year]);

  useEffect(() => {
    if (!profile) return;
    Promise.all([
      fetch(`${BASE}/api/taxes/bracket-position?year=${year}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/taxes/sep-ira-max?year=${year}`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([bp, sep]) => { setBracketPos(bp); setSepIraData(sep); });
    loadStrategies();
  }, [profile, year, loadStrategies]);

  const saveProfile = async (data: TaxProfile) => {
    setSaving(true);
    await fetch(`${BASE}/api/taxes/profile`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setShowProfileForm(false);
    load();
  };

  const saveEntityConfig = async (entityId: number, data: Record<string, unknown>) => {
    await fetch(`${BASE}/api/taxes/entity-config/${entityId}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    load();
  };

  const logPayment = async (data: Record<string, unknown>) => {
    await fetch(`${BASE}/api/taxes/quarterly-payments`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setPaymentModal(null);
    load();
  };

  const deletePayment = async (id: number) => {
    if (!confirm("Delete this payment record?")) return;
    await fetch(`${BASE}/api/taxes/quarterly-payments/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const addAdjustment = async () => {
    if (!adjForm.description || !adjForm.amount) return;
    await fetch(`${BASE}/api/taxes/adjustments`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxYear: year, ...adjForm, entityId: adjForm.entityId ? parseInt(adjForm.entityId) : null }),
    });
    setShowAddAdj(false);
    setAdjForm({ itemType: "deduction", category: "Other Deduction", description: "", amount: "", entityId: "", appliesTo: "both" });
    load();
  };

  const deleteAdjustment = async (id: number) => {
    if (!confirm("Delete this adjustment?")) return;
    await fetch(`${BASE}/api/taxes/adjustments/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "taxfund", label: "🛡 Tax Fund & Strategies" },
    { id: "profile", label: "Tax Profile" },
    { id: "entities", label: "Entities" },
    { id: "deductions", label: "Deductions" },
    { id: "payments", label: "Quarterly Payments" },
  ];

  // ---- Render ----
  return (
    <div className="p-8 space-y-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tax Estimator</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Self-employed 1099 + MFJ · Michigan 4.25% · Based on YTD bank data + manual entries
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select value={year} onChange={(e) => setYear(parseInt(e.target.value))} className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
            {[CY - 1, CY, CY + 1].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {estimate && !showProfileForm && (
            <button onClick={() => { setShowProfileForm(true); setTab("profile"); }} className="px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors flex items-center gap-1.5">
              <Pencil className="w-3.5 h-3.5" />Edit Profile
            </button>
          )}
        </div>
      </div>

      {/* No profile yet */}
      {!loading && !profile && (
        <div className="bg-card border border-border rounded-xl p-8 text-center space-y-4">
          <Receipt className="w-12 h-12 mx-auto text-muted-foreground/40" />
          <div>
            <p className="font-semibold">Set up your tax profile to get started</p>
            <p className="text-sm text-muted-foreground mt-1">We need your filing info, spouse income, and state details to calculate your estimated taxes.</p>
          </div>
          <button onClick={() => setShowProfileForm(true)} className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
            Set Up Tax Profile
          </button>
        </div>
      )}

      {showProfileForm && (
        <SectionCard title={profile ? "Edit Tax Profile" : "Tax Profile Setup"} icon={<Receipt className="w-4 h-4 text-muted-foreground" />}>
          <ProfileForm initial={profile} year={year} onSave={saveProfile} onCancel={() => setShowProfileForm(false)} saving={saving} />
        </SectionCard>
      )}

      {profile && !showProfileForm && (
        <>
          {/* Summary Cards */}
          {estimate && !estimate.error && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-card border border-border rounded-xl p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Tax Due</p>
                <p className="text-2xl font-bold text-red-400 mt-2">{fmt(estimate.totalTaxDue)}</p>
                <p className="text-xs text-muted-foreground mt-1">Federal + Michigan</p>
              </div>
              <div className="bg-card border border-border rounded-xl p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Balance Remaining</p>
                <p className={`text-2xl font-bold mt-2 ${estimate.totalBalance > 0 ? "text-amber-400" : "text-green-500"}`}>{fmt(estimate.totalBalance)}</p>
                <p className="text-xs text-muted-foreground mt-1">{fmt(estimate.federalPaid + estimate.statePaid)} paid so far</p>
              </div>
              <div className="bg-card border border-border rounded-xl p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">SE Effective Rate</p>
                <p className="text-2xl font-bold mt-2">{pct(estimate.selfEmploymentEffectiveRate)}</p>
                <p className="text-xs text-muted-foreground mt-1">on self-employment income</p>
              </div>
              <div className="bg-card border border-border rounded-xl p-5">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Q{estimate.currentQuarter} Due</p>
                <p className="text-2xl font-bold text-primary mt-2">{fmt((estimate.quarterlyOwed[estimate.currentQuarter]?.federal ?? 0) + (estimate.quarterlyOwed[estimate.currentQuarter]?.state ?? 0))}</p>
                <p className="text-xs text-muted-foreground mt-1">Due {estimate.quarterlyOwed[estimate.currentQuarter]?.dueDate}</p>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 bg-muted rounded-lg p-1 flex-wrap">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${tab === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* ---- OVERVIEW TAB ---- */}
          {tab === "overview" && estimate && !estimate.error && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Income & Deduction Waterfall */}
              <SectionCard title="Income → Taxable Income" icon={<TrendingDown className="w-4 h-4 text-muted-foreground" />}>
                <div className="space-y-0.5">
                  <Row label="Gross Business Income" value={fmt(estimate.totalNetProfit)} />
                  <Row label="Spouse W-2 Income" value={fmt(estimate.spouseW2)} />
                  {estimate.manualIncome > 0 && <Row label="Other 1099 Income" value={fmt(estimate.manualIncome)} />}
                  <Row label="Gross Combined Income" value={fmt(estimate.grossIncome)} bold />
                  <Divider />
                  <Row label="½ SE Tax Deduction" value={`−${fmt(estimate.halfSETax)}`} highlight="text-green-500" />
                  {estimate.healthInsuranceDeduction > 0 && <Row label="Health Insurance" value={`−${fmt(estimate.healthInsuranceDeduction)}`} highlight="text-green-500" />}
                  {estimate.sepIra > 0 && <Row label="SEP-IRA / Solo 401k" value={`−${fmt(estimate.sepIra)}`} highlight="text-green-500" />}
                  {estimate.homeOfficeDeduction > 0 && <Row label="Home Office" value={`−${fmt(estimate.homeOfficeDeduction)}`} highlight="text-green-500" />}
                  {estimate.manualDeductions > 0 && <Row label="Other Deductions" value={`−${fmt(estimate.manualDeductions)}`} highlight="text-green-500" />}
                  <Row label="Adjusted Gross Income (AGI)" value={fmt(estimate.agi)} bold />
                  <Divider />
                  <Row label={`Standard Deduction (MFJ ${year})`} value={`−${fmt(estimate.deductionUsed)}`} highlight="text-green-500" />
                  {estimate.qbiDeduction > 0 && <Row label="QBI Deduction (20%)" value={`−${fmt(estimate.qbiDeduction)}`} highlight="text-green-500" sub="Qualified Business Income" />}
                  <Divider />
                  <Row label="Federal Taxable Income" value={fmt(estimate.taxableIncome)} bold />
                </div>
              </SectionCard>

              {/* Tax Breakdown */}
              <SectionCard title="Tax Breakdown" icon={<DollarSign className="w-4 h-4 text-muted-foreground" />}>
                <div className="space-y-0.5">
                  <Row label="SE Tax (15.3% × 92.35%)" value={fmt(estimate.seTax)} sub="Social Security + Medicare" />
                  <Row label="Federal Income Tax" value={fmt(estimate.federalIncomeTax)} />
                  <Row label="Total Federal Tax" value={fmt(estimate.totalFederalTax)} bold />
                  <Divider />
                  <Row label={`Michigan (${pct(estimate.stateRate)} flat)`} value={fmt(estimate.stateTax)} />
                  <Divider />
                  <Row label="Total Tax Liability" value={fmt(estimate.totalTaxDue)} bold />
                  <Row label="Effective Rate (combined)" value={pct(estimate.effectiveRate)} />
                  <Row label="SE Effective Rate" value={pct(estimate.selfEmploymentEffectiveRate)} sub="on business income only" />
                  <Divider />
                  <Row label="Federal Paid YTD" value={fmt(estimate.federalPaid)} highlight="text-green-500" />
                  <Row label="Michigan Paid YTD" value={fmt(estimate.statePaid)} highlight="text-green-500" />
                  <Row label="Balance Still Owed" value={fmt(estimate.totalBalance)} bold highlight={estimate.totalBalance > 0 ? "text-amber-400" : "text-green-500"} />
                  <Divider />
                  <div className="pt-1 space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Safe Harbor (110% of prior year)</p>
                    <Row label="Federal safe harbor" value={fmt(estimate.safeHarborFederal)} />
                    <Row label="Michigan safe harbor" value={fmt(estimate.safeHarborState)} />
                  </div>
                </div>
              </SectionCard>

              {/* Entity chart */}
              {estimate.entityBreakdown.filter((e) => e.netProfit > 0).length > 0 && (
                <div className="lg:col-span-2">
                  <SectionCard title="Net Profit by Entity (YTD)" icon={<Building2 className="w-4 h-4 text-muted-foreground" />}>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={estimate.entityBreakdown.filter((e) => e.revenue > 0 || e.netProfit > 0)} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis dataKey="entityName" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(v: number, n: string) => [fmt(v), n === "netProfit" ? "Net Profit" : n === "revenue" ? "Revenue" : "Deductible Exp."]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                        <Bar dataKey="revenue" name="revenue" fill="hsl(142 71% 45%)" radius={[4,4,0,0]} opacity={0.5} />
                        <Bar dataKey="netProfit" name="netProfit" radius={[4,4,0,0]}>
                          {estimate.entityBreakdown.map((e) => <Cell key={e.entityId} fill={e.entityColor} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </SectionCard>
                </div>
              )}

              {/* Quarterly Timeline mini */}
              <div className="lg:col-span-2">
                <SectionCard title="Quarterly Payment Timeline" icon={<Receipt className="w-4 h-4 text-muted-foreground" />}>
                  <QuarterlyTimeline estimate={estimate} payments={payments} onAddPayment={(q, j) => setPaymentModal({ q, j })} />
                </SectionCard>
              </div>

              {/* Bracket Position */}
              {bracketPos && (
                <div className="lg:col-span-2">
                  <SectionCard title="Tax Bracket Position & Roth Conversion Opportunity" icon={<TrendingUp className="w-4 h-4 text-muted-foreground" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                      <div className="bg-background rounded-xl p-4 border border-border">
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Taxable Income</p>
                        <p className="text-xl font-bold">{fmt(bracketPos.taxableIncome as number)}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">AGI: {fmt(bracketPos.agi as number)}</p>
                      </div>
                      <div className="bg-background rounded-xl p-4 border border-border">
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Current Bracket</p>
                        <p className="text-xl font-bold text-amber-400">{(bracketPos.currentBracketRate as number)}%</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {bracketPos.currentBracketMax ? `up to ${fmt(bracketPos.currentBracketMax as number)}` : "top bracket"}
                        </p>
                      </div>
                      <div className="bg-background rounded-xl p-4 border border-border">
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Roth Conversion Room</p>
                        {bracketPos.rothConversionOpportunity ? (
                          <>
                            <p className="text-xl font-bold text-green-500">{fmt(bracketPos.rothConversionOpportunity as number)}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">before hitting {bracketPos.nextBracketRate as number}% bracket</p>
                          </>
                        ) : (
                          <p className="text-sm text-muted-foreground">Top bracket or no room</p>
                        )}
                      </div>
                    </div>
                    {/* Bracket ladder */}
                    <div className="space-y-1.5">
                      {((bracketPos.bracketDetails as Array<{ rate: number; min: number; max: number | null; isCurrent: boolean; isPassed: boolean; taxInBracket: number }>) ?? []).map((b) => (
                        <div key={b.rate} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${b.isCurrent ? "bg-amber-500/10 border border-amber-500/30" : b.isPassed ? "bg-green-500/5" : "bg-muted/20"}`}>
                          <span className={`font-semibold w-8 flex-shrink-0 ${b.isCurrent ? "text-amber-400" : b.isPassed ? "text-green-500" : "text-muted-foreground"}`}>{b.rate}%</span>
                          <span className="text-xs text-muted-foreground flex-1">{fmt(b.min)} – {b.max ? fmt(b.max) : "∞"}</span>
                          {b.isCurrent && <span className="text-xs bg-amber-500/15 text-amber-400 px-2 py-0.5 rounded-full">You are here</span>}
                          {b.isPassed && !b.isCurrent && <span className="text-xs text-green-500/60">{fmt(b.taxInBracket)} paid</span>}
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* SEP-IRA Max */}
              {sepIraData && (
                <div className="lg:col-span-2">
                  <SectionCard title={`SEP-IRA Max Contribution (${year})`} icon={<DollarSign className="w-4 h-4 text-muted-foreground" />}>
                    <div className="flex items-center justify-between mb-4 p-4 bg-green-500/5 border border-green-500/20 rounded-xl">
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Max SEP-IRA</p>
                        <p className="text-2xl font-bold text-green-500">{fmt(sepIraData.totalMaxSEPContribution as number)}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">across all entities · cap: {fmt(sepIraData.sepIraLimit as number)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Net SE Income</p>
                        <p className="text-lg font-semibold">{fmt(sepIraData.totalNetSEIncome as number)}</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {((sepIraData.entityBreakdown as Array<{ entityName: string; entityColor: string; netProfit: number; netSEIncome: number; maxSEPContribution: number; note: string }>) ?? []).map((e) => (
                        <div key={e.entityName} className="flex items-center gap-3 py-2.5 border-b border-border last:border-0">
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: e.entityColor }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{e.entityName}</p>
                            <p className="text-xs text-muted-foreground">{e.note}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-green-500">{fmt(e.maxSEPContribution)}</p>
                            <p className="text-xs text-muted-foreground">from {fmt(e.netProfit)} profit</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                </div>
              )}
            </div>
          )}

          {estimate?.error === "no_profile" && tab === "overview" && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-sm text-amber-400">
              Set up your tax profile to see your estimate.
            </div>
          )}

          {/* ---- PROFILE TAB ---- */}
          {tab === "profile" && (
            <SectionCard title="Tax Profile" icon={<Receipt className="w-4 h-4 text-muted-foreground" />}>
              <ProfileForm initial={profile} year={year} onSave={saveProfile} onCancel={() => setTab("overview")} saving={saving} />
            </SectionCard>
          )}

          {/* ---- ENTITIES TAB ---- */}
          {tab === "entities" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Configure how each entity is taxed. This affects SE tax and QBI deduction calculations.</p>
              {entityConfigs.map((ec) => (
                <EntityConfigRow key={ec.entityId} ec={ec} onSave={(data) => saveEntityConfig(ec.entityId, data)} />
              ))}
            </div>
          )}

          {/* ---- DEDUCTIONS TAB ---- */}
          {tab === "deductions" && (
            <div className="space-y-6">
              {/* Auto-imported from transactions */}
              {estimate && (
                <SectionCard title="Auto-imported from Transactions & Mileage" icon={<CheckCircle className="w-4 h-4 text-green-500" />}>
                  <div className="space-y-0.5">
                    {estimate.entityBreakdown.filter((e) => e.deductibleExpenses > 0 || e.mileageDeduction > 0).map((e) => (
                      <div key={e.entityId}>
                        <div className="flex items-center gap-2 py-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: e.entityColor }} />
                          <span className="text-sm font-medium">{e.entityName}</span>
                        </div>
                        {e.deductibleExpenses > 0 && <Row label="Tagged deductible transactions" value={fmt(e.deductibleExpenses)} />}
                        {e.mileageDeduction > 0 && <Row label="Mileage deduction" value={fmt(e.mileageDeduction)} />}
                      </div>
                    ))}
                    {estimate.halfSETax > 0 && <><Divider /><Row label="½ SE Tax (auto-calculated)" value={fmt(estimate.halfSETax)} /></>}
                    {estimate.healthInsuranceDeduction > 0 && <Row label="Health Insurance" value={fmt(estimate.healthInsuranceDeduction)} />}
                    {estimate.sepIra > 0 && <Row label="SEP-IRA / Solo 401k" value={fmt(estimate.sepIra)} />}
                    {estimate.homeOfficeDeduction > 0 && <Row label="Home Office" value={fmt(estimate.homeOfficeDeduction)} />}
                  </div>
                </SectionCard>
              )}

              {/* Manual adjustments */}
              <SectionCard title="Manual Adjustments" icon={<Plus className="w-4 h-4 text-muted-foreground" />}>
                <div className="space-y-3">
                  {showAddAdj && (
                    <div className="bg-muted/30 rounded-xl p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">Type</label>
                          <select value={adjForm.itemType} onChange={(e) => setAdjForm((p) => ({ ...p, itemType: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                            <option value="deduction">Deduction</option>
                            <option value="income">Income</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">Category</label>
                          <select value={adjForm.category} onChange={(e) => setAdjForm((p) => ({ ...p, category: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                            {adjForm.itemType === "deduction"
                              ? ["Health Insurance", "Retirement Contribution", "Home Office", "Business Meals (50%)", "Professional Fees", "Other Deduction"].map((c) => <option key={c}>{c}</option>)
                              : ["Other 1099 Income", "K-1 Income", "Rental Income", "Other Income"].map((c) => <option key={c}>{c}</option>)
                            }
                          </select>
                        </div>
                        <div className="space-y-1 col-span-2">
                          <label className="text-xs text-muted-foreground">Description</label>
                          <input type="text" value={adjForm.description} onChange={(e) => setAdjForm((p) => ({ ...p, description: e.target.value }))} placeholder="Describe this item..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" autoFocus />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">Amount</label>
                          <input type="number" value={adjForm.amount} onChange={(e) => setAdjForm((p) => ({ ...p, amount: e.target.value }))} placeholder="0.00" step="0.01" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-muted-foreground">Applies to</label>
                          <select value={adjForm.appliesTo} onChange={(e) => setAdjForm((p) => ({ ...p, appliesTo: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                            <option value="both">Both Federal + State</option>
                            <option value="federal">Federal only</option>
                            <option value="state">State only</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setShowAddAdj(false)} className="flex-1 py-1.5 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Cancel</button>
                        <button onClick={addAdjustment} disabled={!adjForm.description || !adjForm.amount} className="flex-1 py-1.5 text-sm rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity">Add</button>
                      </div>
                    </div>
                  )}
                  {adjustments.length === 0 && !showAddAdj && (
                    <p className="text-sm text-muted-foreground text-center py-4">No manual adjustments. Add items like additional 1099 income, K-1 income, or deductions not in your transactions.</p>
                  )}
                  {adjustments.map((adj) => (
                    <div key={adj.id} className="flex items-center gap-3 group">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${adj.itemType === "income" ? "bg-green-500" : "bg-blue-500"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{adj.description}</p>
                        <p className="text-xs text-muted-foreground">{adj.category}{adj.entityName ? ` · ${adj.entityName}` : ""}</p>
                      </div>
                      <span className={`text-sm font-semibold tabular-nums ${adj.itemType === "income" ? "text-green-500" : "text-blue-400"}`}>
                        {adj.itemType === "deduction" ? "−" : "+"}{fmt(parseFloat(adj.amount))}
                      </span>
                      <button onClick={() => deleteAdjustment(adj.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {!showAddAdj && (
                    <button onClick={() => setShowAddAdj(true)} className="w-full py-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors flex items-center justify-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" />Add manual adjustment
                    </button>
                  )}
                </div>
              </SectionCard>
            </div>
          )}

          {/* ---- TAX FUND TAB ---- */}
          {tab === "taxfund" && (
            <TaxFundTab estimate={estimate} payments={payments} strategies={strategies} strategiesLoading={strategiesLoading} year={year} />
          )}

          {/* ---- PAYMENTS TAB ---- */}
          {tab === "payments" && estimate && (
            <div className="space-y-6">
              <QuarterlyTimeline estimate={estimate} payments={payments} onAddPayment={(q, j) => setPaymentModal({ q, j })} />

              {/* Payment history */}
              {payments.length > 0 && (
                <SectionCard title="Payment History" icon={<Receipt className="w-4 h-4 text-muted-foreground" />}>
                  <div className="divide-y divide-border">
                    {payments.map((p) => (
                      <div key={p.id} className="flex items-center gap-3 py-3 group">
                        <div className="flex-1">
                          <p className="text-sm font-medium">Q{p.quarter} {p.jurisdiction === "federal" ? "Federal (IRS)" : "Michigan"}</p>
                          <p className="text-xs text-muted-foreground">{p.paymentDate}{p.notes ? ` · ${p.notes}` : ""}</p>
                        </div>
                        <span className="font-bold text-sm tabular-nums text-green-500">{fmt(parseFloat(p.amountPaid))}</span>
                        <button onClick={() => deletePayment(p.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="flex justify-between pt-3">
                      <span className="text-sm font-semibold">Total Paid</span>
                      <span className="text-sm font-bold text-green-500 tabular-nums">{fmt(payments.reduce((s, p) => s + parseFloat(p.amountPaid), 0))}</span>
                    </div>
                  </div>
                </SectionCard>
              )}
            </div>
          )}
        </>
      )}

      {/* Payment Modal */}
      {paymentModal && (
        <AddPaymentModal
          year={year}
          defaultQ={paymentModal.q}
          defaultJ={paymentModal.j}
          onSave={logPayment}
          onClose={() => setPaymentModal(null)}
        />
      )}
    </div>
  );
}

// ---- Tax Fund Tab ----
type StrategyData = {
  id: string; title: string; category: string; priority: string;
  potentialSavings: number | null; complexity: string;
  summary: string; details: string[]; implications: string[]; actionSteps: string[];
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  high: { label: "High Impact", color: "text-red-400 bg-red-500/10 border-red-500/30", icon: <Zap className="w-3 h-3" /> },
  medium: { label: "Medium Impact", color: "text-amber-400 bg-amber-500/10 border-amber-500/30", icon: <Star className="w-3 h-3" /> },
  low: { label: "Lower Priority", color: "text-blue-400 bg-blue-500/10 border-blue-500/30", icon: <Lightbulb className="w-3 h-3" /> },
};

const CATEGORY_ICON: Record<string, React.ReactNode> = {
  structure: <Building2 className="w-4 h-4" />,
  retirement: <PiggyBank className="w-4 h-4" />,
  deduction: <TrendingDown className="w-4 h-4" />,
  investment: <TrendingUp className="w-4 h-4" />,
};

const COMPLEXITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: "Easy to implement", color: "text-green-500" },
  medium: { label: "Moderate effort", color: "text-amber-400" },
  high: { label: "Complex — accountant required", color: "text-red-400" },
};

function StrategyCard({ s }: { s: StrategyData }) {
  const [open, setOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<"details" | "implications" | "steps">("details");
  const pc = PRIORITY_CONFIG[s.priority] ?? PRIORITY_CONFIG.medium;
  const cc = COMPLEXITY_CONFIG[s.complexity] ?? COMPLEXITY_CONFIG.medium;

  return (
    <div className={`bg-card border rounded-xl overflow-hidden transition-all ${open ? "border-primary/40" : "border-border"}`}>
      <button onClick={() => setOpen((v) => !v)} className="w-full text-left p-5 hover:bg-muted/20 transition-colors">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-muted-foreground">{CATEGORY_ICON[s.category] ?? <Receipt className="w-4 h-4" />}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${pc.color}`}>
                {pc.icon}{pc.label}
              </span>
              <span className={`text-xs ${cc.color}`}>{cc.label}</span>
            </div>
            <p className="font-semibold text-sm leading-snug">{s.title}</p>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed line-clamp-2">{s.summary}</p>
          </div>
          <div className="text-right flex-shrink-0 ml-2">
            {s.potentialSavings != null ? (
              <>
                <p className="text-xs text-muted-foreground">Est. savings</p>
                <p className="text-lg font-bold text-green-500 tabular-nums">{fmt(s.potentialSavings)}/yr</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground italic">Long-term<br />benefit</p>
            )}
          </div>
          {open ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" /> : <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-border">
          {/* Full summary */}
          <div className="px-5 py-4 bg-muted/10">
            <p className="text-sm leading-relaxed text-muted-foreground">{s.summary}</p>
          </div>
          {/* Detail tabs */}
          <div className="px-5 pt-3 flex gap-1">
            {(["details", "implications", "steps"] as const).map((dt) => (
              <button key={dt} onClick={() => setDetailTab(dt)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${detailTab === dt ? "bg-background text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}>
                {dt === "details" ? "📊 Numbers" : dt === "implications" ? "⚠️ Implications" : "✅ Action Steps"}
              </button>
            ))}
          </div>
          <div className="px-5 pb-5 pt-3 space-y-1.5">
            {detailTab === "details" && s.details.map((d, i) => (
              <div key={i} className="flex gap-2 text-sm">
                <span className="text-muted-foreground flex-shrink-0 mt-0.5">→</span>
                <span>{d}</span>
              </div>
            ))}
            {detailTab === "implications" && s.implications.map((imp, i) => (
              <div key={i} className="flex gap-2 text-sm">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                <span className="text-muted-foreground">{imp}</span>
              </div>
            ))}
            {detailTab === "steps" && s.actionSteps.map((step, i) => (
              <div key={i} className="flex gap-2.5 text-sm">
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function daysUntil(dateStr: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  return Math.ceil((target.getTime() - today.getTime()) / 86400000);
}

function CountdownCard({ label, dateStr, amountOwed, amountPaid, isCurrent }: {
  label: string; dateStr: string; amountOwed: number; amountPaid: number; isCurrent: boolean;
}) {
  const days = daysUntil(dateStr);
  const isPast = days < 0;
  const isUrgent = !isPast && days <= 14;
  const isWarning = !isPast && days <= 45;
  const balance = Math.max(0, amountOwed - amountPaid);
  const paid = amountPaid >= amountOwed && amountOwed > 0;

  let borderClass = "border-border";
  let daysColor = "text-muted-foreground";
  if (paid) { borderClass = "border-green-500/40 bg-green-500/5"; daysColor = "text-green-500"; }
  else if (isPast && balance > 0) { borderClass = "border-red-500/40 bg-red-500/5"; daysColor = "text-red-400"; }
  else if (isUrgent) { borderClass = "border-red-500/30 bg-red-500/5"; daysColor = "text-red-400"; }
  else if (isWarning) { borderClass = "border-amber-500/30 bg-amber-500/5"; daysColor = "text-amber-400"; }
  else if (isCurrent) { borderClass = "border-primary/40 bg-primary/5"; daysColor = "text-primary"; }

  return (
    <div className={`rounded-xl border p-4 space-y-2 flex-shrink-0 w-52 ${borderClass}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
        {isCurrent && !paid && <span className="text-xs bg-primary/15 text-primary px-1.5 py-0.5 rounded-full font-medium">Current</span>}
        {paid && <CheckCircle className="w-4 h-4 text-green-500" />}
      </div>
      <div className={`text-2xl font-bold tabular-nums ${daysColor}`}>
        {paid ? "✓ Paid" : isPast ? `${Math.abs(days)}d overdue` : `${days}d`}
      </div>
      {!paid && <p className="text-xs text-muted-foreground">Due {dateStr}</p>}
      <div className="border-t border-border pt-2 space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">Owed</span>
          <span className="font-medium">{fmt(amountOwed)}</span>
        </div>
        {amountPaid > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Paid</span>
            <span className="text-green-500 font-medium">{fmt(amountPaid)}</span>
          </div>
        )}
        {balance > 0 && (
          <div className="flex justify-between text-xs font-semibold">
            <span>Balance</span>
            <span className={isUrgent || isPast ? "text-red-400" : "text-amber-400"}>{fmt(balance)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function TaxFundTab({ estimate, payments, strategies, strategiesLoading, year }: {
  estimate: TaxEstimate | null;
  payments: QuarterlyPayment[];
  strategies: Record<string, unknown> | null;
  strategiesLoading: boolean;
  year: number;
}) {
  const [reserve, setReserve] = useState(() => {
    const v = localStorage.getItem(`tax_reserve_${year}`);
    return v ? parseFloat(v) : 0;
  });
  const [editingReserve, setEditingReserve] = useState(false);
  const [reserveDraft, setReserveDraft] = useState("0");

  const saveReserve = () => {
    const v = parseFloat(reserveDraft) || 0;
    setReserve(v);
    localStorage.setItem(`tax_reserve_${year}`, String(v));
    setEditingReserve(false);
  };

  const startEditReserve = () => { setReserveDraft(String(reserve)); setEditingReserve(true); };

  const today = new Date().toISOString().slice(0, 10);
  const totalPaid = payments.reduce((s, p) => s + parseFloat(p.amountPaid), 0);
  const totalOwed = estimate?.totalTaxDue ?? 0;
  const totalBalance = Math.max(0, totalOwed - totalPaid);
  const reservePct = totalBalance > 0 ? Math.min(100, (reserve / totalBalance) * 100) : 100;
  const shortfall = Math.max(0, totalBalance - reserve);

  // Find next upcoming due date
  const nextDue = estimate ? Object.entries(estimate.quarterlyOwed)
    .map(([q, info]) => ({ q: parseInt(q), ...info }))
    .filter((d) => d.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] : null;

  const annualFilingDate = `${year + 1}-04-15`;
  const daysToAnnual = daysUntil(annualFilingDate);

  const strategyList = (strategies?.strategies ?? []) as StrategyData[];
  const totalPotentialSavings = (strategies?.totalPotentialSavings as number) ?? 0;

  return (
    <div className="space-y-8">
      {/* ---- Due Date Countdown ---- */}
      <SectionCard title="Tax Due Date Countdown" icon={<Clock className="w-4 h-4 text-muted-foreground" />}>
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-3" style={{ minWidth: "max-content" }}>
            {estimate ? [1, 2, 3, 4].map((q) => {
              const info = estimate.quarterlyOwed[q];
              const fedPaid = estimate.paymentsByQuarter[`federal_${q}`] ?? 0;
              const statePaid = estimate.paymentsByQuarter[`state_${q}`] ?? 0;
              return (
                <CountdownCard
                  key={q}
                  label={`Q${q} Estimated`}
                  dateStr={info.dueDate}
                  amountOwed={info.federal + info.state}
                  amountPaid={fedPaid + statePaid}
                  isCurrent={q === estimate.currentQuarter}
                />
              );
            }) : <p className="text-sm text-muted-foreground">Set up your tax profile to see due dates.</p>}
            {/* Annual filing */}
            <div className={`rounded-xl border p-4 space-y-2 flex-shrink-0 w-52 ${daysToAnnual < 30 && daysToAnnual >= 0 ? "border-amber-500/30 bg-amber-500/5" : daysToAnnual < 0 ? "border-green-500/30 bg-green-500/5" : "border-border"}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Annual Filing</span>
                {daysToAnnual < 0 && <CheckCircle className="w-4 h-4 text-green-500" />}
              </div>
              <div className={`text-2xl font-bold tabular-nums ${daysToAnnual < 0 ? "text-green-500" : daysToAnnual < 30 ? "text-amber-400" : "text-muted-foreground"}`}>
                {daysToAnnual < 0 ? "Filed" : `${daysToAnnual}d`}
              </div>
              <p className="text-xs text-muted-foreground">Due {annualFilingDate}</p>
              <div className="border-t border-border pt-2">
                <p className="text-xs text-muted-foreground">Form 1040 + all schedules</p>
                <p className="text-xs text-muted-foreground">Oct 15 with extension</p>
              </div>
            </div>
          </div>
        </div>
        {nextDue && (
          <div className={`mt-4 rounded-xl p-3 flex items-center gap-3 ${daysUntil(nextDue.dueDate) <= 14 ? "bg-red-500/10 border border-red-500/20" : daysUntil(nextDue.dueDate) <= 45 ? "bg-amber-500/10 border border-amber-500/20" : "bg-muted/30 border border-border"}`}>
            <Clock className={`w-4 h-4 flex-shrink-0 ${daysUntil(nextDue.dueDate) <= 14 ? "text-red-400" : daysUntil(nextDue.dueDate) <= 45 ? "text-amber-400" : "text-muted-foreground"}`} />
            <div>
              <p className="text-sm font-medium">
                Next payment: Q{nextDue.q} — {fmt(Math.max(0, (nextDue.federal + nextDue.state) - ((estimate?.paymentsByQuarter[`federal_${nextDue.q}`] ?? 0) + (estimate?.paymentsByQuarter[`state_${nextDue.q}`] ?? 0))))} due in {daysUntil(nextDue.dueDate)} days ({nextDue.dueDate})
              </p>
              {daysUntil(nextDue.dueDate) <= 14 && <p className="text-xs text-red-400 mt-0.5">Pay via IRS EFTPS and Michigan Treasury e-Services to avoid underpayment penalties</p>}
            </div>
          </div>
        )}
      </SectionCard>

      {/* ---- Tax Reserve Tracker ---- */}
      <SectionCard title="Tax Reserve Tracker" icon={<Shield className="w-4 h-4 text-muted-foreground" />}>
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-background rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Tax Owed</p>
              <p className="text-xl font-bold text-red-400">{fmt(totalOwed)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Federal + Michigan</p>
            </div>
            <div className="bg-background rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Already Paid</p>
              <p className="text-xl font-bold text-green-500">{fmt(totalPaid)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Quarterly payments logged</p>
            </div>
            <div className="bg-background rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Still Owed</p>
              <p className={`text-xl font-bold ${totalBalance > 0 ? "text-amber-400" : "text-green-500"}`}>{fmt(totalBalance)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Remaining balance</p>
            </div>
          </div>

          {/* Reserve input */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Amount Set Aside in Your Tax Fund</p>
                <p className="text-xs text-muted-foreground mt-0.5">Enter the amount sitting in your dedicated tax savings account</p>
              </div>
              {!editingReserve ? (
                <button onClick={startEditReserve} className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                  <Pencil className="w-3 h-3" />Update
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number" autoFocus value={reserveDraft}
                    onChange={(e) => setReserveDraft(e.target.value)}
                    className="w-32 bg-background border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    onKeyDown={(e) => { if (e.key === "Enter") saveReserve(); if (e.key === "Escape") setEditingReserve(false); }}
                  />
                  <button onClick={saveReserve} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90">Save</button>
                  <button onClick={() => setEditingReserve(false)} className="px-2 py-1.5 rounded-lg border border-border text-xs hover:bg-muted">×</button>
                </div>
              )}
            </div>

            {!editingReserve && (
              <>
                <div className="flex items-end gap-3">
                  <p className="text-3xl font-bold tabular-nums">{fmt(reserve)}</p>
                  <p className={`text-sm font-medium mb-1 ${reservePct >= 100 ? "text-green-500" : reservePct >= 75 ? "text-amber-400" : "text-red-400"}`}>
                    {reservePct.toFixed(0)}% funded
                  </p>
                </div>
                {/* Progress bar */}
                <div className="relative h-3 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${reservePct >= 100 ? "bg-green-500" : reservePct >= 75 ? "bg-amber-400" : "bg-red-500"}`}
                    style={{ width: `${Math.min(100, reservePct)}%` }}
                  />
                </div>
                {shortfall > 0 ? (
                  <div className="flex items-start gap-2 text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">You need {fmt(shortfall)} more to fully cover remaining taxes</p>
                      {nextDue && <p className="text-xs text-muted-foreground mt-0.5">
                        Next payment of {fmt(Math.max(0, (nextDue.federal + nextDue.state) - ((estimate?.paymentsByQuarter[`federal_${nextDue.q}`] ?? 0) + (estimate?.paymentsByQuarter[`state_${nextDue.q}`] ?? 0))))} is due in {daysUntil(nextDue.dueDate)} days
                      </p>}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-green-500">
                    <CheckCircle className="w-4 h-4" />
                    <p>Your reserve fully covers your remaining tax balance</p>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  💡 Rule of thumb: Keep {fmt(Math.max(totalBalance, (estimate?.quarterlyOwed[estimate.currentQuarter]?.federal ?? 0) + (estimate?.quarterlyOwed[estimate.currentQuarter]?.state ?? 0)))} in a separate high-yield savings account (HYSA) earmarked only for taxes.
                </p>
              </>
            )}
          </div>
        </div>
      </SectionCard>

      {/* ---- Tax Strategy Recommendations ---- */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400" />
              Personalized Tax Strategies
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Computed from your actual income, entities, and tax profile · {year} tax year
            </p>
          </div>
          {totalPotentialSavings > 0 && (
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Total est. savings</p>
              <p className="text-xl font-bold text-green-500">{fmt(totalPotentialSavings)}/yr</p>
              <p className="text-xs text-muted-foreground">across all strategies</p>
            </div>
          )}
        </div>

        {strategiesLoading && (
          <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground text-sm">
            Computing your personalized strategies…
          </div>
        )}

        {!strategiesLoading && strategies?.error === "no_profile" && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-sm text-amber-400">
            Set up your tax profile first to generate personalized strategy recommendations.
          </div>
        )}

        {!strategiesLoading && strategies && !strategies.error && strategyList.length === 0 && (
          <div className="bg-card border border-border rounded-xl p-6 text-center text-sm text-muted-foreground">
            No strategies generated yet — make sure you have transactions imported and a tax profile configured.
          </div>
        )}

        {!strategiesLoading && strategyList.length > 0 && (
          <>
            {/* Snapshot stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {[
                { label: "Your AGI (est.)", value: fmt(strategies?.agi as number ?? 0), sub: "Adjusted Gross Income" },
                { label: "SE Income", value: fmt(strategies?.totalSEIncome as number ?? 0), sub: "from entities (YTD)" },
                { label: "Effective Rate", value: pct(strategies?.effectiveRate as number ?? 0), sub: "combined fed + state" },
                { label: "Marginal Rate", value: `${strategies?.marginalRate as number ?? 0}%`, sub: "federal bracket" },
              ].map((s) => (
                <div key={s.label} className="bg-card border border-border rounded-xl p-3">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-lg font-bold mt-0.5">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.sub}</p>
                </div>
              ))}
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/20 rounded-lg px-3 py-2 mb-4">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <p>These are general strategies based on your financial data. All decisions should be reviewed with your accountant (Canopy portal) before implementation. Savings estimates are illustrative based on your current income levels.</p>
            </div>

            <div className="space-y-3">
              {strategyList.map((s) => <StrategyCard key={s.id} s={s} />)}
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <ExternalLink className="w-3 h-3" />
              <span>Reference: IRS Publication 535 (Business Expenses) · Pub 560 (Retirement Plans for Small Businesses) · IRC §280A (Augusta Rule)</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---- Entity Config Row ----
function EntityConfigRow({ ec, onSave }: { ec: EntityConfig; onSave: (data: Record<string, unknown>) => void }) {
  const [open, setOpen] = useState(false);
  const [structure, setStructure] = useState(ec.config?.businessStructure ?? "sole_prop");
  const [salary, setSalary] = useState(ec.config?.scorporationSalary ?? "0");
  const [qbi, setQbi] = useState(ec.config?.isQbiEligible ?? true);

  const handleSave = () => {
    onSave({ businessStructure: structure, scorporationSalary: salary, isQbiEligible: qbi });
    setOpen(false);
  };

  const structureLabel: Record<string, string> = {
    sole_prop: "Sole Prop / Schedule C",
    s_corp: "S-Corporation",
    partnership: "Partnership",
    c_corp: "C-Corporation",
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-muted/20 transition-colors">
        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: ec.entityColor }} />
        <span className="font-medium text-sm flex-1">{ec.entityName}</span>
        <span className="text-xs text-muted-foreground">{structureLabel[ec.config?.businessStructure ?? "sole_prop"] ?? "Not configured"}</span>
        {open ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-border pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Business Structure</label>
              <select value={structure} onChange={(e) => setStructure(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
                <option value="sole_prop">Sole Proprietor / Single-Member LLC (Schedule C)</option>
                <option value="s_corp">S-Corporation (salary + distributions)</option>
                <option value="partnership">Partnership / Multi-Member LLC</option>
                <option value="c_corp">C-Corporation (not pass-through)</option>
              </select>
              {structure === "sole_prop" && <p className="text-xs text-muted-foreground">Full net profit subject to SE tax (15.3%)</p>}
              {structure === "s_corp" && <p className="text-xs text-muted-foreground">Only officer salary is subject to SE tax; distributions are not</p>}
            </div>
            {structure === "s_corp" && (
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Officer W-2 Salary (annual)</label>
                <input type="number" value={salary} onChange={(e) => setSalary(e.target.value)} step="1000" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                <p className="text-xs text-muted-foreground">Must be "reasonable compensation" for services rendered</p>
              </div>
            )}
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input type="checkbox" checked={qbi} onChange={(e) => setQbi(e.target.checked)} className="rounded" />
                Eligible for 20% QBI Deduction
              </label>
              <a href="https://www.irs.gov/newsroom/qualified-business-income-deduction" target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">Learn more</a>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setOpen(false)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
            <button onClick={handleSave} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">Save</button>
          </div>
        </div>
      )}
    </div>
  );
}
