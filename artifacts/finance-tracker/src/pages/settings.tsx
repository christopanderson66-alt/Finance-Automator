import { useState } from "react";
import {
  useListCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Tag, Palette, X, Pencil, Trash2, Check, Grid3X3 } from "lucide-react";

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

const ICON_LABELS: Record<string, string> = {
  tag: "General", home: "Home", car: "Transport", utensils: "Food", "heart-pulse": "Health",
  "shopping-bag": "Shopping", zap: "Utilities", plane: "Travel", "book-open": "Education",
  "refresh-cw": "Subscriptions", briefcase: "Business", shield: "Insurance",
  film: "Entertainment", "trending-up": "Investments", "arrow-right-left": "Transfers",
};

function CategoryForm({
  initial,
  onSave,
  onCancel,
  saving,
  title,
}: {
  initial?: { name: string; color: string; icon: string };
  onSave: (data: { name: string; color: string; icon: string }) => void;
  onCancel: () => void;
  saving: boolean;
  title: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? PRESET_COLORS[0]);
  const [icon, setIcon] = useState(initial?.icon ?? PRESET_ICONS[0]);
  const [showIcons, setShowIcons] = useState(false);

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-medium">{title}</h3>

      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Name</label>
        <input
          type="text"
          placeholder="Category name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          autoFocus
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

      <div className="space-y-2">
        <button
          onClick={() => setShowIcons((v) => !v)}
          className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors"
        >
          <Grid3X3 className="w-3 h-3" />
          Icon: <span className="text-foreground font-medium ml-1">{ICON_LABELS[icon] ?? icon}</span>
          {showIcons ? " ▲" : " ▼"}
        </button>
        {showIcons && (
          <div className="flex flex-wrap gap-2">
            {PRESET_ICONS.map((ic) => (
              <button
                key={ic}
                onClick={() => { setIcon(ic); setShowIcons(false); }}
                title={ICON_LABELS[ic]}
                className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${icon === ic ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-muted-foreground"}`}
              >
                {ICON_LABELS[ic] ?? ic}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-3 pt-1">
        <button
          onClick={onCancel}
          className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => onSave({ name: name.trim(), color, icon })}
          disabled={saving || !name.trim()}
          className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

export default function Settings() {
  const queryClient = useQueryClient();
  const { data: categories, isLoading } = useListCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [showNewForm, setShowNewForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey() });

  const handleCreate = (data: { name: string; color: string; icon: string }) => {
    setSaving(true);
    createCategory.mutate(
      { data },
      {
        onSuccess: () => { invalidate(); setShowNewForm(false); setSaving(false); },
        onError: () => setSaving(false),
      }
    );
  };

  const handleUpdate = (id: number, data: { name: string; color: string; icon: string }) => {
    setSaving(true);
    updateCategory.mutate(
      { id, data },
      {
        onSuccess: () => { invalidate(); setEditId(null); setSaving(false); },
        onError: () => setSaving(false),
      }
    );
  };

  const handleDelete = (id: number) => {
    setSaving(true);
    deleteCategory.mutate(
      { id },
      {
        onSuccess: () => { invalidate(); setDeleteId(null); setSaving(false); },
        onError: () => setSaving(false),
      }
    );
  };

  const editCat = categories?.find((c) => c.id === editId);

  return (
    <div className="p-8 space-y-10 max-w-3xl">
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
            {categories && <span className="text-xs text-muted-foreground">({categories.length})</span>}
          </div>
          <button
            onClick={() => { setShowNewForm((v) => !v); setEditId(null); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-sm hover:bg-muted transition-colors"
          >
            {showNewForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showNewForm ? "Cancel" : "New Category"}
          </button>
        </div>

        {showNewForm && (
          <CategoryForm
            title="Create Category"
            onSave={handleCreate}
            onCancel={() => setShowNewForm(false)}
            saving={saving}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3 animate-pulse">
                  <div className="w-3 h-3 rounded-full bg-muted" />
                  <div className="h-4 w-24 bg-muted rounded flex-1" />
                </div>
              ))
            : categories?.map((cat) => (
                <div key={cat.id}>
                  {editId === cat.id && editCat ? (
                    <CategoryForm
                      title="Edit Category"
                      initial={{ name: editCat.name, color: editCat.color, icon: editCat.icon }}
                      onSave={(data) => handleUpdate(cat.id, data)}
                      onCancel={() => setEditId(null)}
                      saving={saving}
                    />
                  ) : deleteId === cat.id ? (
                    <div className="bg-card border border-destructive/40 rounded-xl p-4 space-y-3">
                      <p className="text-sm font-medium text-foreground">Delete "{cat.name}"?</p>
                      <p className="text-xs text-muted-foreground">This will clear the category from all associated transactions. Budgets for this category will also be removed.</p>
                      <div className="flex gap-2">
                        <button onClick={() => setDeleteId(null)} className="flex-1 py-1.5 rounded-lg border border-border text-xs hover:bg-muted transition-colors">Cancel</button>
                        <button onClick={() => handleDelete(cat.id)} disabled={saving} className="flex-1 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-xs hover:opacity-90 disabled:opacity-50 transition-opacity">{saving ? "Deleting..." : "Delete"}</button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-card border border-border rounded-xl p-4 flex items-center gap-3 group">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="flex-1 text-sm font-medium text-foreground truncate min-w-0">{cat.name}</span>
                      {cat.isDefault
                        ? <span className="text-xs text-muted-foreground flex-shrink-0">Default</span>
                        : (
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => { setEditId(cat.id); setShowNewForm(false); setDeleteId(null); }}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              title="Edit"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => { setDeleteId(cat.id); setEditId(null); }}
                              className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )
                      }
                    </div>
                  )}
                </div>
              ))
          }
        </div>

        {!isLoading && !showNewForm && (
          <p className="text-xs text-muted-foreground">Hover a custom category to edit or delete it. Default categories cannot be removed.</p>
        )}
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
            <span className="flex items-center gap-1"><Check className="w-3 h-3 text-green-500" /> SOC 2 Type II certified</span>
            <span className="flex items-center gap-1"><Check className="w-3 h-3 text-green-500" /> 256-bit encryption</span>
            <span className="flex items-center gap-1"><Check className="w-3 h-3 text-green-500" /> Read-only access</span>
            <span className="flex items-center gap-1"><Check className="w-3 h-3 text-green-500" /> Trusted by 8,000+ apps</span>
          </div>
        </div>
      </section>
    </div>
  );
}
