import { useState, useEffect } from "react";
import { TrendingUp, Plus, Trash2, Pencil, X, Home, Car, Briefcase, CreditCard, PiggyBank } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Entry = {
  id: number;
  entryDate: string;
  entryType: "asset" | "liability";
  category: string;
  name: string;
  value: number;
  entityId: number | null;
  entityName: string | null;
  notes: string | null;
};

type Summary = {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  history: Array<{ month: string; assets: number; liabilities: number; netWorth: number }>;
};

type Entity = { id: number; name: string };

const ASSET_CATEGORIES = [
  { value: "checking", label: "Checking Account" },
  { value: "savings", label: "Savings Account" },
  { value: "investment", label: "Investment / Brokerage" },
  { value: "retirement_account", label: "Retirement Account (401k/IRA)" },
  { value: "real_estate", label: "Real Estate" },
  { value: "vehicle", label: "Vehicle" },
  { value: "business_equity", label: "Business Equity" },
  { value: "other", label: "Other Asset" },
];

const LIABILITY_CATEGORIES = [
  { value: "mortgage", label: "Mortgage" },
  { value: "car_loan", label: "Car Loan" },
  { value: "student_loan", label: "Student Loan" },
  { value: "credit_card", label: "Credit Card" },
  { value: "business_loan", label: "Business Loan" },
  { value: "other_debt", label: "Other Debt" },
];

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function EntryForm({
  initial,
  entities,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Partial<Entry>;
  entities: Entity[];
  onSave: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [entryType, setEntryType] = useState<"asset" | "liability">(initial?.entryType ?? "asset");
  const [category, setCategory] = useState(initial?.category ?? "checking");
  const [name, setName] = useState(initial?.name ?? "");
  const [value, setValue] = useState(initial?.value?.toString() ?? "");
  const [entryDate, setEntryDate] = useState(initial?.entryDate ?? new Date().toISOString().slice(0, 10));
  const [entityId, setEntityId] = useState<number | "">(initial?.entityId ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const categories = entryType === "asset" ? ASSET_CATEGORIES : LIABILITY_CATEGORIES;

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex gap-2">
        {(["asset", "liability"] as const).map((t) => (
          <button
            key={t}
            onClick={() => { setEntryType(t); setCategory(t === "asset" ? "checking" : "mortgage"); }}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors capitalize ${entryType === t ? (t === "asset" ? "border-green-500/50 bg-green-500/10 text-green-400" : "border-red-400/50 bg-red-400/10 text-red-400") : "border-border text-muted-foreground"}`}
          >
            {t === "asset" ? "Asset" : "Liability"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Name / Description</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chase Savings, 2022 F-150..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Value ($)</label>
          <input type="number" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" step="0.01" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Date</label>
          <input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Company (optional)</label>
          <select value={entityId} onChange={(e) => setEntityId(e.target.value ? parseInt(e.target.value) : "")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="">Personal</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Notes</label>
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
      </div>

      <div className="flex gap-3 pt-1">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button
          onClick={() => onSave({ entryDate, entryType, category, name: name.trim(), value: parseFloat(value), entityId: entityId || null, notes: notes || null })}
          disabled={saving || !name.trim() || !value || isNaN(parseFloat(value))}
          className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {saving ? "Saving..." : "Save Entry"}
        </button>
      </div>
    </div>
  );
}

export default function NetWorth() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"assets" | "liabilities">("assets");

  const load = () => {
    Promise.all([
      fetch(`${BASE}/api/net-worth/entries`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/net-worth/summary`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/entities`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([e, s, ent]) => {
      setEntries(e);
      setSummary(s);
      setEntities(ent);
      setLoading(false);
    });
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (data: Record<string, unknown>) => {
    setSaving(true);
    await fetch(`${BASE}/api/net-worth/entries`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setShowNew(false);
    load();
  };

  const handleUpdate = async (id: number, data: Record<string, unknown>) => {
    setSaving(true);
    await fetch(`${BASE}/api/net-worth/entries/${id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setEditId(null);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this entry?")) return;
    await fetch(`${BASE}/api/net-worth/entries/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const assets = entries.filter((e) => e.entryType === "asset");
  const liabilities = entries.filter((e) => e.entryType === "liability");
  const displayed = tab === "assets" ? assets : liabilities;
  const editEntry = entries.find((e) => e.id === editId);
  const netPositive = (summary?.netWorth ?? 0) >= 0;

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Net Worth</h1>
          <p className="text-muted-foreground text-sm mt-1">Track your assets and liabilities across all entities</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={async () => {
              if (!confirm("Import today's Plaid account balances + retirement accounts as new net worth entries?")) return;
              const r = await fetch(`${BASE}/api/net-worth/auto-snapshot`, { method: "POST", credentials: "include" });
              const d = await r.json();
              alert(`Snapshot created: ${d.created} entries added for today.`);
              load();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors"
          >
            Auto Snapshot
          </button>
          <button
            onClick={() => { setShowNew((v) => !v); setEditId(null); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
          >
            {showNew ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showNew ? "Cancel" : "Add Entry"}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Assets</p>
          <p className="text-2xl font-bold text-green-500 mt-2">{formatCurrency(summary?.totalAssets ?? 0)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Liabilities</p>
          <p className="text-2xl font-bold text-red-400 mt-2">{formatCurrency(summary?.totalLiabilities ?? 0)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Net Worth</p>
          <p className={`text-2xl font-bold mt-2 ${netPositive ? "text-green-500" : "text-red-400"}`}>{formatCurrency(summary?.netWorth ?? 0)}</p>
        </div>
      </div>

      {/* History Chart */}
      {(summary?.history?.length ?? 0) > 1 && (
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4">Net Worth Trend</h2>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={summary!.history}>
              <defs>
                <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} width={45} />
              <Tooltip formatter={(v: number, name: string) => [formatCurrency(v), name === "netWorth" ? "Net Worth" : name === "assets" ? "Assets" : "Liabilities"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="assets" stroke="#22c55e" strokeWidth={1.5} fill="none" dot={false} strokeDasharray="4 4" />
              <Area type="monotone" dataKey="netWorth" stroke="#22c55e" strokeWidth={2} fill="url(#nwGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {showNew && (
        <EntryForm entities={entities} onSave={handleCreate} onCancel={() => setShowNew(false)} saving={saving} />
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
        {(["assets", "liabilities"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${tab === t ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {t} ({t === "assets" ? assets.length : liabilities.length})
          </button>
        ))}
      </div>

      {/* Entries List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-card border border-border rounded-xl animate-pulse" />)}
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center text-muted-foreground text-sm">
          No {tab} yet. Click "Add Entry" to get started.
        </div>
      ) : (
        <div className="space-y-2">
          {displayed.map((entry) => (
            <div key={entry.id}>
              {editId === entry.id && editEntry ? (
                <EntryForm initial={editEntry} entities={entities} onSave={(data) => handleUpdate(entry.id, data)} onCancel={() => setEditId(null)} saving={saving} />
              ) : (
                <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-4 group">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm">{entry.name}</p>
                      {entry.entityName && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400">{entry.entityName}</span>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{entry.category.replace(/_/g, " ")} · {entry.entryDate}</p>
                  </div>
                  <p className={`font-bold tabular-nums ${entry.entryType === "asset" ? "text-green-500" : "text-red-400"}`}>
                    {entry.entryType === "liability" ? "-" : ""}{formatCurrency(entry.value)}
                  </p>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => { setEditId(entry.id); setShowNew(false); }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDelete(entry.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <div className="bg-muted/30 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-sm font-medium">Total {tab === "assets" ? "Assets" : "Liabilities"}</span>
            <span className={`font-bold tabular-nums ${tab === "assets" ? "text-green-500" : "text-red-400"}`}>
              {formatCurrency(displayed.reduce((s, e) => s + e.value, 0))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
