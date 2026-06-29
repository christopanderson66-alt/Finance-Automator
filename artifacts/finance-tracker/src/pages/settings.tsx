import { useState, useEffect } from "react";
import {
  useListCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  getListCategoriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Tag, Palette, X, Pencil, Trash2, Check, Grid3X3, Users, UserPlus, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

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

type AppUser = {
  id: number;
  username: string;
  displayName: string;
  role: string;
  createdAt: string;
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
            <button key={c} onClick={() => setColor(c)} className={`w-7 h-7 rounded-full transition-transform ${color === c ? "ring-2 ring-offset-2 ring-offset-card ring-primary scale-110" : "hover:scale-105"}`} style={{ backgroundColor: c }} />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <button onClick={() => setShowIcons((v) => !v)} className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors">
          <Grid3X3 className="w-3 h-3" />
          Icon: <span className="text-foreground font-medium ml-1">{ICON_LABELS[icon] ?? icon}</span>
          {showIcons ? " ▲" : " ▼"}
        </button>
        {showIcons && (
          <div className="flex flex-wrap gap-2">
            {PRESET_ICONS.map((ic) => (
              <button key={ic} onClick={() => { setIcon(ic); setShowIcons(false); }} title={ICON_LABELS[ic]} className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${icon === ic ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-muted-foreground"}`}>
                {ICON_LABELS[ic] ?? ic}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-3 pt-1">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button onClick={() => onSave({ name: name.trim(), color, icon })} disabled={saving || !name.trim()} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

function InviteUserForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) {
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"spouse" | "admin">("spouse");
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!displayName.trim() || !username.trim() || !password) {
      setError("All fields required"); return;
    }
    if (password.length < 8) { setError("Password must be 8+ characters"); return; }
    setSaving(true);
    setError("");
    try {
      const r = await fetch(`${BASE}/api/users/invite`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: displayName.trim(), username: username.trim(), password, role }),
      });
      const data = await r.json();
      if (!r.ok) { setError(data.error ?? "Failed"); }
      else { onSuccess(); }
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-medium">Invite User</h3>
      {error && <p className="text-xs text-destructive bg-destructive/10 rounded-lg px-3 py-2">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Display Name</label>
          <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Sarah Anderson" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" autoFocus />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Username</label>
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. sarah" className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Password</label>
          <div className="relative">
            <input type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 characters" className="w-full bg-background border border-border rounded-lg px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-1 focus:ring-ring" />
            <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value as "spouse" | "admin")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="spouse">Spouse — sees personal + Anderson Leasing</option>
            <option value="admin">Admin — sees everything</option>
          </select>
        </div>
      </div>
      <div className="flex gap-3 pt-1">
        <button onClick={onCancel} className="flex-1 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">Cancel</button>
        <button onClick={handleSubmit} disabled={saving} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity">
          {saving ? "Creating..." : "Create Account"}
        </button>
      </div>
    </div>
  );
}

function UsersSection() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    fetch(`${BASE}/api/users`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setUsers(d); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id: number) => {
    setDeleting(true);
    await fetch(`${BASE}/api/users/${id}`, { method: "DELETE", credentials: "include" });
    setDeleting(false);
    setDeleteId(null);
    load();
  };

  const ROLE_BADGE: Record<string, string> = {
    admin: "bg-indigo-500/10 text-indigo-400",
    spouse: "bg-pink-500/10 text-pink-400",
  };

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-muted-foreground" />
          <h2 className="font-semibold">Users</h2>
          {users.length > 0 && <span className="text-xs text-muted-foreground">({users.length})</span>}
        </div>
        <button
          onClick={() => setShowInvite((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-sm hover:bg-muted transition-colors"
        >
          {showInvite ? <X className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
          {showInvite ? "Cancel" : "Invite User"}
        </button>
      </div>

      {showInvite && (
        <InviteUserForm
          onSuccess={() => { setShowInvite(false); load(); }}
          onCancel={() => setShowInvite(false)}
        />
      )}

      {loading ? (
        <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-14 bg-card border border-border rounded-xl animate-pulse" />)}</div>
      ) : (
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id}>
              {deleteId === u.id ? (
                <div className="bg-card border border-destructive/40 rounded-xl p-4 space-y-3">
                  <p className="text-sm font-medium">Delete "{u.displayName}"?</p>
                  <p className="text-xs text-muted-foreground">This will immediately revoke their access. They will not be able to log in.</p>
                  <div className="flex gap-2">
                    <button onClick={() => setDeleteId(null)} className="flex-1 py-1.5 rounded-lg border border-border text-xs hover:bg-muted transition-colors">Cancel</button>
                    <button onClick={() => handleDelete(u.id)} disabled={deleting} className="flex-1 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-xs hover:opacity-90 disabled:opacity-50 transition-opacity">{deleting ? "Deleting..." : "Delete"}</button>
                  </div>
                </div>
              ) : (
                <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-3 group">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-semibold text-muted-foreground">{u.displayName.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{u.displayName}</p>
                    <p className="text-xs text-muted-foreground">@{u.username}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${ROLE_BADGE[u.role] ?? "bg-muted text-muted-foreground"}`}>{u.role}</span>
                  {u.id !== currentUser?.id && (
                    <button
                      onClick={() => setDeleteId(u.id)}
                      className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                      title="Delete user"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {u.id === currentUser?.id && <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100">You</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Spouse accounts can only see personal transactions and Anderson Leasing. Admin accounts see everything.</p>
    </section>
  );
}

export default function Settings() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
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
    createCategory.mutate({ data }, {
      onSuccess: () => { invalidate(); setShowNewForm(false); setSaving(false); },
      onError: () => setSaving(false),
    });
  };

  const handleUpdate = (id: number, data: { name: string; color: string; icon: string }) => {
    setSaving(true);
    updateCategory.mutate({ id, data }, {
      onSuccess: () => { invalidate(); setEditId(null); setSaving(false); },
      onError: () => setSaving(false),
    });
  };

  const handleDelete = (id: number) => {
    setSaving(true);
    deleteCategory.mutate({ id }, {
      onSuccess: () => { invalidate(); setDeleteId(null); setSaving(false); },
      onError: () => setSaving(false),
    });
  };

  const editCat = categories?.find((c) => c.id === editId);

  return (
    <div className="p-8 space-y-10 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage users, categories, and preferences</p>
      </div>

      {user?.role === "admin" && <UsersSection />}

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
          <CategoryForm title="Create Category" onSave={handleCreate} onCancel={() => setShowNewForm(false)} saving={saving} />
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
                    <CategoryForm title="Edit Category" initial={{ name: editCat.name, color: editCat.color, icon: editCat.icon }} onSave={(data) => handleUpdate(cat.id, data)} onCancel={() => setEditId(null)} saving={saving} />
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
                            <button onClick={() => { setEditId(cat.id); setShowNewForm(false); setDeleteId(null); }} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Edit"><Pencil className="w-3 h-3" /></button>
                            <button onClick={() => { setDeleteId(cat.id); setEditId(null); }} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete"><Trash2 className="w-3 h-3" /></button>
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
