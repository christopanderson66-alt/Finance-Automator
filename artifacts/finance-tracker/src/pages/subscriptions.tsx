import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  RefreshCw, ExternalLink, MoreHorizontal, CheckCircle2, Clock, XCircle, PauseCircle,
  DollarSign, TrendingDown, List,
} from "lucide-react";

interface Subscription {
  id: number;
  merchantName: string;
  estimatedMonthlyAmount: string | null;
  frequency: string | null;
  status: "active" | "cancel_requested" | "cancelled" | "paused";
  cancelUrl: string | null;
  notes: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

const STATUS_CONFIG = {
  active: { label: "Active", icon: CheckCircle2, color: "text-green-400", badge: "default" },
  cancel_requested: { label: "Cancel Requested", icon: Clock, color: "text-amber-400", badge: "secondary" },
  cancelled: { label: "Cancelled", icon: XCircle, color: "text-muted-foreground", badge: "outline" },
  paused: { label: "Paused", icon: PauseCircle, color: "text-blue-400", badge: "secondary" },
} as const;

type StatusFilter = "all" | "active" | "cancel_requested" | "cancelled";

async function apiFetch(path: string, options?: RequestInit) {
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? res.statusText);
  }
  if (res.status === 204) return null;
  return res.json();
}

export default function Subscriptions() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [editId, setEditId] = useState<number | null>(null);
  const [notesValue, setNotesValue] = useState("");

  const { data: subs = [], isLoading } = useQuery<Subscription[]>({
    queryKey: ["subscriptions"],
    queryFn: () => apiFetch("/subscriptions"),
  });

  const syncMutation = useMutation({
    mutationFn: () => apiFetch("/subscriptions/sync", { method: "POST" }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["subscriptions"] });
      toast({ title: "Synced from transactions", description: `${data.total} recurring found, ${data.new} new added` });
    },
    onError: (e) => toast({ title: "Sync failed", description: e.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: { id: number } & Partial<Subscription>) =>
      apiFetch(`/subscriptions/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["subscriptions"] }); setEditId(null); },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/subscriptions/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["subscriptions"] }); toast({ title: "Removed" }); },
  });

  const filtered = filter === "all" ? subs : subs.filter((s) => s.status === filter);
  const activeSubs = subs.filter((s) => s.status === "active");
  const cancelledSubs = subs.filter((s) => s.status === "cancelled");
  const totalMonthly = activeSubs.reduce((sum, s) => sum + (s.estimatedMonthlyAmount ? parseFloat(s.estimatedMonthlyAmount) : 0), 0);
  const totalSaved = cancelledSubs.reduce((sum, s) => sum + (s.estimatedMonthlyAmount ? parseFloat(s.estimatedMonthlyAmount) : 0), 0);

  const editingSub = subs.find((s) => s.id === editId);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Subscriptions</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Track recurring costs, manage cancellations, and see what you're saving
          </p>
        </div>
        <Button
          variant="outline" className="gap-2"
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
        >
          <RefreshCw className={`w-4 h-4 ${syncMutation.isPending ? "animate-spin" : ""}`} />
          Sync from Transactions
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-4 px-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Monthly Cost</p>
              <p className="text-xl font-bold">${totalMonthly.toFixed(2)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 px-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-green-500/10 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Monthly Savings</p>
              <p className="text-xl font-bold text-green-400">${totalSaved.toFixed(2)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 px-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <List className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Active Subscriptions</p>
              <p className="text-xl font-bold">{activeSubs.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        {(["all", "active", "cancel_requested", "cancelled"] as StatusFilter[]).map((s) => (
          <Button
            key={s}
            variant={filter === s ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(s)}
            className="capitalize"
          >
            {s === "all" ? "All" : s === "cancel_requested" ? "Cancel Requested" : s.charAt(0).toUpperCase() + s.slice(1)}
            <span className="ml-1.5 text-xs opacity-70">
              {s === "all" ? subs.length : subs.filter((x) => x.status === s).length}
            </span>
          </Button>
        ))}
      </div>

      {isLoading && <div className="text-center py-12 text-muted-foreground">Loading…</div>}

      {!isLoading && subs.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-3">
            <RefreshCw className="w-10 h-10 text-muted-foreground mx-auto" />
            <div>
              <p className="font-medium">No subscriptions tracked yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Click "Sync from Transactions" to detect recurring charges from your connected accounts
              </p>
            </div>
            <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending} className="gap-2">
              <RefreshCw className="w-4 h-4" />Sync from Transactions
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {filtered.map((sub) => {
          const sc = STATUS_CONFIG[sub.status] ?? STATUS_CONFIG.active;
          const StatusIcon = sc.icon;
          const monthly = sub.estimatedMonthlyAmount ? parseFloat(sub.estimatedMonthlyAmount) : null;

          return (
            <Card key={sub.id} className={sub.status === "cancelled" ? "opacity-60" : ""}>
              <CardContent className="py-3.5 px-5">
                <div className="flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium truncate">{sub.merchantName}</span>
                      <Badge
                        variant={sc.badge as "default" | "secondary" | "outline"}
                        className="text-xs gap-1"
                      >
                        <StatusIcon className="w-3 h-3" />
                        {sc.label}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {monthly != null ? `$${monthly.toFixed(2)}/month` : "Amount unknown"}
                      {sub.cancelledAt && ` · Cancelled ${new Date(sub.cancelledAt).toLocaleDateString()}`}
                      {sub.notes && ` · ${sub.notes}`}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {sub.cancelUrl && sub.status !== "cancelled" && (
                      <Button
                        size="sm" variant="outline"
                        className="gap-1.5 text-xs h-8"
                        onClick={() => window.open(sub.cancelUrl!, "_blank")}
                      >
                        <ExternalLink className="w-3 h-3" />Cancel Page
                      </Button>
                    )}

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="ghost" className="h-8 w-8">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {sub.status !== "cancel_requested" && sub.status !== "cancelled" && (
                          <DropdownMenuItem
                            onClick={() => updateMutation.mutate({ id: sub.id, status: "cancel_requested" })}
                          >
                            <Clock className="w-4 h-4 mr-2 text-amber-400" />Mark as Cancel Requested
                          </DropdownMenuItem>
                        )}
                        {sub.status !== "cancelled" && (
                          <DropdownMenuItem
                            onClick={() => updateMutation.mutate({ id: sub.id, status: "cancelled" })}
                          >
                            <XCircle className="w-4 h-4 mr-2 text-muted-foreground" />Mark as Cancelled
                          </DropdownMenuItem>
                        )}
                        {sub.status !== "active" && (
                          <DropdownMenuItem
                            onClick={() => updateMutation.mutate({ id: sub.id, status: "active" })}
                          >
                            <CheckCircle2 className="w-4 h-4 mr-2 text-green-400" />Mark as Active
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => { setEditId(sub.id); setNotesValue(sub.notes ?? ""); }}
                        >
                          Add / Edit Notes
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => deleteMutation.mutate(sub.id)}
                        >
                          Remove
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={editId !== null} onOpenChange={(o) => !o && setEditId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notes — {editingSub?.merchantName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <Label>Notes</Label>
            <Input
              placeholder="e.g. Cancellation confirmed via email"
              value={notesValue}
              onChange={(e) => setNotesValue(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditId(null)}>Cancel</Button>
            <Button
              onClick={() => editId && updateMutation.mutate({ id: editId, notes: notesValue })}
              disabled={updateMutation.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
