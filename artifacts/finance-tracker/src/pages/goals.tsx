import { useState, useEffect } from "react";
import { Plus, Trash2, Pencil, X, Target, Check } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Goal = {
  id: number;
  name: string;
  targetAmount: number;
  currentAmount: number;
  progressPct: number;
  targetDate: string | null;
  color: string;
  status: string;
  entityId: number | null;
  entityName: string | null;
  notes: string | null;
};

type Entity = { id: number; name: string };

const COLORS = ["#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#f97316", "#84cc16", "#ec4899"];

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function daysUntil(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function GoalForm({ initial, entities, onSave, onCancel, saving }: {
  initial?: Partial<Goal>;
  entities: Entity[];
  onSave: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [targetAmount, setTargetAmount] = useState(initial?.targetAmount?.toString() ?? "");
  const [currentAmount, setCurrentAmount] = useState(initial?.currentAmount?.toString() ?? "0");
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");
  const [color, setColor] = useState(initial?.color ?? "#6366f1");
  const [entityId, setEntityId] = useState<number | "">(initial?.entityId ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Goal Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency Fund, Vacation, Down Payment..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" autoFocus />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Target Amount</label>
          <input type="number" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} placeholder="0" step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Current Saved</label>
          <input type="number" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} placeholder="0" step="100" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Target Date (optional)</label>
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Company (optional)</label>
          <select value={entityId} onChange={(e) => setEntityId(e.target.value ? parseInt(e.target.value) : "")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="">Personal</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Color</label>
          <div className="flex gap-2 flex-wrap">
            {COLORS.map((c) => (
              <button key={c} onClick={() => setColor(c)} className={`w-7 h-7 rounded-full transition-transform ${color === c ? "ring-2 ring-offset-2 ring-offset-card ring-primary scale-110" : "hover:scale-105"}`} style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs text-muted-foreground">Notes</label>
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional..." className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button
          onClick={() => onSave({ name: name.trim(), targetAmount: parseFloat(targetAmount), currentAmount: parseFloat(currentAmount || "0"), targetDate: targetDate || null, color, entityId: entityId || null, notes: notes || null })}
          disabled={saving || !name.trim() || !targetAmount || isNaN(parseFloat(targetAmount))}
          className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {saving ? "Saving..." : "Save Goal"}
        </button>
      </div>
    </div>
  );
}

export default function Goals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"active" | "completed">("active");

  const load = () => {
    Promise.all([
      fetch(`${BASE}/api/savings-goals`, { credentials: "include" }).then((r) => r.json()),
      fetch(`${BASE}/api/entities`, { credentials: "include" }).then((r) => r.json()),
    ]).then(([g, e]) => { setGoals(g); setEntities(e); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (data: Record<string, unknown>) => {
    setSaving(true);
    await fetch(`${BASE}/api/savings-goals`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setShowNew(false);
    load();
  };

  const handleUpdate = async (id: number, data: Record<string, unknown>) => {
    setSaving(true);
    await fetch(`${BASE}/api/savings-goals/${id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    setSaving(false);
    setEditId(null);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this goal?")) return;
    await fetch(`${BASE}/api/savings-goals/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const handleComplete = async (id: number) => {
    await fetch(`${BASE}/api/savings-goals/${id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "completed" }) });
    load();
  };

  const displayed = goals.filter((g) => g.status === statusFilter);
  const editGoal = goals.find((g) => g.id === editId);
  const totalTarget = goals.filter((g) => g.status === "active").reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = goals.filter((g) => g.status === "active").reduce((s, g) => s + g.currentAmount, 0);

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Savings Goals</h1>
          <p className="text-muted-foreground text-sm mt-1">Track progress toward specific savings targets</p>
        </div>
        <button
          onClick={() => { setShowNew((v) => !v); setEditId(null); }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex-shrink-0"
        >
          {showNew ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showNew ? "Cancel" : "New Goal"}
        </button>
      </div>

      {/* Summary */}
      {goals.filter((g) => g.status === "active").length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Active Goals</p>
            <p className="text-2xl font-bold mt-1">{goals.filter((g) => g.status === "active").length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Saved</p>
            <p className="text-2xl font-bold text-green-500 mt-1">{formatCurrency(totalSaved)}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Target</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(totalTarget)}</p>
          </div>
        </div>
      )}

      {showNew && (
        <GoalForm entities={entities} onSave={handleCreate} onCancel={() => setShowNew(false)} saving={saving} />
      )}

      {/* Filter */}
      <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
        {(["active", "completed"] as const).map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${statusFilter === s ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            {s} ({goals.filter((g) => g.status === s).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-32 bg-card border border-border rounded-xl animate-pulse" />)}
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
          <Target className="w-10 h-10 mx-auto text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">{statusFilter === "active" ? "No active goals. Create one to start tracking!" : "No completed goals yet."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {displayed.map((goal) => (
            <div key={goal.id}>
              {editId === goal.id && editGoal ? (
                <GoalForm initial={editGoal} entities={entities} onSave={(data) => handleUpdate(goal.id, data)} onCancel={() => setEditId(null)} saving={saving} />
              ) : (
                <div className="bg-card border border-border rounded-xl p-5 space-y-3 group">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: goal.color }} />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{goal.name}</p>
                        {goal.entityName && <p className="text-xs text-muted-foreground">{goal.entityName}</p>}
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      {goal.status === "active" && (
                        <button onClick={() => handleComplete(goal.id)} className="p-1.5 rounded hover:bg-green-500/10 text-muted-foreground hover:text-green-500 transition-colors" title="Mark complete"><Check className="w-3.5 h-3.5" /></button>
                      )}
                      <button onClick={() => { setEditId(goal.id); setShowNew(false); }} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(goal.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{formatCurrency(goal.currentAmount)}</span>
                      <span className="font-medium">{formatCurrency(goal.targetAmount)}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, goal.progressPct)}%`, backgroundColor: goal.color }} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{goal.progressPct.toFixed(1)}% saved</span>
                      {goal.targetDate && (
                        <span className={daysUntil(goal.targetDate) < 30 ? "text-amber-400" : ""}>
                          {daysUntil(goal.targetDate) > 0 ? `${daysUntil(goal.targetDate)}d left` : "Past due"}
                        </span>
                      )}
                    </div>
                  </div>

                  {goal.status === "active" && goal.progressPct < 100 && (
                    <p className="text-xs text-muted-foreground">{formatCurrency(goal.targetAmount - goal.currentAmount)} remaining</p>
                  )}
                  {goal.status === "completed" && (
                    <div className="flex items-center gap-1 text-xs text-green-400"><Check className="w-3 h-3" /> Completed</div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
