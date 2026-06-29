import { useState } from "react";
import { useListCategories, useCreateCategory, getListCategoriesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Tag, Palette, X } from "lucide-react";

const PRESET_COLORS = [
  "#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444",
  "#8b5cf6", "#06b6d4", "#f97316", "#84cc16", "#ec4899",
  "#64748b", "#22c55e", "#0ea5e9", "#a78bfa", "#71717a",
];

const PRESET_ICONS = [
  "tag", "home", "car", "utensils", "heart-pulse", "shopping-bag",
  "zap", "plane", "book-open", "refresh-cw", "briefcase", "shield",
  "film", "trending-up", "arrow-right-left",
];

export default function Settings() {
  const queryClient = useQueryClient();
  const { data: categories, isLoading } = useListCategories();
  const createCategory = useCreateCategory();
  const [showNewForm, setShowNewForm] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [icon, setIcon] = useState(PRESET_ICONS[0]);
  const [saving, setSaving] = useState(false);

  const handleCreate = () => {
    if (!name.trim()) return;
    setSaving(true);
    createCategory.mutate(
      { data: { name: name.trim(), color, icon } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });
          setName("");
          setColor(PRESET_COLORS[0]);
          setIcon(PRESET_ICONS[0]);
          setShowNewForm(false);
          setSaving(false);
        },
        onError: () => setSaving(false),
      }
    );
  };

  return (
    <div className="p-8 space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your categories and preferences</p>
      </div>

      {/* Categories Section */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-muted-foreground" />
            <h2 className="font-semibold">Categories</h2>
          </div>
          <button
            onClick={() => setShowNewForm((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-sm hover:bg-muted transition-colors"
          >
            {showNewForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showNewForm ? "Cancel" : "New Category"}
          </button>
        </div>

        {showNewForm && (
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-medium">Create Category</h3>

            <div className="space-y-2">
              <label className="text-xs text-muted-foreground">Name</label>
              <input
                type="text"
                placeholder="Category name..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs text-muted-foreground flex items-center gap-1"><Palette className="w-3 h-3" /> Color</label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full transition-transform ${color === c ? "ring-2 ring-offset-2 ring-offset-card ring-primary scale-110" : "hover:scale-105"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setShowNewForm(false)}
                className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={saving || !name.trim()}
                className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {saving ? "Creating..." : "Create"}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-full bg-muted" />
                  <div className="h-4 w-24 bg-muted rounded" />
                </div>
              ))
            : categories?.map((cat) => (
                <div key={cat.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                  <span className="flex-1 text-sm font-medium text-foreground truncate min-w-0">{cat.name}</span>
                  {cat.isDefault && <span className="text-xs text-muted-foreground flex-shrink-0">Default</span>}
                </div>
              ))}
        </div>
      </section>

      {/* Plaid Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">Bank Connection</h2>
        </div>
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <p className="text-sm text-muted-foreground">
            This app uses Plaid to securely connect to your bank accounts. Plaid is read-only — it can view your balances and transactions but cannot move money or make changes to your account.
          </p>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">✓ SOC 2 Type II certified</span>
            <span className="flex items-center gap-1">✓ 256-bit encryption</span>
            <span className="flex items-center gap-1">✓ Read-only access</span>
            <span className="flex items-center gap-1">✓ Trusted by 8,000+ apps</span>
          </div>
        </div>
      </section>
    </div>
  );
}
