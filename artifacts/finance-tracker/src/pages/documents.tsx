import { useState, useEffect, useCallback } from "react";
import { FolderOpen, Plus, Pencil, Trash2, CheckCircle, AlertTriangle, X, ExternalLink } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const CY = new Date().getFullYear();

type Doc = {
  id: number;
  title: string;
  category: string;
  taxYear: number | null;
  location: string;
  entityId: number | null;
  notes: string | null;
  lastVerifiedDate: string | null;
  createdAt: string;
};

type Entity = { id: number; name: string; color: string };

const CATEGORIES = [
  { value: "tax_returns",      label: "Tax Returns", icon: "📄" },
  { value: "business_licenses",label: "Business Licenses / Formation Docs", icon: "🏢" },
  { value: "operating_agreements", label: "LLC Operating Agreements", icon: "📋" },
  { value: "estate_plan",      label: "Estate Plan / Will / Trust", icon: "⚖️" },
  { value: "insurance_policies", label: "Insurance Policies", icon: "🛡️" },
  { value: "personal_ids",     label: "Personal IDs / Passports", icon: "🪪" },
  { value: "financial_accounts", label: "Financial Account Info", icon: "🏦" },
  { value: "real_estate",      label: "Real Estate Deeds / Titles", icon: "🏠" },
  { value: "vehicle_titles",   label: "Vehicle Titles", icon: "🚗" },
  { value: "employment",       label: "Employment / W-2 / Contracts", icon: "💼" },
  { value: "medical",          label: "Medical Records", icon: "🏥" },
  { value: "subscriptions",    label: "Software / Service Agreements", icon: "💻" },
  { value: "other",            label: "Other", icon: "📁" },
];

const EMPTY = { title: "", category: "tax_returns", taxYear: "", location: "", entityId: "", notes: "", lastVerifiedDate: "" };

function monthsSinceVerified(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 30));
}

