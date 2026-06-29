import { useState, useEffect, useCallback } from "react";
import { Shield, Plus, Pencil, Trash2, AlertTriangle, CheckCircle, X } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

type InsuranceRecord = {
  id: number;
  name: string;
  insuranceType: string;
  provider: string | null;
  policyNumber: string | null;
  coverageAmount: number | null;
  annualPremium: number | null;
  renewalDate: string | null;
  beneficiary: string | null;
  entityId: number | null;
  notes: string | null;
  lastReviewedDate: string | null;
};

type Entity = { id: number; name: string; color: string };

const INSURANCE_TYPES = [
  { value: "life",        label: "Life Insurance" },
  { value: "disability",  label: "Disability Insurance" },
  { value: "umbrella",    label: "Umbrella / Excess Liability" },
  { value: "e_and_o",     label: "E&O / Professional Liability" },
  { value: "general_liability", label: "General Liability (LLC)" },
  { value: "health",      label: "Health Insurance" },
  { value: "dental",      label: "Dental / Vision" },
  { value: "auto",        label: "Auto Insurance" },
  { value: "home",        label: "Home / Renters" },
  { value: "flood",       label: "Flood / Earthquake" },
  { value: "long_term_care", label: "Long-Term Care" },
  { value: "key_person",  label: "Key Person (Business)" },
  { value: "other",       label: "Other" },
];

const TYPE_COLORS: Record<string, string> = {
  life: "#22c55e", disability: "#3b82f6", umbrella: "#8b5cf6",
  e_and_o: "#f59e0b", general_liability: "#f97316", health: "#06b6d4",
  dental: "#14b8a6", auto: "#6366f1", home: "#84cc16",
  flood: "#0ea5e9", long_term_care: "#e11d48", key_person: "#d97706", other: "#64748b",
};

const EMPTY_FORM = { name: "", insuranceType: "life", provider: "", policyNumber: "", coverageAmount: "", annualPremium: "", renewalDate: "", beneficiary: "", entityId: "", notes: "", lastReviewedDate: "" };

