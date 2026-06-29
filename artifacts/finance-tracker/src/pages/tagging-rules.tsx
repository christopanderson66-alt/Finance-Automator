import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Zap, Plus, Trash2, Pencil, X, Play, Check, ChevronDown } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Rule = {
  id: number;
  merchantPattern: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  entityId: number | null;
  entityName: string | null;
  txType: string | null;
  taxDeductible: boolean;
  enabled: boolean;
  createdAt: string;
};

type Category = { id: number; name: string; color: string };
type Entity = { id: number; name: string };

function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch(`${BASE}${url}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useState(() => { load(); });

  return { data, loading, reload: load };
}

function RuleForm({
  initial,
  categories,
  entities,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Partial<Rule>;
  categories: Category[];
  entities: Entity[];
  onSave: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [pattern, setPattern] = useState(initial?.merchantPattern ?? "");
  const [categoryId, setCategoryId] = useState<number | "">(initial?.categoryId ?? "");
  const [entityId, setEntityId] = useState<number | "">(initial?.entityId ?? "");
  const [txType, setTxType] = useState(initial?.txType ?? "");
  const [taxDeductible, setTaxDeductible] = useState(initial?.taxDeductible ?? false);
  const [applyRetro, setApplyRetro] = useState(true);

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Merchant Pattern (case-insensitive)</label>
        <input
          type="text"
          placeholder="e.g. Shell Oil, Amazon, Costco..."
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          autoFocus
        />
        <p className="text-xs text-muted-foreground">Matches any transaction whose merchant name contains this text.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value ? parseInt(e.target.value) : "")}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">No change</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Entity (Company)</label>
          <select
            value={entityId}
            onChange={(e) => setEntityId(e.target.value ? parseInt(e.target.value) : "")}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">No change</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Type</label>
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">No change</option>
            <option value="home">Home</option>
            <option value="business">Business</option>
            <option value="uncategorized">Uncategorized</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Tax Deductible</label>
          <button
            onClick={() => setTaxDeductible((v) => !v)}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${taxDeductible ? "border-green-500/50 bg-green-500/10 text-green-400" : "border-border text-muted-foreground"}`}
          >
            {taxDeductible ? <Check className="w-4 h-4" /> : <X className="w-4 h-4 opacity-40" />}
            {taxDeductible ? "Yes — tax deductible" : "Not deductible"}
          </button>
        </div>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={applyRetro}
          onChange={(e) => setApplyRetro(e.target.checked)}
          className="rounded"
        />
        <span className="text-sm text-muted-foreground">Apply to all existing matching transactions</span>
      </label>

      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button
          onClick={() => onSave({ merchantPattern: pattern.trim(), categoryId: categoryId || null, entityId: entityId || null, txType: txType || null, taxDeductible, applyRetroactively: applyRetro })}
          disabled={saving || !pattern.trim()}
          className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {saving ? "Saving..." : "Save Rule"}
        </button>
      </div>
    </div>
  );
}

