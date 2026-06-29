import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Play, Trash2, Clock, Zap, Bell, CalendarClock, BarChart2, RefreshCw,
} from "lucide-react";

interface Routine {
  id: number;
  name: string;
  description: string | null;
  routineType: string;
  scheduleType: string;
  scheduleConfig: { hour?: number; minute?: number; dayOfWeek?: number; dayOfMonth?: number };
  config: Record<string, unknown>;
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  createdAt: string;
}

const ROUTINE_TYPES = [
  { value: "budget_alert", label: "Budget Alert", icon: Bell, description: "Alert when any budget exceeds a threshold" },
  { value: "uncategorized_review", label: "Uncategorized Review", icon: Zap, description: "Remind to classify uncategorized transactions" },
  { value: "weekly_summary", label: "Weekly Summary", icon: BarChart2, description: "Send weekly income/expense summary" },
  { value: "monthly_report", label: "Monthly Report", icon: CalendarClock, description: "Send monthly financial report" },
  { value: "monthly_digest", label: "Monthly Digest (Full)", icon: CalendarClock, description: "Comprehensive prior-month summary: income, expenses, savings rate, top categories, uncategorized count" },
  { value: "subscription_review", label: "Subscription Review", icon: RefreshCw, description: "Review active recurring subscriptions" },
];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function routineTypeLabel(type: string) {
  return ROUTINE_TYPES.find((t) => t.value === type)?.label ?? type;
}

function scheduleLabel(r: Routine) {
  const { scheduleType, scheduleConfig: c } = r;
  const time = `${String(c.hour ?? 9).padStart(2, "0")}:${String(c.minute ?? 0).padStart(2, "0")}`;
  if (scheduleType === "weekly") return `Every ${DAYS[c.dayOfWeek ?? 1]} at ${time}`;
  if (scheduleType === "monthly") return `Monthly on day ${c.dayOfMonth ?? 1} at ${time}`;
  return `Daily at ${time}`;
}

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

export default function Routines() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    routineType: "budget_alert",
    scheduleType: "daily",
    hour: 9,
    minute: 0,
    dayOfWeek: 1,
    dayOfMonth: 1,
    threshold: 80,
  });

  const { data: routines = [], isLoading } = useQuery<Routine[]>({
    queryKey: ["routines"],
    queryFn: () => apiFetch("/routines"),
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<Routine> & { scheduleConfig: object; config: object }) =>
      apiFetch("/routines", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["routines"] }); setOpen(false); toast({ title: "Routine created" }); },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) =>
      apiFetch(`/routines/${id}`, { method: "PATCH", body: JSON.stringify({ enabled }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["routines"] }),
  });

  const runMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/routines/${id}/run`, { method: "POST" }),
    onSuccess: (data) => toast({ title: "Routine executed", description: data?.result }),
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiFetch(`/routines/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["routines"] }); toast({ title: "Routine deleted" }); },
  });

  function handleCreate() {
    createMutation.mutate({
      name: form.name,
      routineType: form.routineType,
      scheduleType: form.scheduleType,
      scheduleConfig: {
        hour: form.hour,
        minute: form.minute,
        dayOfWeek: form.dayOfWeek,
        dayOfMonth: form.dayOfMonth,
      },
      config: form.routineType === "budget_alert" ? { threshold: form.threshold } : {},
      enabled: true,
    } as Parameters<typeof createMutation.mutate>[0]);
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Routines</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Scheduled tasks that alert you via Telegram on your chosen schedule
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="w-4 h-4" />New Routine</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Routine</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input
                  placeholder="e.g. Weekly Budget Check"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={form.routineType} onValueChange={(v) => setForm((f) => ({ ...f, routineType: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROUTINE_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        <div>
                          <div className="font-medium">{t.label}</div>
                          <div className="text-xs text-muted-foreground">{t.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {form.routineType === "budget_alert" && (
                <div className="space-y-1.5">
                  <Label>Alert Threshold (%)</Label>
                  <Input
                    type="number" min={1} max={100}
                    value={form.threshold}
                    onChange={(e) => setForm((f) => ({ ...f, threshold: parseInt(e.target.value, 10) || 80 }))}
                  />
                  <p className="text-xs text-muted-foreground">Alert when any budget is above this percentage</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Schedule</Label>
                  <Select value={form.scheduleType} onValueChange={(v) => setForm((f) => ({ ...f, scheduleType: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Time</Label>
                  <Select value={String(form.hour)} onValueChange={(v) => setForm((f) => ({ ...f, hour: parseInt(v, 10) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {HOURS.map((h) => (
                        <SelectItem key={h} value={String(h)}>
                          {String(h).padStart(2, "0")}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {form.scheduleType === "weekly" && (
                <div className="space-y-1.5">
                  <Label>Day of Week</Label>
                  <Select value={String(form.dayOfWeek)} onValueChange={(v) => setForm((f) => ({ ...f, dayOfWeek: parseInt(v, 10) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DAYS.map((d, i) => <SelectItem key={i} value={String(i)}>{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {form.scheduleType === "monthly" && (
                <div className="space-y-1.5">
                  <Label>Day of Month</Label>
                  <Input
                    type="number" min={1} max={28}
                    value={form.dayOfMonth}
                    onChange={(e) => setForm((f) => ({ ...f, dayOfMonth: parseInt(e.target.value, 10) || 1 }))}
                  />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={!form.name || createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create Routine"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading && (
        <div className="text-center py-12 text-muted-foreground">Loading routines…</div>
      )}

      {!isLoading && routines.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-3">
            <CalendarClock className="w-10 h-10 text-muted-foreground mx-auto" />
            <div>
              <p className="font-medium">No routines yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Create a routine to get scheduled alerts and summaries via Telegram
              </p>
            </div>
            <Button onClick={() => setOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />Create your first routine
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {routines.map((r) => {
          const TypeInfo = ROUTINE_TYPES.find((t) => t.value === r.routineType);
          const Icon = TypeInfo?.icon ?? Bell;
          return (
            <Card key={r.id} className={r.enabled ? "" : "opacity-60"}>
              <CardContent className="py-4 px-5">
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium truncate">{r.name}</span>
                      <Badge variant="secondary" className="text-xs">{routineTypeLabel(r.routineType)}</Badge>
                      {!r.enabled && <Badge variant="outline" className="text-xs">Paused</Badge>}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />{scheduleLabel(r)}
                      </span>
                      {r.lastRunAt && (
                        <span>Last run: {new Date(r.lastRunAt).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Switch
                      checked={r.enabled}
                      onCheckedChange={(v) => toggleMutation.mutate({ id: r.id, enabled: v })}
                    />
                    <Button
                      size="icon" variant="ghost"
                      onClick={() => runMutation.mutate(r.id)}
                      disabled={runMutation.isPending}
                      title="Run now"
                    >
                      <Play className="w-4 h-4" />
                    </Button>
                    <Button
                      size="icon" variant="ghost"
                      onClick={() => deleteMutation.mutate(r.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {routines.length > 0 && (
        <Card className="bg-muted/30 border-dashed">
          <CardContent className="py-4 px-5">
            <p className="text-xs text-muted-foreground">
              💬 Routines deliver alerts via Telegram. Make sure to connect your Telegram bot in{" "}
              <a href="/settings" className="underline">Settings</a> and send <code>/start</code> to your bot to begin receiving messages.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
