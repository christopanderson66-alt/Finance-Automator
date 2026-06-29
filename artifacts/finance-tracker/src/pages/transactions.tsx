import { useState } from "react";
import { useListTransactions, useUpdateTransaction, useListCategories, useListAccounts, getListTransactionsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Filter, ChevronLeft, ChevronRight, X, Tag } from "lucide-react";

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

function EditSheet({ tx, onClose }: {
  tx: { id: number; merchantName: string; amount: number; date: string; type: string; categoryId: number | null; note: string | null };
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: categories } = useListCategories();
  const updateTx = useUpdateTransaction();
  const [type, setType] = useState<TxType>(tx.type as TxType);
  const [categoryId, setCategoryId] = useState<number | null>(tx.categoryId);
  const [note, setNote] = useState(tx.note ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);
    updateTx.mutate(
      { id: tx.id, data: { type, categoryId, note: note || null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTransactionsQueryKey() });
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
          <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Transactions() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TxType | "">("");
  const [accountId, setAccountId] = useState<number | "">("");
  const [page, setPage] = useState(0);
  const [editTx, setEditTx] = useState<null | { id: number; merchantName: string; amount: number; date: string; type: string; categoryId: number | null; note: string | null }>(null);

  const limit = 20;
  const { data: accounts } = useListAccounts();
  const { data, isLoading } = useListTransactions({
    search: search || undefined,
    type: typeFilter || undefined,
    accountId: accountId || undefined,
    limit,
    offset: page * limit,
  });

  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground text-sm mt-1">{total} transaction{total !== 1 ? "s" : ""}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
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
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.accountName}</option>
            ))}
          </select>
        )}

        {(search || typeFilter || accountId) && (
          <button onClick={() => { setSearch(""); setTypeFilter(""); setAccountId(""); setPage(0); }} className="flex items-center gap-1 px-3 py-2 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-3.5 h-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4 animate-pulse">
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
            {(search || typeFilter) && <p className="mt-1 text-xs">Try clearing your filters</p>}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {data.transactions.map((tx) => (
              <button
                key={tx.id}
                onClick={() => setEditTx(tx)}
                className="w-full flex items-center gap-4 px-6 py-4 hover:bg-muted/30 transition-colors text-left"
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
