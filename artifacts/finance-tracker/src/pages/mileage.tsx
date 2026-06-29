import { useState, useEffect } from "react";
import { Car, Plus, Trash2, Pencil, X, Download } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type MileageLog = {
  id: number;
  entityId: number;
  entityName: string | null;
  tripDate: string;
  startLocation: string;
  endLocation: string;
  miles: number;
  purpose: string;
  deductionRatePerMile: number;
  deductionAmount: number;
};

type Summary = {
  entityId: number;
  entityName: string | null;
  totalMiles: number;
  totalDeduction: number;
  tripCount: number;
};

type Entity = { id: number; name: string };

const IRS_RATE_2024 = 0.67;

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function LogForm({ initial, entities, onSave, onCancel, saving }: {
  initial?: Partial<MileageLog>;
  entities: Entity[];
  onSave: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [entityId, setEntityId] = useState<number | "">(initial?.entityId ?? (entities[0]?.id ?? ""));
  const [tripDate, setTripDate] = useState(initial?.tripDate ?? new Date().toISOString().slice(0, 10));
  const [startLocation, setStartLocation] = useState(initial?.startLocation ?? "");
  const [endLocation, setEndLocation] = useState(initial?.endLocation ?? "");
  const [miles, setMiles] = useState(initial?.miles?.toString() ?? "");
  const [purpose, setPurpose] = useState(initial?.purpose ?? "");
  const [rate, setRate] = useState(initial?.deductionRatePerMile?.toString() ?? String(IRS_RATE_2024));

  const deduction = miles && rate ? parseFloat(miles) * parseFloat(rate) : 0;

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Company</label>
          <select value={entityId} onChange={(e) => setEntityId(parseInt(e.target.value))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Date</label>
          <input type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">From</label>
          <input type="text" value={startLocation} onChange={(e) => setStartLocation(e.target.value)} placeholder="e.g. Office, Home..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">To</label>
          <input type="text" value={endLocation} onChange={(e) => setEndLocation(e.target.value)} placeholder="e.g. Client site, Warehouse..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Miles</label>
          <input type="number" value={miles} onChange={(e) => setMiles(e.target.value)} placeholder="0.0" step="0.1" min="0" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">IRS Rate ($/mi) — 2024: $0.67</label>
          <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} step="0.005" min="0" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Business Purpose</label>
          <input type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Client meeting, supply pickup, fuel delivery..." autoFocus className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
      </div>

      {deduction > 0 && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2 text-sm text-green-400">
          Tax deduction: {formatCurrency(deduction)} ({miles} mi × ${rate}/mi)
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button
          onClick={() => onSave({ entityId, tripDate, startLocation, endLocation, miles: parseFloat(miles), purpose: purpose.trim(), deductionRatePerMile: parseFloat(rate) })}
          disabled={saving || !entityId || !tripDate || !miles || !purpose.trim() || isNaN(parseFloat(miles))}
          className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {saving ? "Saving..." : "Log Trip"}
        </button>
      </div>
    </div>
  );
}

export default function Mileage() {
  const [logs, setLogs] = useState<MileageLog[]>([]);
  const [summary, setSummary] = useState<Summary[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [entityFilter, setEntityFilter] = useState<number | "">("");

  const load = () => {
    const params = entityFilter ? `?entityId=${entityFilter}` : "";
    Promise.all([
      fetch(`${BASE}/api/mileage${params}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/mileage/summary`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/entities`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([l, s, e]) => { setLogs(l); setSummary(s); setEntities(e); setLoading(false); });
  };

  useEffect(() => { load(); }, [entityFilter]);

  const handleCreate = async (data: Record<string, unknown>) => {
    setSaving(true);
    await fetch(`${BASE}/api/mileage`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setShowNew(false);
    load();
  };

  const handleUpdate = async (id: number, data: Record<string, unknown>) => {
    setSaving(true);
    await fetch(`${BASE}/api/mileage/${id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setEditId(null);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this trip?")) return;
    await fetch(`${BASE}/api/mileage/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const editLog = logs.find((l) => l.id === editId);
  const totalMiles = summary.reduce((s, r) => s + r.totalMiles, 0);
  const totalDeduction = summary.reduce((s, r) => s + r.totalDeduction, 0);

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mileage Tracker</h1>
          <p className="text-muted-foreground text-sm mt-1">Log business trips for IRS deductions — {new Date().getFullYear()} rate: $0.67/mile</p>
        </div>
        <button
          onClick={() => { setShowNew((v) => !v); setEditId(null); }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex-shrink-0"
        >
          {showNew ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showNew ? "Cancel" : "Log Trip"}
        </button>
      </div>

      {/* Summary by Entity */}
      {summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {summary.map((s) => (
            <div key={s.entityId} className="bg-card border border-border rounded-xl p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider truncate">{s.entityName ?? "Unknown"}</p>
              <p className="text-xl font-bold mt-1">{s.totalMiles.toFixed(1)} mi</p>
              <p className="text-sm text-green-500 font-medium">{formatCurrency(s.totalDeduction)} deduction</p>
              <p className="text-xs text-muted-foreground">{s.tripCount} trips</p>
            </div>
          ))}
          <div className="bg-muted/30 border border-border rounded-xl p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total (All Entities)</p>
            <p className="text-xl font-bold mt-1">{totalMiles.toFixed(1)} mi</p>
            <p className="text-sm text-green-500 font-medium">{formatCurrency(totalDeduction)} deduction</p>
          </div>
        </div>
      )}

      {showNew && (
        <LogForm entities={entities} onSave={handleCreate} onCancel={() => setShowNew(false)} saving={saving} />
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value ? parseInt(e.target.value) : "")}
          className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="">All Companies</option>
          {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </div>

      {/* Logs */}
      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 bg-card border border-border rounded-xl animate-pulse" />)}</div>
      ) : logs.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
          <Car className="w-10 h-10 mx-auto text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">No trips logged yet. Start tracking your business mileage to maximize deductions.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="divide-y divide-border">
            {logs.map((log) => (
              <div key={log.id}>
                {editId === log.id && editLog ? (
                  <div className="p-4">
                    <LogForm initial={editLog} entities={entities} onSave={(data) => handleUpdate(log.id, data)} onCancel={() => setEditId(null)} saving={saving} />
                  </div>
                ) : (
                  <div className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/20 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium">{log.purpose}</p>
                        {log.entityName && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400">{log.entityName}</span>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {log.tripDate}
                        {log.startLocation && ` · ${log.startLocation}`}
                        {log.endLocation && ` → ${log.endLocation}`}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-semibold">{log.miles.toFixed(1)} mi</p>
                      <p className="text-xs text-green-500">{formatCurrency(log.deductionAmount)}</p>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditId(log.id); setShowNew(false); }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(log.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
