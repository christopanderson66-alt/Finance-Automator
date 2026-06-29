import { useState, useEffect, useCallback, useRef } from "react";
import {
  Building2, Wrench, CreditCard, TrendingDown, Plus, Trash2,
  Pencil, X, AlertTriangle, CheckCircle, ChevronDown, ChevronRight,
  Calculator, FileText, Star, Save,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const CY = new Date().getFullYear();

function fmt(n: number, decimals = 0) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: decimals }).format(n);
}
function pct(n: number) { return `${(n * 100).toFixed(2)}%`; }

type Entity = { id: number; name: string; color: string };
type Asset = {
  id: number; entityId: number; assetName: string; assetType: string;
  costBasis: string; placedInServiceDate: string; depreciationMethod: string;
  usefulLifeYears: string | null; section179Amount: string; bonusDepreciationPct: string;
  disposalDate: string | null; notes: string | null;
  entityName: string | null; entityColor: string | null;
  annualDeduction: number; accumulatedDepreciation: number; remainingBasis: number; fullyDepreciated: boolean;
};
type LoanWithInterest = {
  id: number; loanName: string; lenderName: string; loanType: string;
  currentBalance: string; interestRate: string; entityId: number;
  entityName: string | null; entityColor: string | null;
  interestLog: { id: number; interestPaid: string; source: string; notes: string | null } | null;
  estimatedYtdInterest: number;
};
type CreditCard = {
  id: number; entityId: number | null; cardName: string; lenderName: string;
  last4: string | null; currentBalance: string; creditLimit: string | null;
  interestRate: string; minimumPayment: string | null;
  isBusinessCard: boolean; ytdInterestPaid: string; status: string; notes: string | null;
  entityName: string | null; entityColor: string | null;
  utilizationPct: number | null; monthlyInterestCost: number; annualInterestCost: number;
};
type CreditScoreLog = {
  id: number; whose: string; score: number; bureau: string; scoreDate: string; notes: string | null; createdAt: string;
};
const BUREAUS = ["transunion", "equifax", "experian"] as const;
const BUREAU_LABELS: Record<string, string> = { transunion: "TransUnion", equifax: "Equifax", experian: "Experian" };
const SCORE_COLOR = (s: number) => s >= 800 ? "text-green-400" : s >= 740 ? "text-green-500" : s >= 670 ? "text-yellow-400" : s >= 580 ? "text-orange-400" : "text-red-400";
const SCORE_LABEL = (s: number) => s >= 800 ? "Exceptional" : s >= 740 ? "Very Good" : s >= 670 ? "Good" : s >= 580 ? "Fair" : "Poor";

const ASSET_TYPES = [
  { value: "building_commercial", label: "Commercial Building" },
  { value: "building_residential", label: "Residential Rental" },
  { value: "equipment", label: "Equipment / Machinery" },
  { value: "vehicle", label: "Vehicle" },
  { value: "improvement", label: "Leasehold Improvement" },
  { value: "other", label: "Other" },
];

const DEPRECIATION_METHODS = [
  { value: "macrs_5", label: "MACRS 5-Year (vehicles, computers, equipment)" },
  { value: "macrs_7", label: "MACRS 7-Year (equipment, furniture — most common)" },
  { value: "macrs_27_5", label: "MACRS 27.5-Year (residential rental property)" },
  { value: "macrs_39", label: "MACRS 39-Year (commercial real estate)" },
  { value: "section_179", label: "Section 179 (full expensing in year 1)" },
  { value: "bonus", label: "Bonus + MACRS (bonus depreciation + remaining via MACRS 7)" },
  { value: "straight_line", label: "Straight-Line (custom life)" },
];

const BONUS_PCT_BY_YEAR: Record<number, number> = { 2022: 1.0, 2023: 0.8, 2024: 0.6, 2025: 0.4, 2026: 0.2 };

