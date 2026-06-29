import { useState } from "react";
import { useListBudgets, useGetBudgetStatus, useCreateBudget, useUpdateBudget, useDeleteBudget, useListCategories, getListBudgetsQueryKey, getGetBudgetStatusQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Target, X, RefreshCcw } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function ProgressBar({ percent, effectiveAmount, amount, spent, rolloverAmount }: { percent: number; effectiveAmount: number; amount: number; spent: number; rolloverAmount?: number }) {
  const clamped = Math.min(100, percent);
  const color = percent >= 100 ? "bg-red-400" : percent >= 75 ? "bg-amber-500" : "bg-green-500";
  const textColor = percent >= 100 ? "text-red-400" : percent >= 75 ? "text-amber-500" : "text-green-500";
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{formatCurrency(spent)} spent</span>
        <span className={`font-medium ${textColor}`}>{percent}%</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden relative">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${clamped}%` }} />
        {rolloverAmount && rolloverAmount > 0 && effectiveAmount > 0 && (
          <div className="absolute right-0 top-0 h-full bg-indigo-500/30 rounded-r-full" style={{ width: `${Math.min(100, (rolloverAmount / effectiveAmount) * 100)}%` }} />
        )}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{formatCurrency(Math.max(0, effectiveAmount - spent))} remaining</span>
        <span className="flex items-center gap-1.5">
          {rolloverAmount && rolloverAmount > 0 ? (
            <span className="text-indigo-400">+{formatCurrency(rolloverAmount)} rolled over · </span>
          ) : null}
          {formatCurrency(amount)} budget
        </span>
      </div>
    </div>
  );
}

function BudgetModal({ initial, onClose }: { initial?: { id: number; categoryId: number; amount: number; period: string; type: string | null }; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: categories } = useListCategories();
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();

  const today = new Date().toISOString().split("T")[0];
  const [categoryId, setCategoryId] = useState<number | "">(initial?.categoryId ?? "");
  const [amount, setAmount] = useState(initial?.amount.toString() ?? "");
  const [period, setPeriod] = useState(initial?.period ?? "monthly");
  const [type, setType] = useState<string>(initial?.type ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    if (!categoryId || !amount) return;
    setSaving(true);
    const data = {
      categoryId: Number(categoryId),
      amount: parseFloat(amount),
      period: period as "monthly" | "weekly" | "yearly",
      startDate: today,
      type: (type || undefined) as "home" | "business" | undefined,
    };

    const onSuccess = () => {
      queryClient.invalidateQueries({ queryKey: getListBudgetsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetBudgetStatusQueryKey() });
      setSaving(false);
      onClose();
    };
    const onError = () => setSaving(false);

    if (initial) {
      updateBudget.mutate({ id: initial.id, data }, { onSuccess, onError });
    } else {
      createBudget.mutate({ data }, { onSuccess, onError });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{initial ? "Edit Budget" : "New Budget"}</h2>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value ? parseInt(e.target.value) : "")}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">Select category...</option>
            {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Budget Amount</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
            <input
              type="number"
              placeholder="0.00"
              value={amount}
              min="0"
              step="0.01"
              onChange={(e) => setAmount(e.target.value)}
              className="w-full pl-7 pr-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Period</label>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">For (optional)</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
              <option value="">Home & Business</option>
              <option value="home">Home only</option>
              <option value="business">Business only</option>
            </select>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving || !categoryId || !amount} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
            {saving ? "Saving..." : initial ? "Update" : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Budgets() {
  const queryClient = useQueryClient();
  const month = new Date().toISOString().slice(0, 7);
  const { data: budgetStatus, isLoading } = useGetBudgetStatus({ month });
  const { data: budgets } = useListBudgets();
  const deleteBudget = useDeleteBudget();
  const [showModal, setShowModal] = useState(false);
  const [editBudget, setEditBudget] = useState<{ id: number; categoryId: number; amount: number; period: string; type: string | null } | null>(null);
  const [togglingRollover, setTogglingRollover] = useState<number | null>(null);

  const handleDelete = (id: number) => {
    if (!confirm("Delete this budget?")) return;
    deleteBudget.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListBudgetsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBudgetStatusQueryKey() });
      },
    });
  };

  const handleToggleRollover = async (id: number, enabled: boolean) => {
    setTogglingRollover(id);
    await fetch(`${BASE}/api/budgets/${id}/rollover`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    queryClient.invalidateQueries({ queryKey: getGetBudgetStatusQueryKey() });
    setTogglingRollover(null);
  };

  const getBudgetDetails = (statusId: number) => budgets?.find((b) => b.id === statusId);

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Budgets</h1>
          <p className="text-muted-foreground text-sm mt-1">Track spending against your targets</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> New Budget
        </button>
      </div>

      {isLoading ? (
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-6 animate-pulse space-y-3">
              <div className="h-4 w-32 bg-muted rounded" />
              <div className="h-2 bg-muted rounded-full" />
            </div>
          ))}
        </div>
      ) : !budgetStatus || budgetStatus.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
            <Target className="w-6 h-6 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium">No budgets yet</p>
            <p className="text-sm text-muted-foreground mt-1">Create a budget to track spending by category.</p>
          </div>
          <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
            <Plus className="w-4 h-4" /> New Budget
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {budgetStatus.map((b) => {
            const details = getBudgetDetails(b.id);
            return (
              <div key={b.id} className="bg-card border border-border rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: b.categoryColor }} />
                    <div>
                      <p className="font-medium">{b.categoryName}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {b.period}{b.type ? ` · ${b.type}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => details && setEditBudget({ id: b.id, categoryId: details.categoryId, amount: details.amount, period: details.period, type: details.type ?? null })}
                      className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(b.id)} className="p-1.5 rounded hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <ProgressBar
                  percent={b.percentUsed}
                  effectiveAmount={(b as unknown as Record<string,number>).effectiveAmount ?? b.amount}
                  amount={b.amount}
                  spent={b.spent}
                  rolloverAmount={(b as unknown as Record<string,number>).rolloverAmount}
                />
                {/* Rollover toggle — only for monthly budgets */}
                {b.period === "monthly" && (
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <RefreshCcw className="w-3 h-3" />
                      <span>Roll over unspent budget each month</span>
                    </div>
                    <button
                      disabled={togglingRollover === b.id}
                      onClick={() => handleToggleRollover(b.id, !(b as unknown as Record<string,unknown>).rolloverEnabled)}
                      className={`relative w-9 h-5 rounded-full transition-colors ${(b as unknown as Record<string,unknown>).rolloverEnabled ? "bg-indigo-500" : "bg-muted"} flex-shrink-0`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${(b as unknown as Record<string,unknown>).rolloverEnabled ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showModal && <BudgetModal onClose={() => setShowModal(false)} />}
      {editBudget && <BudgetModal initial={editBudget} onClose={() => setEditBudget(null)} />}
    </div>
  );
}