export default function Documents() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Doc | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<typeof EMPTY>({ ...EMPTY });
  const [filter, setFilter] = useState<string>("");

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${BASE}/api/documents`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/entities`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([d, e]) => { setDocs(Array.isArray(d) ? d : []); setEntities(Array.isArray(e) ? e : []); setLoading(false); });
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm({ ...EMPTY }); setEditing(null); setShowForm(true); };
  const openEdit = (d: Doc) => {
    setForm({ title: d.title, category: d.category, taxYear: d.taxYear ? String(d.taxYear) : "", location: d.location, entityId: d.entityId ? String(d.entityId) : "", notes: d.notes ?? "", lastVerifiedDate: d.lastVerifiedDate ?? "" });
    setEditing(d); setShowForm(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = { ...form, taxYear: form.taxYear ? parseInt(form.taxYear) : null, entityId: form.entityId ? parseInt(form.entityId) : null, notes: form.notes || null, lastVerifiedDate: form.lastVerifiedDate || null };
    if (editing) {
      await fetch(`${BASE}/api/documents/${editing.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    } else {
      await fetch(`${BASE}/api/documents`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    }
    setSaving(false); setShowForm(false); setEditing(null); load();
  };

  const del = async (id: number) => {
    if (!confirm("Delete this document record?")) return;
    await fetch(`${BASE}/api/documents/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const markVerified = async (d: Doc) => {
    await fetch(`${BASE}/api/documents/${d.id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lastVerifiedDate: new Date().toISOString().slice(0, 10) }) });
    load();
  };

  const f = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const staleThreshold = 365; // days
  const staleDocs = docs.filter((d) => {
    const m = monthsSinceVerified(d.lastVerifiedDate);
    return m === null || m > 12;
  });
  const neverVerified = docs.filter((d) => !d.lastVerifiedDate);

  const filtered = filter ? docs.filter((d) => d.category === filter) : docs;
  const grouped = CATEGORIES.map((c) => ({ ...c, items: filtered.filter((d) => d.category === c.value) })).filter((g) => g.items.length > 0);

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Document Vault</h1>
          <p className="text-muted-foreground text-sm mt-1">Where to find every critical document — not the files themselves, just the location</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">
          <Plus className="w-4 h-4" />Add Document
        </button>
      </div>

      {/* Alerts */}
      {neverVerified.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-xs text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {neverVerified.length} document{neverVerified.length !== 1 ? "s" : ""} never verified — confirm the location is still current and click "Verified ✓".
        </div>
      )}
      {staleDocs.length - neverVerified.length > 0 && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/8 p-3 text-xs text-blue-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {staleDocs.length - neverVerified.length} document{staleDocs.length - neverVerified.length !== 1 ? "s" : ""} not verified in over a year — worth checking they're still accurate.
        </div>
      )}

      {/* Stats */}
      {docs.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Documents</p>
            <p className="text-xl font-bold mt-1">{docs.length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Up to Date</p>
            <p className="text-xl font-bold mt-1 text-green-500">{docs.length - staleDocs.length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Need Review</p>
            <p className={`text-xl font-bold mt-1 ${staleDocs.length > 0 ? "text-amber-400" : "text-green-500"}`}>{staleDocs.length}</p>
          </div>
        </div>
      )}

      {/* Filter */}
      {docs.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setFilter("")} className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${!filter ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>All</button>
          {CATEGORIES.filter((c) => docs.some((d) => d.category === c.value)).map((c) => (
            <button key={c.value} onClick={() => setFilter(c.value)} className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${filter === c.value ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>{c.icon} {c.label}</button>
          ))}
        </div>
      )}

      {loading && <div className="h-24 bg-card border border-border rounded-xl animate-pulse" />}

      {/* Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editing ? "Edit Document" : "Add Document"}</h3>
            <button onClick={() => { setShowForm(false); setEditing(null); }}><X className="w-4 h-4 text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Document Title *</label>
              <input autoFocus type="text" value={form.title} onChange={f("title")} placeholder="e.g. 2024 Federal Tax Return" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Category *</label>
              <select value={form.category} onChange={f("category")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.icon} {c.label}</option>)}
              </select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs text-muted-foreground">Location *</label>
              <input type="text" value={form.location} onChange={f("location")} placeholder="e.g. Google Drive › Finance › Tax Returns › 2024, or Filing cabinet › Blue folder" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Tax Year</label>
              <input type="number" value={form.taxYear} onChange={f("taxYear")} min={2000} max={CY} placeholder={String(CY)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Entity (LLC)</label>
              <select value={form.entityId} onChange={f("entityId")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none">
                <option value="">Personal / All</option>
                {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Last Verified Date</label>
              <input type="date" value={form.lastVerifiedDate} onChange={f("lastVerifiedDate")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs text-muted-foreground">Notes</label>
              <textarea value={form.notes} onChange={f("notes")} rows={2} placeholder="Account numbers, contacts, password hints (general), other details..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" />
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Cancel</button>
            <button onClick={save} disabled={saving || !form.title || !form.location} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50">{saving ? "Saving…" : editing ? "Update" : "Add Document"}</button>
          </div>
        </div>
      )}

      {/* Empty */}
      {!loading && docs.length === 0 && !showForm && (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
          <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/30" />
          <p className="font-medium">No documents tracked yet</p>
          <p className="text-sm text-muted-foreground">This is a location vault, not a file store. Record where each critical document lives — Google Drive, filing cabinet, safe deposit box — so you or your spouse can find everything fast.</p>
          <button onClick={openAdd} className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">Add First Document</button>
        </div>
      )}

      {/* Grouped list */}
      {grouped.map((group) => (
        <div key={group.value} className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{group.icon} {group.label}</p>
          {group.items.map((d) => {
            const months = monthsSinceVerified(d.lastVerifiedDate);
            const stale = months === null || months > 12;
            const entityName = entities.find((e) => e.id === d.entityId)?.name;
            return (
              <div key={d.id} className={`bg-card border rounded-xl p-4 ${stale ? "border-amber-500/20" : "border-border"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm">{d.title}</p>
                      {d.taxYear && <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">{d.taxYear}</span>}
                      {entityName && <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">{entityName}</span>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{d.location}</span>
                    </p>
                    {d.notes && <p className="text-xs text-muted-foreground/70 mt-0.5 line-clamp-1">{d.notes}</p>}
                    {d.lastVerifiedDate ? (
                      <p className={`text-xs mt-1 flex items-center gap-1 ${stale ? "text-amber-400/70" : "text-green-500/70"}`}>
                        {stale ? <AlertTriangle className="w-3 h-3" /> : <CheckCircle className="w-3 h-3" />}
                        Verified {d.lastVerifiedDate}{stale ? " — needs review" : ""}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-400/70 mt-1">Never verified</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => markVerified(d)} className="text-xs px-2.5 py-1 rounded-lg bg-green-500/10 text-green-500 hover:bg-green-500/20 transition-colors flex items-center gap-1"><CheckCircle className="w-3 h-3" />Verified ✓</button>
                  <button onClick={() => openEdit(d)} className="text-xs px-2.5 py-1 rounded-lg border border-border hover:bg-muted transition-colors flex items-center gap-1"><Pencil className="w-3 h-3" />Edit</button>
                  <button onClick={() => del(d.id)} className="text-xs px-2.5 py-1 rounded-lg border border-border hover:bg-destructive/10 hover:text-destructive transition-colors"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
