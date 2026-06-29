import { useState, useCallback } from "react";
import {
  useListTransactions,
  useUpdateTransaction,
  useListCategories,
  useListAccounts,
  useBulkUpdateTransactions,
  useAutoCategorizeTransactions,
  getListTransactionsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search, ChevronLeft, ChevronRight, X, Tag, Download, Sparkles,
  CheckSquare, Square, Loader2, Filter,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type TxType = "home" | "business" | "uncategorized";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Math.abs(n));
}

function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const TYPE_COLORS: Record<string, string> = {
  home: "bg-blue-500/10 text-blue-400",
  business: "bg-purple-500/10 text-purple-400",
  uncategorized: "bg-muted text-muted-foreground",
};

type Entity = { id: number; name: string };

// --- Edit Sheet ---
function EditSheet({ tx, onClose }: {
  tx: { id: number; merchantName: string; amount: number; date: string; type: string; categoryId: number | null; entityId?: number | null; taxDeductible?: boolean; note: string | null };
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: categories } = useListCategories();
  const updateTx = useUpdateTransaction();
  const [type, setType] = useState<TxType>(tx.type as TxType);
  const [categoryId, setCategoryId] = useState<number | null>(tx.categoryId);
  const [entityId, setEntityId] = useState<number | null>(tx.entityId ?? null);
  const [taxDeductible, setTaxDeductible] = useState(tx.taxDeductible ?? false);
  const [note, setNote] = useState(tx.note ?? "");
  const [saving, setSaving] = useState(false);
  const [entities, setEntities] = useState<Entity[]>([]);

  useState(() => {
    fetch(`${BASE}/api/entities`, { credentials: "include" })
      .then((r) => r.json())
      .then(setEntities)
      .catch(() => {});
  });

  const handleSave = () => {
    setSaving(true);
    updateTx.mutate(
      { id: tx.id, data: { type, categoryId, note: note || null } },
      {
        onSuccess: async () => {
          // Also patch entityId and taxDeductible (not in generated schema)
          await fetch(`${BASE}/api/transactions/${tx.id}`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type, categoryId, note: note || null, entityId, taxDeductible }),
          });
          queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          setSaving(false);
          onClose();
        },
        onError: () => setSaving(false),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="w-full max-w-md bg-card border-l border-border h-full overflow-y-auto p-6 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Edit Transaction</h2>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>

        <div className="bg-muted/40 rounded-lg p-4">
          <p className="font-medium">{tx.merchantName}</p>
          <p className="text-sm text-muted-foreground">{formatDate(tx.date)}</p>
          <p className="text-xl font-bold mt-2">{tx.amount < 0 ? "+" : ""}{formatCurrency(tx.amount)}</p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Type</label>
          <div className="flex gap-2">
            {(["home", "business", "uncategorized"] as TxType[]).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition-colors capitalize ${type === t ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-muted-foreground"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Company</label>
          <select
            value={entityId ?? ""}
            onChange={(e) => setEntityId(e.target.value ? parseInt(e.target.value) : null)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">Personal (no company)</option>
            {entities.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Category</label>
          <select
            value={categoryId ?? ""}
            onChange={(e) => setCategoryId(e.target.value ? parseInt(e.target.value) : null)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">Uncategorized</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Tax Deductible</label>
          <button
            onClick={() => setTaxDeductible((v) => !v)}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${taxDeductible ? "border-green-500/50 bg-green-500/10 text-green-400" : "border-border text-muted-foreground"}`}
          >
            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${taxDeductible ? "border-green-500 bg-green-500" : "border-muted-foreground"}`}>
              {taxDeductible && <X className="w-2.5 h-2.5 text-white" style={{ strokeWidth: 3 }} />}
            </div>
            {taxDeductible ? "Tax deductible — will appear in tax summary" : "Not tax deductible"}
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Note</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note..."
            rows={3}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
        </div>

        <div className="flex gap-3 mt-auto">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Bulk Action Bar ---
function BulkBar({ selected, onClear, onApply }: {
  selected: number[];
  onClear: () => void;
  onApply: (type: TxType | null, categoryId: number | null) => void;
}) {
  const { data: categories } = useListCategories();
  const [bulkType, setBulkType] = useState<TxType | "">("");
  const [bulkCat, setBulkCat] = useState<number | "">("");

  return (
    <div className="bg-primary/10 border border-primary/30 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3">
      <span className="text-sm font-medium text-primary">{selected.length} selected</span>
      <div className="flex-1 flex flex-wrap gap-2 items-center">
        <select
          value={bulkType}
          onChange={(e) => setBulkType(e.target.value as TxType | "")}
          className="bg-background border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none"
        >
          <option value="">Set type...</option>
          <option value="home">Home</option>
          <option value="business">Business</option>
          <option value="uncategorized">Uncategorized</option>
        </select>
        <select
          value={bulkCat}
          onChange={(e) => setBulkCat(e.target.value ? parseInt(e.target.value) : "")}
          className="bg-background border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none"
        >
          <option value="">Set category...</option>
          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button
          onClick={() => {
            if (!bulkType && bulkCat === "") return;
            onApply(bulkType || null, bulkCat !== "" ? bulkCat as number : null);
            setBulkType("");
            setBulkCat("");
          }}
          disabled={!bulkType && bulkCat === ""}
          className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          Apply
        </button>
      </div>
      <button onClick={onClear} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
        <X className="w-3 h-3" /> Clear
      </button>
    </div>
  );
}

// --- Main page ---
export default function Transactions() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TxType | "">("");
  const [accountId, setAccountId] = useState<number | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [editTx, setEditTx] = useState<null | { id: number; merchantName: string; amount: number; date: string; type: string; categoryId: number | null; note: string | null }>(null);
  const [aiRunning, setAiRunning] = useState(false);
  const [aiResult, setAiResult] = useState<{ categorized: number; skipped: number } | null>(null);

  const limit = 20;
  const { data: accounts } = useListAccounts();
  const bulkUpdate = useBulkUpdateTransactions();
  const autoCategorize = useAutoCategorizeTransactions();

  const { data, isLoading } = useListTransactions({
    search: search || undefined,
    type: typeFilter || undefined,
    accountId: accountId || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    limit,
    offset: page * limit,
  });

  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);
  const hasFilters = !!(search || typeFilter || accountId || dateFrom || dateTo);

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  }, [queryClient]);

  const handleSelectAll = () => {
    if (!data?.transactions) return;
    if (selected.length === data.transactions.length) {
      setSelected([]);
    } else {
      setSelected(data.transactions.map((t) => t.id));
    }
  };

  const handleToggle = (id: number) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleBulkApply = (type: TxType | null, categoryId: number | null) => {
    const body: { ids: number[]; type?: string; categoryId?: number | null } = { ids: selected };
    if (type) body.type = type;
    if (categoryId !== null) body.categoryId = categoryId;
    bulkUpdate.mutate(
      { data: { ids: selected, ...(type ? { type } : {}), ...(categoryId !== null ? { categoryId } : {}) } },
      {
        onSuccess: () => { invalidate(); setSelected([]); },
      }
    );
  };

  const handleExport = () => {
    const params = new URLSearchParams();
    if (typeFilter) params.set("type", typeFilter);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    window.open(`${BASE}/api/transactions/export?${params}`, "_blank");
  };

  const handleAiCategorize = () => {
    setAiRunning(true);
    setAiResult(null);
    autoCategorize.mutate(undefined, {
      onSuccess: (data) => { setAiResult(data); invalidate(); setAiRunning(false); },
      onError: () => setAiRunning(false),
    });
  };

  const clearAll = () => { setSearch(""); setTypeFilter(""); setAccountId(""); setDateFrom(""); setDateTo(""); setPage(0); setSelected([]); };

  const allSelected = !!data?.transactions.length && selected.length === data.transactions.length;

  return (
    <div className="p-8 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          <p className="text-muted-foreground text-sm mt-1">{total} transaction{total !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handleAiCategorize}
            disabled={aiRunning}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50"
            title="AI-categorize all uncategorized transactions"
          >
            {aiRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
            <span className="hidden sm:inline">Auto-Categorize</span>
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
            title="Export to CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      {/* AI result banner */}
      {aiResult && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-amber-400">
            <Sparkles className="w-3.5 h-3.5 inline mr-1.5" />
            AI categorized {aiResult.categorized} transaction{aiResult.categorized !== 1 ? "s" : ""}
            {aiResult.skipped > 0 ? ` · ${aiResult.skipped} didn't match a category` : ""}
          </p>
          <button onClick={() => setAiResult(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search merchants..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value as TxType | ""); setPage(0); }}
          className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="">All types</option>
          <option value="home">Home</option>
          <option value="business">Business</option>
          <option value="uncategorized">Uncategorized</option>
        </select>

        {accounts && accounts.length > 1 && (
          <select
            value={accountId}
            onChange={(e) => { setAccountId(e.target.value ? parseInt(e.target.value) : ""); setPage(0); }}
            className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.accountName}</option>)}
          </select>
        )}

        <div className="flex items-center gap-1">
          <Filter className="w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(0); }}
            className="bg-card border border-border rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            title="From date"
          />
          <span className="text-muted-foreground text-xs">–</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(0); }}
            className="bg-card border border-border rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            title="To date"
          />
        </div>

        {hasFilters && (
          <button onClick={clearAll} className="flex items-center gap-1 px-3 py-2 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Bulk bar */}
      {selected.length > 0 && (
        <BulkBar selected={selected} onClear={() => setSelected([])} onApply={handleBulkApply} />
      )}

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {/* Header with select-all */}
        {data?.transactions && data.transactions.length > 0 && (
          <div className="flex items-center gap-3 px-6 py-3 border-b border-border bg-muted/20">
            <button onClick={handleSelectAll} className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0">
              {allSelected ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
            </button>
            <span className="text-xs text-muted-foreground">
              {selected.length > 0 ? `${selected.length} selected` : "Select all"}
            </span>
          </div>
        )}

        {isLoading ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4 animate-pulse">
                <div className="w-4 h-4 bg-muted rounded flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 bg-muted rounded" />
                  <div className="h-3 w-32 bg-muted rounded" />
                </div>
                <div className="h-4 w-20 bg-muted rounded" />
              </div>
            ))}
          </div>
        ) : !data?.transactions.length ? (
          <div className="text-center py-16 text-muted-foreground text-sm">
            <Tag className="w-8 h-8 mx-auto mb-3 opacity-40" />
            <p>No transactions found</p>
            {hasFilters && <p className="mt-1 text-xs">Try clearing your filters</p>}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {data.transactions.map((tx) => (
              <div
                key={tx.id}
                className={`flex items-center gap-3 px-6 py-4 hover:bg-muted/20 transition-colors ${selected.includes(tx.id) ? "bg-primary/5" : ""}`}
              >
                <button
                  onClick={(e) => { e.stopPropagation(); handleToggle(tx.id); }}
                  className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                >
                  {selected.includes(tx.id)
                    ? <CheckSquare className="w-4 h-4 text-primary" />
                    : <Square className="w-4 h-4" />
                  }
                </button>
                <button
                  onClick={() => setEditTx({ id: tx.id, merchantName: tx.merchantName, amount: tx.amount, date: tx.date, type: tx.type as string, categoryId: tx.categoryId ?? null, note: tx.note ?? null })}
                  className="flex-1 flex items-center gap-3 text-left min-w-0"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{tx.merchantName}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDate(tx.date)}
                      {tx.accountName ? ` · ${tx.accountName}` : ""}
                      {tx.pending ? " · Pending" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {tx.categoryName && (
                      <span className="hidden md:block text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{tx.categoryName}</span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${TYPE_COLORS[tx.type]}`}>{tx.type}</span>
                    <span className={`text-sm font-semibold tabular-nums w-24 text-right ${tx.amount < 0 ? "text-green-500" : "text-foreground"}`}>
                      {tx.amount < 0 ? "+" : ""}{formatCurrency(tx.amount)}
                    </span>
                  </div>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="p-1.5 rounded border border-border hover:bg-muted disabled:opacity-40 transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="p-1.5 rounded border border-border hover:bg-muted disabled:opacity-40 transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {editTx && <EditSheet tx={editTx} onClose={() => setEditTx(null)} />}
    </div>
  );
}
