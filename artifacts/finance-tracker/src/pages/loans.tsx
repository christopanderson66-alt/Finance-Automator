import { useState } from "react";
import { Plus, Building2, TrendingDown, DollarSign, ArrowLeftRight, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface Entity { id: number; name: string; color: string; }
interface Loan {
  id: number; entityId: number; borrowerEntityId: number | null;
  loanName: string; lenderName: string; loanType: string;
  originalPrincipal: string; currentBalance: string; interestRate: string;
  termMonths: number | null; startDate: string; maturityDate: string | null;
  monthlyPayment: string | null; nextPaymentDate: string | null;
  status: string; notes: string | null;
  entityName: string | null; entityColor: string | null;
}

const LOAN_TYPES: Record<string, string> = {
  external: "External (Bank/Lender)",
  inter_company: "Inter-Company",
  line_of_credit: "Line of Credit",
  equipment: "Equipment",
  real_estate: "Real Estate",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-500/20 text-green-400 border-green-500/30",
  paid_off: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  defaulted: "bg-red-500/20 text-red-400 border-red-500/30",
};

function fmt(n: string | number) {
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function pct(balance: string, principal: string) {
  const p = Number(principal);
  if (p === 0) return 0;
  return Math.round(((p - Number(balance)) / p) * 100);
}

function LoanModal({
  open, onClose, entities, editLoan,
}: {
  open: boolean; onClose: () => void; entities: Entity[]; editLoan?: Loan;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState({
    entityId: editLoan?.entityId?.toString() ?? "",
    borrowerEntityId: editLoan?.borrowerEntityId?.toString() ?? "",
    loanName: editLoan?.loanName ?? "",
    lenderName: editLoan?.lenderName ?? "",
    loanType: editLoan?.loanType ?? "external",
    originalPrincipal: editLoan?.originalPrincipal ?? "",
    currentBalance: editLoan?.currentBalance ?? "",
    interestRate: editLoan?.interestRate ?? "0",
    termMonths: editLoan?.termMonths?.toString() ?? "",
    startDate: editLoan?.startDate ?? "",
    maturityDate: editLoan?.maturityDate ?? "",
    monthlyPayment: editLoan?.monthlyPayment ?? "",
    nextPaymentDate: editLoan?.nextPaymentDate ?? "",
    status: editLoan?.status ?? "active",
    notes: editLoan?.notes ?? "",
  });

  const mutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const url = editLoan ? `/api/loans/${editLoan.id}` : "/api/loans";
      const method = editLoan ? "PATCH" : "POST";
      const r = await fetch(url, {
        method, credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          entityId: Number(data.entityId),
          borrowerEntityId: data.borrowerEntityId ? Number(data.borrowerEntityId) : null,
          termMonths: data.termMonths ? Number(data.termMonths) : null,
        }),
      });
      if (!r.ok) throw new Error((await r.json() as { error: string }).error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      toast({ title: editLoan ? "Loan updated" : "Loan added" });
      onClose();
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const set = (k: keyof typeof form) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editLoan ? "Edit Loan" : "Add Loan"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Entity (Lender/Owner)</Label>
              <Select value={form.entityId} onValueChange={set("entityId")}>
                <SelectTrigger><SelectValue placeholder="Select entity" /></SelectTrigger>
                <SelectContent>
                  {entities.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Loan Type</Label>
              <Select value={form.loanType} onValueChange={set("loanType")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(LOAN_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {form.loanType === "inter_company" && (
            <div className="space-y-1.5">
              <Label>Borrower Entity</Label>
              <Select value={form.borrowerEntityId} onValueChange={set("borrowerEntityId")}>
                <SelectTrigger><SelectValue placeholder="Who borrowed?" /></SelectTrigger>
                <SelectContent>
                  {entities.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Loan Name</Label>
              <Input placeholder="Chase SBA Loan" value={form.loanName} onChange={e => setForm(f => ({ ...f, loanName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Lender Name</Label>
              <Input placeholder="Chase Bank" value={form.lenderName} onChange={e => setForm(f => ({ ...f, lenderName: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Original Principal ($)</Label>
              <Input type="number" placeholder="250000" value={form.originalPrincipal} onChange={e => setForm(f => ({ ...f, originalPrincipal: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Current Balance ($)</Label>
              <Input type="number" placeholder="180000" value={form.currentBalance} onChange={e => setForm(f => ({ ...f, currentBalance: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Interest Rate (%)</Label>
              <Input type="number" step="0.01" placeholder="6.5" value={form.interestRate} onChange={e => setForm(f => ({ ...f, interestRate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Term (months)</Label>
              <Input type="number" placeholder="120" value={form.termMonths} onChange={e => setForm(f => ({ ...f, termMonths: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Monthly Payment ($)</Label>
              <Input type="number" placeholder="2500" value={form.monthlyPayment} onChange={e => setForm(f => ({ ...f, monthlyPayment: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start Date</Label>
              <Input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Maturity Date</Label>
              <Input type="date" value={form.maturityDate} onChange={e => setForm(f => ({ ...f, maturityDate: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Next Payment Date</Label>
              <Input type="date" value={form.nextPaymentDate} onChange={e => setForm(f => ({ ...f, nextPaymentDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={set("status")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="paid_off">Paid Off</SelectItem>
                  <SelectItem value="defaulted">Defaulted</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Input placeholder="Optional notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
            <Button className="flex-1" onClick={() => mutation.mutate(form)} disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : editLoan ? "Save Changes" : "Add Loan"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Loans() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editLoan, setEditLoan] = useState<Loan | undefined>();
  const [entityFilter, setEntityFilter] = useState<string>("all");

  const { data: entities = [] } = useQuery<Entity[]>({
    queryKey: ["entities"],
    queryFn: async () => {
      const r = await fetch("/api/entities", { credentials: "include" });
      return r.json() as Promise<Entity[]>;
    },
  });

  const { data: loans = [], isLoading } = useQuery<Loan[]>({
    queryKey: ["loans"],
    queryFn: async () => {
      const r = await fetch("/api/loans", { credentials: "include" });
      return r.json() as Promise<Loan[]>;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`/api/loans/${id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error("Delete failed");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["loans"] }); toast({ title: "Loan removed" }); },
    onError: () => toast({ title: "Failed to delete", variant: "destructive" }),
  });

  const filtered = entityFilter === "all" ? loans : loans.filter(l => l.entityId === Number(entityFilter));
  const totalBalance = loans.reduce((s, l) => s + Number(l.currentBalance), 0);
  const totalPrincipal = loans.reduce((s, l) => s + Number(l.originalPrincipal), 0);
  const activeCount = loans.filter(l => l.status === "active").length;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Business Loans</h1>
          <p className="text-sm text-muted-foreground mt-1">Track debt across all entities</p>
        </div>
        {user?.role === "admin" && (
          <Button onClick={() => { setEditLoan(undefined); setShowModal(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Add Loan
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Outstanding", value: fmt(totalBalance), icon: DollarSign, color: "text-red-400" },
          { label: "Original Principal", value: fmt(totalPrincipal), icon: TrendingDown, color: "text-orange-400" },
          { label: "Active Loans", value: String(activeCount), icon: Building2, color: "text-blue-400" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
            <div className={`w-10 h-10 rounded-lg bg-muted flex items-center justify-center ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-xl font-bold">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button size="sm" variant={entityFilter === "all" ? "default" : "outline"} onClick={() => setEntityFilter("all")}>
          All ({loans.length})
        </Button>
        {entities.map(e => {
          const count = loans.filter(l => l.entityId === e.id).length;
          if (count === 0) return null;
          return (
            <Button key={e.id} size="sm" variant={entityFilter === e.id.toString() ? "default" : "outline"} onClick={() => setEntityFilter(e.id.toString())}>
              <span className="w-2 h-2 rounded-full mr-2 inline-block" style={{ backgroundColor: e.color }} />
              {e.name.split(" ")[0]} ({count})
            </Button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading loans...</div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl p-12 text-center">
          <Building2 className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium text-muted-foreground">No loans tracked yet</p>
          {user?.role === "admin" && (
            <Button className="mt-4" onClick={() => { setEditLoan(undefined); setShowModal(true); }}>
              <Plus className="w-4 h-4 mr-2" /> Add your first loan
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map(loan => {
            const paid = pct(loan.currentBalance, loan.originalPrincipal);
            return (
              <div key={loan.id} className="bg-card border border-border rounded-xl p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${loan.entityColor ?? "#6366f1"}20` }}>
                      {loan.loanType === "inter_company" ? (
                        <ArrowLeftRight className="w-4 h-4" style={{ color: loan.entityColor ?? "#6366f1" }} />
                      ) : (
                        <Building2 className="w-4 h-4" style={{ color: loan.entityColor ?? "#6366f1" }} />
                      )}
                    </div>
                    <div>
                      <p className="font-semibold">{loan.loanName}</p>
                      <p className="text-sm text-muted-foreground">{loan.lenderName} · {LOAN_TYPES[loan.loanType] ?? loan.loanType}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_COLORS[loan.status] ?? ""}`}>
                      {loan.status.replace("_", " ")}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-xs px-2 py-1 rounded bg-muted text-muted-foreground" style={{ borderLeft: `3px solid ${loan.entityColor ?? "#6366f1"}` }}>
                        {loan.entityName}
                      </span>
                    </div>
                    {user?.role === "admin" && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => { setEditLoan(loan); setShowModal(true); }}>
                          <ChevronDown className="w-3 h-3 mr-1" /> Edit
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => deleteMutation.mutate(loan.id)}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  {[
                    { label: "Balance", value: fmt(loan.currentBalance) },
                    { label: "Original", value: fmt(loan.originalPrincipal) },
                    { label: "Rate", value: `${Number(loan.interestRate).toFixed(2)}%` },
                    { label: "Payment", value: loan.monthlyPayment ? fmt(loan.monthlyPayment) + "/mo" : "—" },
                  ].map(({ label, value }) => (
                    <div key={label} className="bg-muted/40 rounded-lg p-2.5">
                      <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                      <p className="text-sm font-semibold">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{paid}% paid off</span>
                    {loan.maturityDate && <span>Matures {new Date(loan.maturityDate).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>}
                  </div>
                  <Progress value={paid} className="h-2" />
                </div>
                {loan.notes && <p className="text-xs text-muted-foreground mt-2 italic">{loan.notes}</p>}
              </div>
            );
          })}
        </div>
      )}

      <LoanModal open={showModal} onClose={() => setShowModal(false)} entities={entities} editLoan={editLoan} />
    </div>
  );
}