function daysUntilRenewal(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function Insurance() {
  const [records, setRecords] = useState<InsuranceRecord[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<InsuranceRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${BASE}/api/insurance`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/entities`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([recs, ents]) => {
      setRecords(Array.isArray(recs) ? recs : []);
      setEntities(Array.isArray(ents) ? ents : []);
      setLoading(false);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm({ ...EMPTY_FORM }); setEditing(null); setShowForm(true); };
  const openEdit = (r: InsuranceRecord) => {
    setForm({
      name: r.name, insuranceType: r.insuranceType, provider: r.provider ?? "",
      policyNumber: r.policyNumber ?? "", coverageAmount: r.coverageAmount != null ? String(r.coverageAmount) : "",
      annualPremium: r.annualPremium != null ? String(r.annualPremium) : "", renewalDate: r.renewalDate ?? "",
      beneficiary: r.beneficiary ?? "", entityId: r.entityId != null ? String(r.entityId) : "",
      notes: r.notes ?? "", lastReviewedDate: r.lastReviewedDate ?? "",
    });
    setEditing(r); setShowForm(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      ...form,
      coverageAmount: form.coverageAmount ? parseFloat(form.coverageAmount) : null,
      annualPremium: form.annualPremium ? parseFloat(form.annualPremium) : null,
      entityId: form.entityId ? parseInt(form.entityId) : null,
      renewalDate: form.renewalDate || null,
      lastReviewedDate: form.lastReviewedDate || null,
      provider: form.provider || null,
      policyNumber: form.policyNumber || null,
      beneficiary: form.beneficiary || null,
      notes: form.notes || null,
    };
    if (editing) {
      await fetch(`${BASE}/api/insurance/${editing.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    } else {
      await fetch(`${BASE}/api/insurance`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    }
    setSaving(false); setShowForm(false); setEditing(null); load();
  };

  const del = async (id: number) => {
    if (!confirm("Delete this insurance record?")) return;
    await fetch(`${BASE}/api/insurance/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const markReviewed = async (r: InsuranceRecord) => {
    await fetch(`${BASE}/api/insurance/${r.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lastReviewedDate: new Date().toISOString().slice(0, 10) }) });
    load();
  };

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const totalPremium = records.reduce((s, r) => s + (r.annualPremium ?? 0), 0);
  const expiringSoon = records.filter((r) => { const d = daysUntilRenewal(r.renewalDate); return d !== null && d >= 0 && d <= 60; });
  const neverReviewed = records.filter((r) => !r.lastReviewedDate);

  // Group by type category
  const grouped = INSURANCE_TYPES.map((t) => ({ ...t, items: records.filter((r) => r.insuranceType === t.value) })).filter((g) => g.items.length > 0);

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Insurance Coverage</h1>
          <p className="text-muted-foreground text-sm mt-1">Track all policies, premiums, and renewal dates</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">
          <Plus className="w-4 h-4" />Add Policy
        </button>
      </div>

      {/* Alerts */}
      {expiringSoon.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-300">{expiringSoon.length} polic{expiringSoon.length === 1 ? "y" : "ies"} renewing within 60 days</p>
            <p className="text-xs text-muted-foreground mt-0.5">{expiringSoon.map((r) => r.name).join(", ")}</p>
          </div>
        </div>
      )}
      {neverReviewed.length > 0 && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/8 p-3 text-xs text-blue-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {neverReviewed.length} polic{neverReviewed.length === 1 ? "y" : "ies"} never reviewed — click "Mark Reviewed" after confirming coverage is adequate.
        </div>
      )}

      {/* Summary */}
      {records.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Annual Premium</p>
            <p className="text-xl font-bold mt-1">{fmt(totalPremium)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{fmt(totalPremium / 12)}/mo</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Policies</p>
            <p className="text-xl font-bold mt-1">{records.length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Expiring Soon</p>
            <p className={`text-xl font-bold mt-1 ${expiringSoon.length > 0 ? "text-amber-400" : "text-green-500"}`}>{expiringSoon.length}</p>
          </div>
        </div>
      )}

      {loading && <div className="h-24 bg-card border border-border rounded-xl animate-pulse" />}

      {/* Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit Policy" : "Add Policy"}</h3>
            <button onClick={() => { setShowForm(false); setEditing(null); }}><X className="w-4 h-4 text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Policy Name *</label>
              <input autoFocus type="text" value={form.name} onChange={f("name")} placeholder="e.g. Term Life — John" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Insurance Type *</label>
              <select value={form.insuranceType} onChange={f("insuranceType")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                {INSURANCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Provider</label>
              <input type="text" value={form.provider} onChange={f("provider")} placeholder="e.g. Nationwide, State Farm" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Policy Number</label>
              <input type="text" value={form.policyNumber} onChange={f("policyNumber")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Coverage Amount ($)</label>
              <input type="number" value={form.coverageAmount} onChange={f("coverageAmount")} step={10000} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Annual Premium ($)</label>
              <input type="number" value={form.annualPremium} onChange={f("annualPremium")} step={100} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Renewal Date</label>
              <input type="date" value={form.renewalDate} onChange={f("renewalDate")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Beneficiary</label>
              <input type="text" value={form.beneficiary} onChange={f("beneficiary")} placeholder="e.g. Jane Doe" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Entity (LLC)</label>
              <select value={form.entityId} onChange={f("entityId")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                <option value="">Personal</option>
                {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Last Reviewed</label>
              <input type="date" value={form.lastReviewedDate} onChange={f("lastReviewedDate")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs text-muted-foreground">Notes</label>
              <textarea value={form.notes} onChange={f("notes")} rows={2} placeholder="Coverage details, limitations, agent contact..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" />
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
            <button onClick={save} disabled={saving || !form.name} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50">{saving ? "Saving…" : editing ? "Update" : "Add Policy"}</button>
          </div>
        </div>
      )}

      {/* Records grouped by type */}
      {!loading && records.length === 0 && !showForm && (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
          <Shield className="w-10 h-10 mx-auto text-muted-foreground/30" />
          <p className="font-medium">No insurance records yet</p>
          <p className="text-sm text-muted-foreground">Track life, disability, umbrella, E&O, health, auto, and home policies all in one place.</p>
        </div>
      )}

      {grouped.map((group) => (
        <div key={group.value} className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: TYPE_COLORS[group.value] ?? "#64748b" }} />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{group.label}</p>
          </div>
          {group.items.map((r) => {
            const days = daysUntilRenewal(r.renewalDate);
            const isExpiring = days !== null && days >= 0 && days <= 60;
            return (
              <div key={r.id} className={`bg-card border rounded-xl p-4 space-y-2 ${isExpiring ? "border-amber-500/40" : "border-border"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm">{r.name}</p>
                      {r.provider && <span className="text-xs text-muted-foreground">· {r.provider}</span>}
                      {isExpiring && <span className="text-xs bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded-full">Renews in {days}d</span>}
                    </div>
                    <div className="flex gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                      {r.coverageAmount && <span>Coverage: {fmt(r.coverageAmount)}</span>}
                      {r.annualPremium && <span>Premium: {fmt(r.annualPremium)}/yr ({fmt(r.annualPremium / 12)}/mo)</span>}
                      {r.renewalDate && <span>Renews: {r.renewalDate}</span>}
                      {r.beneficiary && <span>Beneficiary: {r.beneficiary}</span>}
                      {r.policyNumber && <span>Policy #: {r.policyNumber}</span>}
                    </div>
                    {r.notes && <p className="text-xs text-muted-foreground/70 mt-1 line-clamp-1">{r.notes}</p>}
                    {r.lastReviewedDate ? (
                      <p className="text-xs text-green-500/70 mt-1 flex items-center gap-1"><CheckCircle className="w-3 h-3" />Reviewed {r.lastReviewedDate}</p>
                    ) : (
                      <p className="text-xs text-amber-400/70 mt-1">Never reviewed</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => markReviewed(r)} className="text-xs px-2.5 py-1 rounded-lg bg-green-500/10 text-green-500 hover:bg-green-500/20 transition-colors flex items-center gap-1"><CheckCircle className="w-3 h-3" />Mark Reviewed</button>
                  <button onClick={() => openEdit(r)} className="text-xs px-2.5 py-1 rounded-lg border border-border hover:bg-muted transition-colors flex items-center gap-1"><Pencil className="w-3 h-3" />Edit</button>
                  <button onClick={() => del(r.id)} className="text-xs px-2.5 py-1 rounded-lg border border-border hover:bg-destructive/10 hover:text-destructive transition-colors flex items-center gap-1"><Trash2 className="w-3 h-3" />Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