// ── Shared ────────────────────────────────────────────────────────────────────
function Card({ title, icon, children, action }: { title: string; icon: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div className="flex items-center gap-2">{icon}<h2 className="font-semibold text-sm">{title}</h2></div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return <div className="text-center py-8 text-muted-foreground text-sm space-y-2">{icon}<p>{message}</p></div>;
}

function Pill({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full bg-muted"><span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />{label}</span>;
}

// ── Asset form ────────────────────────────────────────────────────────────────
type AssetFormData = {
  entityId: string; assetName: string; assetType: string; costBasis: string;
  placedInServiceDate: string; depreciationMethod: string; usefulLifeYears: string;
  section179Amount: string; bonusDepreciationPct: string; disposalDate: string; notes: string;
};

function AssetForm({ entities, initial, onSave, onCancel, saving, year }: {
  entities: Entity[]; initial?: Partial<AssetFormData>; year: number;
  onSave: (d: AssetFormData) => void; onCancel: () => void; saving: boolean;
}) {
  const [form, setForm] = useState<AssetFormData>({
    entityId: initial?.entityId ?? String(entities[0]?.id ?? ""),
    assetName: initial?.assetName ?? "",
    assetType: initial?.assetType ?? "equipment",
    costBasis: initial?.costBasis ?? "",
    placedInServiceDate: initial?.placedInServiceDate ?? "",
    depreciationMethod: initial?.depreciationMethod ?? "macrs_7",
    usefulLifeYears: initial?.usefulLifeYears ?? "5",
    section179Amount: initial?.section179Amount ?? "0",
    bonusDepreciationPct: initial?.bonusDepreciationPct ?? String(BONUS_PCT_BY_YEAR[year] ?? 0),
    disposalDate: initial?.disposalDate ?? "",
    notes: initial?.notes ?? "",
  });

  const f = (k: keyof AssetFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const isBuilding = form.depreciationMethod === "macrs_27_5" || form.depreciationMethod === "macrs_39";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Asset Name</label>
          <input autoFocus type="text" value={form.assetName} onChange={f("assetName")} placeholder="e.g. 2024 Ford F-150, Office HVAC, 123 Main St" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Entity / LLC</label>
          <select value={form.entityId} onChange={f("entityId")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Asset Type</label>
          <select value={form.assetType} onChange={f("assetType")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {ASSET_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Cost Basis ($)</label>
          <input type="number" value={form.costBasis} onChange={f("costBasis")} step="100" placeholder="0.00" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Placed In Service Date</label>
          <input type="date" value={form.placedInServiceDate} onChange={f("placedInServiceDate")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Depreciation Method</label>
          <select value={form.depreciationMethod} onChange={f("depreciationMethod")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {DEPRECIATION_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        {form.depreciationMethod === "straight_line" && (
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Useful Life (years)</label>
            <input type="number" value={form.usefulLifeYears} onChange={f("usefulLifeYears")} step="1" min="1" max="40" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
          </div>
        )}
        {(form.depreciationMethod === "section_179" || form.depreciationMethod === "bonus" || form.depreciationMethod === "macrs_5" || form.depreciationMethod === "macrs_7") && !isBuilding && (
          <>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Section 179 Amount ($) — immediate expense</label>
              <input type="number" value={form.section179Amount} onChange={f("section179Amount")} step="100" min="0" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
              <p className="text-xs text-muted-foreground">2025 limit: $1,220,000</p>
            </div>
            {form.depreciationMethod === "bonus" && (
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Bonus Depreciation % ({year})</label>
                <input type="number" value={form.bonusDepreciationPct} onChange={f("bonusDepreciationPct")} step="0.1" min="0" max="1" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                <p className="text-xs text-muted-foreground">2025: 40%, 2026: 20% (phasing out)</p>
              </div>
            )}
          </>
        )}
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Disposal Date (leave blank if still in service)</label>
          <input type="date" value={form.disposalDate} onChange={f("disposalDate")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Notes</label>
          <textarea value={form.notes} onChange={f("notes")} rows={2} placeholder="VIN, serial number, location, purchase details..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none" />
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
        <button onClick={() => onSave(form)} disabled={saving || !form.assetName || !form.costBasis || !form.placedInServiceDate} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
          {saving ? "Saving…" : "Save Asset"}
        </button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
type Tab = "depreciation" | "interest" | "credit-cards" | "credit";

export default function Assets() {
  const [year, setYear] = useState(CY);
  const [tab, setTab] = useState<Tab>("depreciation");
  const [entities, setEntities] = useState<Entity[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loans, setLoans] = useState<LoanWithInterest[]>([]);
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [creditScores, setCreditScores] = useState<CreditScoreLog[]>([]);
  const [creditNotes, setCreditNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(true);
  const [showAddScore, setShowAddScore] = useState(false);
  const [scoreForm, setScoreForm] = useState({ whose: "self", score: "", bureau: "transunion", scoreDate: new Date().toISOString().slice(0, 10), notes: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [editAsset, setEditAsset] = useState<Asset | null>(null);
  const [showAddCard, setShowAddCard] = useState(false);
  const [editCard, setEditCard] = useState<CreditCard | null>(null);
  const [cardForm, setCardForm] = useState({ entityId: "", cardName: "", lenderName: "", last4: "", currentBalance: "", creditLimit: "", interestRate: "", minimumPayment: "", isBusinessCard: true, ytdInterestPaid: "0", status: "active", notes: "" });
  const [interestInputs, setInterestInputs] = useState<Record<number, string>>({});
  const notesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${BASE}/api/entities`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/assets/depreciation?year=${year}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/assets/loans-with-interest?year=${year}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/assets/credit-cards`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/assets/credit-scores`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/assets/credit-notes`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([ents, deps, lns, ccs, scores, notesRes]) => {
      setEntities(Array.isArray(ents) ? ents : []);
      setAssets(Array.isArray(deps) ? deps : []);
      setLoans(Array.isArray(lns) ? lns : []);
      setCards(Array.isArray(ccs) ? ccs : []);
      setCreditScores(Array.isArray(scores) ? scores : []);
      setCreditNotes(notesRes?.notes ?? "");
      const inputs: Record<number, string> = {};
      if (Array.isArray(lns)) {
        for (const l of lns as LoanWithInterest[]) {
          if (l.interestLog) inputs[l.id] = l.interestLog.interestPaid;
        }
      }
      setInterestInputs(inputs);
      setLoading(false);
    });
  }, [year]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Depreciation
  const saveAsset = async (data: AssetFormData) => {
    setSaving(true);
    if (editAsset) {
      await fetch(`${BASE}/api/assets/depreciation/${editAsset.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      setEditAsset(null);
    } else {
      await fetch(`${BASE}/api/assets/depreciation`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      setShowAddAsset(false);
    }
    setSaving(false);
    loadAll();
  };
  const deleteAsset = async (id: number) => {
    if (!confirm("Delete this depreciation schedule?")) return;
    await fetch(`${BASE}/api/assets/depreciation/${id}`, { method: "DELETE", credentials: "include" });
    loadAll();
  };

  // Loan interest
  const saveInterest = async (loanId: number) => {
    const val = interestInputs[loanId];
    if (!val || isNaN(parseFloat(val))) return;
    await fetch(`${BASE}/api/assets/loan-interest`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loanId, taxYear: year, interestPaid: val, source: "manual" }),
    });
    loadAll();
  };

  // Credit cards
  const saveCard = async () => {
    setSaving(true);
    const payload = { ...cardForm, entityId: cardForm.entityId ? parseInt(cardForm.entityId) : null };
    if (editCard) {
      await fetch(`${BASE}/api/assets/credit-cards/${editCard.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setEditCard(null);
    } else {
      await fetch(`${BASE}/api/assets/credit-cards`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      setShowAddCard(false);
    }
    setSaving(false);
    loadAll();
  };
  const deleteCard = async (id: number) => {
    if (!confirm("Delete this credit card?")) return;
    await fetch(`${BASE}/api/assets/credit-cards/${id}`, { method: "DELETE", credentials: "include" });
    loadAll();
  };

  // Credit scores
  const addScore = async () => {
    if (!scoreForm.score || isNaN(parseInt(scoreForm.score))) return;
    setSaving(true);
    await fetch(`${BASE}/api/assets/credit-scores`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...scoreForm, score: parseInt(scoreForm.score) }),
    });
    setScoreForm({ whose: "self", score: "", bureau: "transunion", scoreDate: new Date().toISOString().slice(0, 10), notes: "" });
    setShowAddScore(false);
    setSaving(false);
    loadAll();
  };
  const deleteScore = async (id: number) => {
    await fetch(`${BASE}/api/assets/credit-scores/${id}`, { method: "DELETE", credentials: "include" });
    loadAll();
  };
  const saveNotes = async (text: string) => {
    await fetch(`${BASE}/api/assets/credit-notes`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: text }),
    });
    setNotesSaved(true);
  };
  const onNotesChange = (text: string) => {
    setCreditNotes(text);
    setNotesSaved(false);
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(() => saveNotes(text), 1500);
  };

  const openEditCard = (c: CreditCard) => {
    setCardForm({ entityId: String(c.entityId ?? ""), cardName: c.cardName, lenderName: c.lenderName, last4: c.last4 ?? "", currentBalance: c.currentBalance, creditLimit: c.creditLimit ?? "", interestRate: c.interestRate, minimumPayment: c.minimumPayment ?? "", isBusinessCard: c.isBusinessCard, ytdInterestPaid: c.ytdInterestPaid, status: c.status, notes: c.notes ?? "" });
    setEditCard(c);
    setShowAddCard(true);
  };
  const openAddCard = () => {
    setCardForm({ entityId: "", cardName: "", lenderName: "", last4: "", currentBalance: "", creditLimit: "", interestRate: "", minimumPayment: "", isBusinessCard: true, ytdInterestPaid: "0", status: "active", notes: "" });
    setEditCard(null);
    setShowAddCard(true);
  };

  // Totals
  const totalAnnualDepreciation = assets.filter((a) => !a.fullyDepreciated).reduce((s, a) => s + a.annualDeduction, 0);
  const totalLoanInterest = loans.reduce((s, l) => s + parseFloat(l.interestLog?.interestPaid ?? String(l.estimatedYtdInterest)), 0);
  const totalCCInterest = cards.filter((c) => c.isBusinessCard).reduce((s, c) => s + parseFloat(c.ytdInterestPaid), 0);
  const totalDeductions = totalAnnualDepreciation + totalLoanInterest + totalCCInterest;

  // Derived credit data
  const latestScores: Record<string, Record<string, CreditScoreLog>> = {};
  for (const s of creditScores) {
    if (!latestScores[s.whose]) latestScores[s.whose] = {};
    const existing = latestScores[s.whose][s.bureau];
    if (!existing || s.scoreDate > existing.scoreDate) latestScores[s.whose][s.bureau] = s;
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "depreciation", label: "Depreciation Schedules", count: assets.length },
    { id: "interest", label: "Loan Interest", count: loans.length },
    { id: "credit-cards", label: "Credit Cards", count: cards.length },
    { id: "credit", label: "Credit Scores", count: creditScores.length || undefined },
  ];

  return (
    <div className="p-8 space-y-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assets & Debt</h1>
          <p className="text-muted-foreground text-sm mt-1">Depreciation schedules · Loan interest · Credit card debt · All deductions feed automatically into Tax Estimator</p>
        </div>
        <select value={year} onChange={(e) => setYear(parseInt(e.target.value))} className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
          {[CY - 1, CY, CY + 1].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Tax Deductions</p>
          <p className="text-2xl font-bold text-green-500 mt-2">{fmt(totalDeductions)}</p>
          <p className="text-xs text-muted-foreground mt-1">Depreciation + Interest</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Depreciation ({year})</p>
          <p className="text-2xl font-bold mt-2">{fmt(totalAnnualDepreciation)}</p>
          <p className="text-xs text-muted-foreground mt-1">{assets.filter((a) => !a.fullyDepreciated).length} active assets</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Loan Interest ({year})</p>
          <p className="text-2xl font-bold mt-2">{fmt(totalLoanInterest)}</p>
          <p className="text-xs text-muted-foreground mt-1">{loans.length} loan{loans.length !== 1 ? "s" : ""}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">CC Debt Balance</p>
          <p className="text-2xl font-bold text-amber-400 mt-2">{fmt(cards.reduce((s, c) => s + parseFloat(c.currentBalance), 0))}</p>
          <p className="text-xs text-muted-foreground mt-1">{fmt(totalCCInterest)} interest deductible</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted rounded-lg p-1 flex-wrap">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${tab === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {t.label}
            {t.count !== undefined && t.count > 0 && <span className="text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* ── DEPRECIATION TAB ── */}
      {tab === "depreciation" && (
        <div className="space-y-4">
          {(showAddAsset || editAsset) && (
            <Card title={editAsset ? "Edit Asset" : "Add Depreciable Asset"} icon={<Building2 className="w-4 h-4 text-muted-foreground" />}>
              <AssetForm
                entities={entities}
                year={year}
                initial={editAsset ? {
                  entityId: String(editAsset.entityId), assetName: editAsset.assetName,
                  assetType: editAsset.assetType, costBasis: editAsset.costBasis,
                  placedInServiceDate: editAsset.placedInServiceDate,
                  depreciationMethod: editAsset.depreciationMethod,
                  usefulLifeYears: editAsset.usefulLifeYears ?? "5",
                  section179Amount: editAsset.section179Amount,
                  bonusDepreciationPct: editAsset.bonusDepreciationPct,
                  disposalDate: editAsset.disposalDate ?? "",
                  notes: editAsset.notes ?? "",
                } : undefined}
                onSave={saveAsset}
                onCancel={() => { setShowAddAsset(false); setEditAsset(null); }}
                saving={saving}
              />
            </Card>
          )}

          {!loading && assets.length === 0 && !showAddAsset && (
            <Card title="Depreciation Schedules" icon={<Building2 className="w-4 h-4 text-muted-foreground" />}>
              <div className="text-center py-10 space-y-3">
                <Building2 className="w-10 h-10 mx-auto text-muted-foreground/30" />
                <p className="font-medium">No assets yet</p>
                <p className="text-sm text-muted-foreground">Add buildings, equipment, and vehicles to automatically calculate your annual depreciation deductions (MACRS, Section 179, Bonus Depreciation).</p>
                <button onClick={() => setShowAddAsset(true)} className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
                  + Add First Asset
                </button>
              </div>
            </Card>
          )}

          {assets.length > 0 && (
            <Card
              title={`Depreciation Schedules — ${year}`}
              icon={<Building2 className="w-4 h-4 text-muted-foreground" />}
              action={!showAddAsset && !editAsset ? (
                <button onClick={() => setShowAddAsset(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity">
                  <Plus className="w-3.5 h-3.5" />Add Asset
                </button>
              ) : undefined}
            >
              <div className="space-y-3">
                {/* Header */}
                <div className="grid grid-cols-12 gap-2 text-xs text-muted-foreground px-2 pb-1 border-b border-border">
                  <span className="col-span-4">Asset</span>
                  <span className="col-span-2 text-right">Cost Basis</span>
                  <span className="col-span-2 text-right">{year} Deduction</span>
                  <span className="col-span-2 text-right">Remaining Basis</span>
                  <span className="col-span-2"></span>
                </div>
                {assets.map((a) => (
                  <div key={a.id} className={`grid grid-cols-12 gap-2 px-2 py-2 rounded-lg hover:bg-muted/30 items-center ${a.fullyDepreciated ? "opacity-50" : ""}`}>
                    <div className="col-span-4 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-medium truncate">{a.assetName}</p>
                        {a.fullyDepreciated && <span className="text-xs bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground">Fully depreciated</span>}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {a.entityColor && a.entityName && <Pill color={a.entityColor} label={a.entityName} />}
                        <span className="text-xs text-muted-foreground">{DEPRECIATION_METHODS.find((m) => m.value === a.depreciationMethod)?.label.split(" (")[0]}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">In service: {a.placedInServiceDate}</p>
                    </div>
                    <span className="col-span-2 text-right text-sm tabular-nums">{fmt(parseFloat(a.costBasis))}</span>
                    <span className={`col-span-2 text-right text-sm font-semibold tabular-nums ${a.annualDeduction > 0 ? "text-green-500" : "text-muted-foreground"}`}>
                      {a.annualDeduction > 0 ? `−${fmt(a.annualDeduction)}` : "—"}
                    </span>
                    <div className="col-span-2 text-right">
                      <span className="text-sm tabular-nums">{fmt(a.remainingBasis)}</span>
                      <div className="mt-1 h-1 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.round((a.accumulatedDepreciation / parseFloat(a.costBasis)) * 100)}%` }} />
                      </div>
                    </div>
                    <div className="col-span-2 flex justify-end gap-1">
                      <button onClick={() => setEditAsset(a)} className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => deleteAsset(a.id)} className="p-1.5 rounded hover:bg-destructive/10 hover:text-destructive transition-colors text-muted-foreground"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between pt-3 border-t border-border px-2">
                  <span className="text-sm font-semibold">Total {year} Depreciation Deduction</span>
                  <span className="text-sm font-bold text-green-500 tabular-nums">−{fmt(totalAnnualDepreciation)}</span>
                </div>
              </div>
            </Card>
          )}

          {/* Add button if assets exist and form not open */}
          {assets.length > 0 && !showAddAsset && !editAsset && (
            <button onClick={() => setShowAddAsset(true)} className="w-full py-2.5 rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />Add another asset
            </button>
          )}
        </div>
      )}

      {/* ── LOAN INTEREST TAB ── */}
      {tab === "interest" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/8 px-4 py-3 text-xs text-blue-300 flex items-start gap-2">
            <FileText className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Enter the actual interest paid per loan from your lender's year-end statement or Form 1098. We show an estimate based on balance × rate as a starting point. Business loan interest is fully deductible.</span>
          </div>

          {loans.length === 0 && (
            <Card title="Loan Interest" icon={<Calculator className="w-4 h-4 text-muted-foreground" />}>
              <EmptyState icon={<Calculator className="w-8 h-8 mx-auto text-muted-foreground/30" />} message="No active loans found. Add loans in the Loans section of the sidebar." />
            </Card>
          )}

          {loans.length > 0 && (
            <Card title={`Loan Interest — ${year}`} icon={<Calculator className="w-4 h-4 text-muted-foreground" />}>
              <div className="space-y-4">
                {loans.map((loan) => {
                  const hasLog = !!loan.interestLog;
                  const inputVal = interestInputs[loan.id] ?? "";
                  return (
                    <div key={loan.id} className={`rounded-xl border p-4 space-y-3 ${hasLog ? "border-green-500/30 bg-green-500/5" : "border-border"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-sm">{loan.loanName}</p>
                            {hasLog && <CheckCircle className="w-3.5 h-3.5 text-green-500" />}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{loan.lenderName} · {pct(parseFloat(loan.interestRate))} APR · Balance {fmt(parseFloat(loan.currentBalance))}</p>
                          {loan.entityColor && loan.entityName && <div className="mt-1"><Pill color={loan.entityColor} label={loan.entityName} /></div>}
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-xs text-muted-foreground">Estimated YTD interest</p>
                          <p className="font-semibold text-sm text-amber-400">{fmt(loan.estimatedYtdInterest)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 space-y-1">
                          <label className="text-xs text-muted-foreground">Actual interest paid in {year} (from lender statement / Form 1098)</label>
                          <input
                            type="number"
                            value={inputVal}
                            onChange={(e) => setInterestInputs((p) => ({ ...p, [loan.id]: e.target.value }))}
                            placeholder={String(loan.estimatedYtdInterest)}
                            step="0.01"
                            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                        </div>
                        <button
                          onClick={() => saveInterest(loan.id)}
                          disabled={!inputVal || isNaN(parseFloat(inputVal))}
                          className="mt-5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-40 transition-opacity"
                        >
                          {hasLog ? "Update" : "Save"}
                        </button>
                      </div>
                      {hasLog && (
                        <p className="text-xs text-green-500">✓ {fmt(parseFloat(loan.interestLog!.interestPaid))} logged for {year} — feeds into Tax Estimator automatically</p>
                      )}
                    </div>
                  );
                })}
                <div className="flex justify-between pt-3 border-t border-border">
                  <span className="text-sm font-semibold">Total Loan Interest Deduction ({year})</span>
                  <span className="text-sm font-bold text-green-500 tabular-nums">−{fmt(totalLoanInterest)}</span>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── CREDIT CARDS TAB ── */}
      {tab === "credit-cards" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-3 text-xs text-amber-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Only <strong>business credit card</strong> interest is tax-deductible. Personal card interest is not. Make sure to mark each card correctly. YTD interest paid flows to your Tax Estimator.</span>
          </div>

          {/* Add / Edit card form */}
          {showAddCard && (
            <Card title={editCard ? "Edit Credit Card" : "Add Credit Card"} icon={<CreditCard className="w-4 h-4 text-muted-foreground" />}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Card Name</label>
                  <input autoFocus type="text" value={cardForm.cardName} onChange={(e) => setCardForm((p) => ({ ...p, cardName: e.target.value }))} placeholder="Chase Ink Business, Amex Blue Business..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Issuer / Bank</label>
                  <input type="text" value={cardForm.lenderName} onChange={(e) => setCardForm((p) => ({ ...p, lenderName: e.target.value }))} placeholder="Chase, Amex, Capital One..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Last 4 digits</label>
                  <input type="text" maxLength={4} value={cardForm.last4} onChange={(e) => setCardForm((p) => ({ ...p, last4: e.target.value }))} placeholder="1234" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Entity / LLC</label>
                  <select value={cardForm.entityId} onChange={(e) => setCardForm((p) => ({ ...p, entityId: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                    <option value="">— Personal / No entity —</option>
                    {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Current Balance ($)</label>
                  <input type="number" value={cardForm.currentBalance} onChange={(e) => setCardForm((p) => ({ ...p, currentBalance: e.target.value }))} step="1" placeholder="0.00" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Credit Limit ($)</label>
                  <input type="number" value={cardForm.creditLimit} onChange={(e) => setCardForm((p) => ({ ...p, creditLimit: e.target.value }))} step="500" placeholder="0.00" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">APR (as decimal, e.g. 0.2499 = 24.99%)</label>
                  <div className="flex gap-2 items-center">
                    <input type="number" value={cardForm.interestRate} onChange={(e) => setCardForm((p) => ({ ...p, interestRate: e.target.value }))} step="0.0001" min="0" max="1" placeholder="0.2499" className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                    <span className="text-sm text-muted-foreground whitespace-nowrap">{pct(parseFloat(cardForm.interestRate || "0"))}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Minimum Payment ($)</label>
                  <input type="number" value={cardForm.minimumPayment} onChange={(e) => setCardForm((p) => ({ ...p, minimumPayment: e.target.value }))} step="1" placeholder="0.00" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">YTD Interest Paid ({year}) — from statement</label>
                  <input type="number" value={cardForm.ytdInterestPaid} onChange={(e) => setCardForm((p) => ({ ...p, ytdInterestPaid: e.target.value }))} step="1" placeholder="0.00" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Status</label>
                  <select value={cardForm.status} onChange={(e) => setCardForm((p) => ({ ...p, status: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                    <option value="active">Active</option>
                    <option value="paid_off">Paid Off</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input type="checkbox" checked={cardForm.isBusinessCard} onChange={(e) => setCardForm((p) => ({ ...p, isBusinessCard: e.target.checked }))} className="rounded" />
                    Business card (interest is tax-deductible)
                  </label>
                </div>
              </div>
              <div className="flex gap-3 mt-4">
                <button onClick={() => { setShowAddCard(false); setEditCard(null); }} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
                <button onClick={saveCard} disabled={saving || !cardForm.cardName || !cardForm.lenderName || !cardForm.currentBalance} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
                  {saving ? "Saving…" : "Save Card"}
                </button>
              </div>
            </Card>
          )}

          {cards.length === 0 && !showAddCard && (
            <Card title="Credit Cards" icon={<CreditCard className="w-4 h-4 text-muted-foreground" />}>
              <div className="text-center py-10 space-y-3">
                <CreditCard className="w-10 h-10 mx-auto text-muted-foreground/30" />
                <p className="font-medium">No credit cards tracked</p>
                <p className="text-sm text-muted-foreground">Track business credit card balances and interest paid. Business card interest is fully tax-deductible.</p>
                <button onClick={openAddCard} className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">+ Add Credit Card</button>
              </div>
            </Card>
          )}

          {cards.length > 0 && (
            <Card
              title="Credit Cards"
              icon={<CreditCard className="w-4 h-4 text-muted-foreground" />}
              action={!showAddCard ? <button onClick={openAddCard} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:opacity-90"><Plus className="w-3.5 h-3.5" />Add Card</button> : undefined}
            >
              <div className="space-y-3">
                {cards.map((c) => (
                  <div key={c.id} className={`rounded-xl border p-4 space-y-2 ${c.status !== "active" ? "opacity-50" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-sm">{c.cardName}</p>
                          {c.last4 && <span className="text-xs text-muted-foreground">···{c.last4}</span>}
                          {c.isBusinessCard
                            ? <span className="text-xs bg-green-500/15 text-green-500 px-1.5 py-0.5 rounded-full">Business ✓</span>
                            : <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">Personal</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{c.lenderName} · {pct(parseFloat(c.interestRate))} APR</p>
                        {c.entityColor && c.entityName && <div className="mt-1"><Pill color={c.entityColor} label={c.entityName} /></div>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-lg tabular-nums text-amber-400">{fmt(parseFloat(c.currentBalance))}</p>
                        {c.creditLimit && <p className="text-xs text-muted-foreground">{c.utilizationPct}% of {fmt(parseFloat(c.creditLimit))} limit</p>}
                      </div>
                    </div>
                    {c.creditLimit && (
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${(c.utilizationPct ?? 0) > 80 ? "bg-red-500" : (c.utilizationPct ?? 0) > 50 ? "bg-amber-400" : "bg-green-500"}`}
                          style={{ width: `${Math.min(c.utilizationPct ?? 0, 100)}%` }}
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                      <div>
                        <p className="text-muted-foreground">Monthly cost</p>
                        <p className="font-medium">{fmt(c.monthlyInterestCost)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Annual cost</p>
                        <p className="font-medium">{fmt(c.annualInterestCost)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">YTD paid ({year})</p>
                        <p className={`font-medium ${c.isBusinessCard && parseFloat(c.ytdInterestPaid) > 0 ? "text-green-500" : ""}`}>
                          {fmt(parseFloat(c.ytdInterestPaid))}
                          {c.isBusinessCard && parseFloat(c.ytdInterestPaid) > 0 && " ✓ deductible"}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button onClick={() => openEditCard(c)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted transition-colors"><Pencil className="w-3 h-3" />Edit</button>
                      <button onClick={() => deleteCard(c.id)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"><Trash2 className="w-3 h-3" />Delete</button>
                    </div>
                  </div>
                ))}
                {cards.filter((c) => c.isBusinessCard && parseFloat(c.ytdInterestPaid) > 0).length > 0 && (
                  <div className="flex justify-between pt-3 border-t border-border">
                    <span className="text-sm font-semibold">Business CC Interest Deduction ({year})</span>
                    <span className="text-sm font-bold text-green-500 tabular-nums">−{fmt(totalCCInterest)}</span>
                  </div>
                )}
              </div>
            </Card>
          )}

          {cards.length > 0 && !showAddCard && (
            <button onClick={openAddCard} className="w-full py-2.5 rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />Add another card
            </button>
          )}
        </div>
      )}

      {/* ── CREDIT SCORES TAB ── */}
      {tab === "credit" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/8 px-4 py-3 text-xs text-blue-300 flex items-start gap-2">
            <Star className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Log your scores from <strong>Credit Karma</strong>, your bank's credit monitoring, or any bureau report. Scores aren't fetched automatically — paste or type them here. Use the notepad below to store anything else from Credit Karma.</span>
          </div>

          {/* Current scores grid */}
          {(latestScores["self"] || latestScores["spouse"]) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(["self", "spouse"] as const).map((whose) => {
                const scores = latestScores[whose];
                if (!scores) return null;
                const avgScore = Math.round(Object.values(scores).reduce((s, r) => s + r.score, 0) / Object.values(scores).length);
                return (
                  <Card key={whose} title={whose === "self" ? "Your Scores" : "Spouse Scores"} icon={<Star className="w-4 h-4 text-muted-foreground" />}>
                    <div className="text-center mb-4">
                      <p className={`text-4xl font-bold tabular-nums ${SCORE_COLOR(avgScore)}`}>{avgScore}</p>
                      <p className={`text-sm font-medium mt-1 ${SCORE_COLOR(avgScore)}`}>{SCORE_LABEL(avgScore)}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Average across bureaus</p>
                    </div>
                    <div className="space-y-2">
                      {BUREAUS.map((b) => {
                        const entry = scores[b];
                        if (!entry) return null;
                        return (
                          <div key={b} className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{BUREAU_LABELS[b]}</span>
                            <div className="flex items-center gap-3">
                              <span className={`font-bold tabular-nums ${SCORE_COLOR(entry.score)}`}>{entry.score}</span>
                              <span className="text-xs text-muted-foreground">{entry.scoreDate}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Add score form */}
          <Card
            title="Log a Credit Score"
            icon={<Plus className="w-4 h-4 text-muted-foreground" />}
            action={
              !showAddScore
                ? <button onClick={() => setShowAddScore(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:opacity-90"><Plus className="w-3.5 h-3.5" />Add Score</button>
                : undefined
            }
          >
            {!showAddScore && creditScores.length === 0 && (
              <div className="text-center py-8 space-y-3">
                <Star className="w-10 h-10 mx-auto text-muted-foreground/30" />
                <p className="font-medium">No scores logged yet</p>
                <p className="text-sm text-muted-foreground">Log your credit scores from Credit Karma, your bank portal, or directly from Equifax / TransUnion / Experian. Track them over time to watch your progress.</p>
                <button onClick={() => setShowAddScore(true)} className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">+ Log First Score</button>
              </div>
            )}
            {showAddScore && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Whose score</label>
                    <select value={scoreForm.whose} onChange={(e) => setScoreForm((p) => ({ ...p, whose: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
                      <option value="self">Mine</option>
                      <option value="spouse">Spouse</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Bureau</label>
                    <select value={scoreForm.bureau} onChange={(e) => setScoreForm((p) => ({ ...p, bureau: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
                      {BUREAUS.map((b) => <option key={b} value={b}>{BUREAU_LABELS[b]}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Score (300–850)</label>
                    <input autoFocus type="number" min={300} max={850} value={scoreForm.score} onChange={(e) => setScoreForm((p) => ({ ...p, score: e.target.value }))} placeholder="720" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Date checked</label>
                    <input type="date" value={scoreForm.scoreDate} onChange={(e) => setScoreForm((p) => ({ ...p, scoreDate: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs text-muted-foreground">Notes (optional)</label>
                    <input type="text" value={scoreForm.notes} onChange={(e) => setScoreForm((p) => ({ ...p, notes: e.target.value }))} placeholder="e.g. after paying off Chase card..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setShowAddScore(false)} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
                  <button onClick={addScore} disabled={saving || !scoreForm.score} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">{saving ? "Saving…" : "Save Score"}</button>
                </div>
              </div>
            )}

            {/* Score history */}
            {creditScores.length > 0 && !showAddScore && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-3">History</p>
                {[...creditScores].reverse().map((s) => (
                  <div key={s.id} className="flex items-center justify-between group py-2 border-b border-border/50 last:border-0">
                    <div className="flex items-center gap-3">
                      <span className={`font-bold text-lg tabular-nums w-12 ${SCORE_COLOR(s.score)}`}>{s.score}</span>
                      <div>
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-medium">{s.whose === "self" ? "Mine" : "Spouse"}</span>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-muted-foreground">{BUREAU_LABELS[s.bureau]}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{s.scoreDate}</span>
                          {s.notes && <><span>·</span><span className="italic">{s.notes}</span></>}
                        </div>
                      </div>
                    </div>
                    <button onClick={() => deleteScore(s.id)} className="opacity-0 group-hover:opacity-100 p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Freeform notepad */}
          <Card title="Credit Karma Notepad" icon={<FileText className="w-4 h-4 text-muted-foreground" />}>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Paste anything from Credit Karma here — account summaries, alerts, derogatory marks, recommended actions. Auto-saves as you type.</p>
              <textarea
                value={creditNotes}
                onChange={(e) => onNotesChange(e.target.value)}
                rows={12}
                placeholder={"Paste from Credit Karma:\n\n• TransUnion score: 745 (Very Good)\n• Equifax score: 738 (Good)\n• Negative marks: none\n• Credit utilization: 12%\n• Oldest account: 8 years\n• Recent inquiries: 2 (auto loan)\n\nRecommendations:\n• Keep utilization under 10% for best score\n• Dispute item on Equifax re: closed account..."}
                className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-y font-mono leading-relaxed"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{creditNotes.length} characters</span>
                <span className={`flex items-center gap-1 ${notesSaved ? "text-green-500" : "text-muted-foreground"}`}>
                  {notesSaved ? <><CheckCircle className="w-3 h-3" /> Saved</> : <><Save className="w-3 h-3" /> Saving…</>}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