export default function TaggingRules() {
  const { user } = useAuth();
  const { data: rules, reload: reloadRules } = useFetch<Rule[]>("/api/tagging-rules");
  const { data: categories } = useFetch<Category[]>("/api/categories");
  const { data: entities } = useFetch<Entity[]>("/api/entities");

  const [showNew, setShowNew] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);
  const [lastResult, setLastResult] = useState<{ applied: number; rules: number } | null>(null);

  const isAdmin = user?.role === "admin";

  const handleCreate = async (data: Record<string, unknown>) => {
    setSaving(true);
    try {
      const r = await fetch(`${BASE}/api/tagging-rules`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await r.json();
      if (data.applyRetroactively && result.applied != null) {
        setLastResult({ applied: result.applied, rules: 1 });
      }
      setShowNew(false);
      reloadRules();
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (id: number, data: Record<string, unknown>) => {
    setSaving(true);
    try {
      const r = await fetch(`${BASE}/api/tagging-rules/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await r.json();
      if (data.applyRetroactively && result.applied != null) {
        setLastResult({ applied: result.applied, rules: 1 });
      }
      setEditId(null);
      reloadRules();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this rule?")) return;
    await fetch(`${BASE}/api/tagging-rules/${id}`, { method: "DELETE", credentials: "include" });
    reloadRules();
  };

  const handleToggle = async (rule: Rule) => {
    await fetch(`${BASE}/api/tagging-rules/${rule.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    reloadRules();
  };

  const handleApplyAll = async () => {
    setApplyingAll(true);
    try {
      const r = await fetch(`${BASE}/api/tagging-rules/apply-all`, { method: "POST", credentials: "include" });
      const result = await r.json();
      setLastResult(result);
      reloadRules();
    } finally {
      setApplyingAll(false);
    }
  };

  const editRule = rules?.find((r) => r.id === editId);

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Auto-Tagging Rules</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Automatically classify transactions by merchant name — set category, company, type, and tax status in one rule.
          </p>
        </div>
        {isAdmin && (
          <div className="flex gap-2 flex-shrink-0">
            <button
              onClick={handleApplyAll}
              disabled={applyingAll || !rules?.length}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors disabled:opacity-50"
              title="Re-apply all enabled rules to all existing transactions"
            >
              <Play className="w-3.5 h-3.5 text-green-500" />
              {applyingAll ? "Applying..." : "Apply All"}
            </button>
            <button
              onClick={() => { setShowNew((v) => !v); setEditId(null); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
            >
              {showNew ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showNew ? "Cancel" : "New Rule"}
            </button>
          </div>
        )}
      </div>

      {lastResult && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-green-400">
            <Zap className="w-3.5 h-3.5 inline mr-1.5" />
            Applied {lastResult.rules} rule{lastResult.rules !== 1 ? "s" : ""} — updated {lastResult.applied} transaction{lastResult.applied !== 1 ? "s" : ""}
          </p>
          <button onClick={() => setLastResult(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {showNew && isAdmin && (
        <RuleForm
          categories={categories ?? []}
          entities={entities ?? []}
          onSave={handleCreate}
          onCancel={() => setShowNew(false)}
          saving={saving}
        />
      )}

      {!rules?.length ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-3">
          <Zap className="w-10 h-10 mx-auto text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">No rules yet. Create one to auto-classify transactions by merchant name.</p>
          <p className="text-xs text-muted-foreground">Example: "Shell Oil" → Gas & Auto, Amazing Blue Express LLC, Business, Tax Deductible</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rules.map((rule) => (
            <div key={rule.id}>
              {editId === rule.id && editRule && isAdmin ? (
                <RuleForm
                  initial={editRule}
                  categories={categories ?? []}
                  entities={entities ?? []}
                  onSave={(data) => handleUpdate(rule.id, data)}
                  onCancel={() => setEditId(null)}
                  saving={saving}
                />
              ) : (
                <div className={`bg-card border rounded-xl px-4 py-3 flex items-center gap-3 ${rule.enabled ? "border-border" : "border-border/40 opacity-60"}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">"{rule.merchantPattern}"</span>
                      <span className="text-muted-foreground text-xs">→</span>
                      {rule.categoryName && (
                        <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-muted">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: rule.categoryColor ?? "#64748b" }} />
                          {rule.categoryName}
                        </span>
                      )}
                      {rule.entityName && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400">{rule.entityName}</span>
                      )}
                      {rule.txType && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 capitalize">{rule.txType}</span>
                      )}
                      {rule.taxDeductible && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-400">Tax Deductible</span>
                      )}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleToggle(rule)}
                        className={`px-2 py-1 rounded text-xs font-medium transition-colors ${rule.enabled ? "bg-green-500/10 text-green-400 hover:bg-green-500/20" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
                        title={rule.enabled ? "Disable rule" : "Enable rule"}
                      >
                        {rule.enabled ? "ON" : "OFF"}
                      </button>
                      <button
                        onClick={() => { setEditId(rule.id); setShowNew(false); }}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(rule.id)}
                        className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
