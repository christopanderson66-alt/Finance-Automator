import { useState } from "react";
import {
  TrendingUp, Lock, User, Eye, EyeOff,
  Wallet, BarChart2, Shield, Zap, Users, FileText,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

const FEATURES = [
  { icon: Wallet, label: "Bank sync via Plaid", desc: "Read-only, secure, automatic" },
  { icon: BarChart2, label: "Home & business tracking", desc: "5 LLCs + personal, all in one" },
  { icon: Shield, label: "Tax Fund & strategies", desc: "S-Corp, Solo 401k, Augusta Rule" },
  { icon: Zap, label: "Auto-tagging rules", desc: "Shell → Gas & Auto, Business, deductible" },
  { icon: Users, label: "Spouse access", desc: "Spouse view with a separate login" },
  { icon: FileText, label: "P&L, reports & FIRE", desc: "Money flow, retirement projection" },
];

function SetupForm() {
  const { toast } = useToast();
  const { refreshUser } = useAuth();
  const [form, setForm] = useState({ username: "", password: "", displayName: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const r = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: form.username, password: form.password, displayName: form.displayName }),
      });
      if (!r.ok) {
        const d = await r.json() as { error: string };
        throw new Error(d.error);
      }
      await refreshUser();
    } catch (err) {
      toast({ title: "Setup failed", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* What happens next */}
      <div className="bg-muted/50 rounded-lg p-3 space-y-1.5 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">After you create your account you'll:</p>
        <ol className="list-decimal list-inside space-y-1 ml-0.5">
          <li>Add your 5 LLCs as business entities</li>
          <li>Connect bank accounts via Plaid (or import CSV)</li>
          <li>Invite your spouse with her own login</li>
          <li>Set budgets, categories, auto-tagging rules</li>
          <li>Configure your retirement &amp; FIRE target</li>
        </ol>
        <p className="text-[11px] pt-0.5">A setup checklist will guide you through each step.</p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="displayName">Your name</Label>
          <Input
            id="displayName"
            placeholder="John Anderson"
            value={form.displayName}
            onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            placeholder="john"
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            required
          />
          <p className="text-[11px] text-muted-foreground">Lowercase, no spaces. Your wife will get her own username.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={show ? "text" : "password"}
              placeholder="Min 8 characters"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              required
              minLength={8}
            />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setShow((s) => !s)}>
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input
            id="confirm"
            type={show ? "text" : "password"}
            placeholder="Repeat password"
            value={form.confirm}
            onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Creating account…" : "Create admin account →"}
        </Button>
      </form>
    </div>
  );
}

function LoginForm() {
  const { login } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ username: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(form.username, form.password);
    } catch (err) {
      toast({ title: "Login failed", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="username">Username</Label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            id="username"
            className="pl-9"
            placeholder="your username"
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            id="password"
            type={show ? "text" : "password"}
            className="pl-9 pr-10"
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, username: form.username, password: e.target.value }))}
            required
          />
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setShow((s) => !s)}>
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export default function Login() {
  const { needsSetup } = useAuth();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 dark">
      <div className="w-full max-w-4xl flex gap-8 items-start">

        {/* Left: branding + feature list */}
        <div className="hidden lg:flex flex-col gap-6 flex-1 pt-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center flex-shrink-0">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">FinanceTracker</h1>
              <p className="text-xs text-muted-foreground">Home &amp; business · built for self-employed</p>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground mb-3">Everything in one place</p>
            {FEATURES.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex items-start gap-3 py-2.5 border-b border-border/40 last:border-0">
                <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-muted-foreground/60 leading-relaxed">
            Bank data synced read-only via Plaid. We never store credentials or move money.
            Your data stays private — no third-party sharing.
          </p>
        </div>

        {/* Right: login / setup card */}
        <div className="w-full max-w-sm mx-auto lg:mx-0">
          <div className="flex flex-col items-center mb-6 lg:hidden">
            <div className="w-12 h-12 rounded-xl bg-green-500 flex items-center justify-center mb-3">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">FinanceTracker</h1>
            <p className="text-xs text-muted-foreground mt-1">Home &amp; business finance</p>
          </div>

          <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
            <div className="mb-5">
              <h2 className="text-base font-semibold">
                {needsSetup ? "Create your admin account" : "Welcome back"}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {needsSetup
                  ? "You're the admin — your wife will get a separate spouse login."
                  : "Sign in to your FinanceTracker account."}
              </p>
            </div>
            {needsSetup ? <SetupForm /> : <LoginForm />}
          </div>
        </div>
      </div>
    </div>
  );
}
