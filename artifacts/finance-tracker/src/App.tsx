import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Accounts from "@/pages/accounts";
import Transactions from "@/pages/transactions";
import Budgets from "@/pages/budgets";
import Reports from "@/pages/reports";
import Settings from "@/pages/settings";
import Import from "@/pages/import";
import Routines from "@/pages/routines";
import Subscriptions from "@/pages/subscriptions";
import Loans from "@/pages/loans";
import TaggingRules from "@/pages/tagging-rules";
import NetWorth from "@/pages/net-worth";
import Retirement from "@/pages/retirement";
import Goals from "@/pages/goals";
import Mileage from "@/pages/mileage";
import Taxes from "@/pages/taxes";
import Assets from "@/pages/assets";
import Scorecard from "@/pages/scorecard";
import CashFlow from "@/pages/cash-flow";
import DebtFreedom from "@/pages/debt-freedom";
import Insurance from "@/pages/insurance";
import Documents from "@/pages/documents";
import Checklists from "@/pages/checklists";
import BillCalendar from "@/pages/bill-calendar";
import Help from "@/pages/help";
import Guide from "@/pages/guide";
import Login from "@/pages/login";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Wallet,
  ArrowRightLeft,
  PieChart,
  Settings as SettingsIcon,
  Target,
  TrendingUp,
  Upload,
  CalendarClock,
  RefreshCw,
  Building2,
  LogOut,
  User,
  Zap,
  LineChart,
  Flame,
  Car,
  Receipt,
  ClipboardCheck,
  Waves,
  CreditCard,
  Shield,
  FolderOpen,
  ListChecks,
  CalendarDays,
  BookOpen,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "spouse"] },
      { href: "/accounts", label: "Accounts", icon: Wallet, roles: ["admin", "spouse"] },
      { href: "/transactions", label: "Transactions", icon: ArrowRightLeft, roles: ["admin", "spouse"] },
      { href: "/budgets", label: "Budgets", icon: Target, roles: ["admin", "spouse"] },
      { href: "/reports", label: "Reports", icon: PieChart, roles: ["admin", "spouse"] },
      { href: "/subscriptions", label: "Subscriptions", icon: RefreshCw, roles: ["admin", "spouse"] },
      { href: "/loans", label: "Loans", icon: Building2, roles: ["admin", "spouse"] },
      { href: "/bill-calendar", label: "Bill Calendar", icon: CalendarDays, roles: ["admin", "spouse"] },
    ],
  },
  {
    label: "Planning",
    items: [
      { href: "/scorecard", label: "Monthly Scorecard", icon: ClipboardCheck, roles: ["admin", "spouse"] },
      { href: "/cash-flow", label: "Cash Flow", icon: Waves, roles: ["admin", "spouse"] },
      { href: "/net-worth", label: "Net Worth", icon: LineChart, roles: ["admin", "spouse"] },
      { href: "/retirement", label: "Retirement & FIRE", icon: Flame, roles: ["admin", "spouse"] },
      { href: "/goals", label: "Savings Goals", icon: Target, roles: ["admin", "spouse"] },
      { href: "/debt-freedom", label: "Debt Freedom", icon: CreditCard, roles: ["admin", "spouse"] },
      { href: "/checklists", label: "Checklists", icon: ListChecks, roles: ["admin", "spouse"] },
    ],
  },
  {
    label: "Household",
    items: [
      { href: "/insurance", label: "Insurance", icon: Shield, roles: ["admin", "spouse"] },
      { href: "/documents", label: "Document Vault", icon: FolderOpen, roles: ["admin", "spouse"] },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/tagging-rules", label: "Auto-Tagging", icon: Zap, roles: ["admin"] },
      { href: "/mileage", label: "Mileage", icon: Car, roles: ["admin"] },
      { href: "/taxes", label: "Tax Estimator", icon: Receipt, roles: ["admin"] },
      { href: "/assets", label: "Assets & Debt", icon: Building2, roles: ["admin"] },
      { href: "/routines", label: "Routines", icon: CalendarClock, roles: ["admin"] },
      { href: "/import", label: "Import", icon: Upload, roles: ["admin"] },
    ],
  },
  {
    label: "",
    items: [
      { href: "/guide",    label: "Setup Guide", icon: FileText,     roles: ["admin", "spouse"] },
      { href: "/help",     label: "User Guide",  icon: BookOpen,     roles: ["admin", "spouse"] },
      { href: "/settings", label: "Settings",    icon: SettingsIcon, roles: ["admin", "spouse"] },
    ],
  },
];

function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  return (
    <div className="w-60 bg-sidebar border-r border-sidebar-border h-screen flex-shrink-0 flex flex-col hidden md:flex text-sidebar-foreground">
      <div className="p-6 pb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-green-500 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          <h1 className="text-base font-bold tracking-tight">FinanceTracker</h1>
        </div>
      </div>
      <nav className="flex-1 px-3 space-y-4 overflow-y-auto pb-4">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter((item) => user?.role && item.roles.includes(user.role));
          if (!visibleItems.length) return null;
          return (
            <div key={section.label} className="space-y-0.5">
              {section.label && (
                <p className="text-xs font-medium text-sidebar-foreground/30 uppercase tracking-wider px-3 py-1">{section.label}</p>
              )}
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive = location === item.href;
                return (
                  <Link key={item.href} href={item.href}>
                    <div
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors cursor-pointer text-sm font-medium",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      {item.label}
                    </div>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="p-4 border-t border-sidebar-border space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
            <User className="w-3.5 h-3.5 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate">{user?.displayName}</p>
            <p className="text-xs text-sidebar-foreground/40 capitalize">{user?.role}</p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-sidebar-foreground/40 hover:text-sidebar-foreground"
            onClick={logout}
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </Button>
        </div>
        <p className="text-xs text-sidebar-foreground/30">Bank data via Plaid · Read-only</p>
      </div>
    </div>
  );
}

function MobileNav() {
  const [location] = useLocation();
  const { user } = useAuth();
  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/accounts", label: "Accounts", icon: Wallet },
    { href: "/transactions", label: "Transactions", icon: ArrowRightLeft },
    { href: "/budgets", label: "Budgets", icon: Target },
    { href: "/reports", label: "Reports", icon: PieChart },
  ].filter(() => !!user);

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-sidebar border-t border-sidebar-border flex md:hidden z-50">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href} className="flex-1">
            <div className={cn("flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors", isActive ? "text-sidebar-foreground" : "text-sidebar-foreground/50")}>
              <Icon className="w-5 h-5" />
              <span className="hidden sm:block">{item.label}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-full bg-background overflow-hidden dark">
      <Sidebar />
      <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
        {children}
      </main>
      <MobileNav />
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/accounts" component={Accounts} />
      <Route path="/transactions" component={Transactions} />
      <Route path="/budgets" component={Budgets} />
      <Route path="/reports" component={Reports} />
      <Route path="/import" component={Import} />
      <Route path="/subscriptions" component={Subscriptions} />
      <Route path="/routines" component={Routines} />
      <Route path="/loans" component={Loans} />
      <Route path="/tagging-rules" component={TaggingRules} />
      <Route path="/net-worth" component={NetWorth} />
      <Route path="/retirement" component={Retirement} />
      <Route path="/goals" component={Goals} />
      <Route path="/mileage" component={Mileage} />
      <Route path="/taxes" component={Taxes} />
      <Route path="/assets" component={Assets} />
      <Route path="/scorecard" component={Scorecard} />
      <Route path="/cash-flow" component={CashFlow} />
      <Route path="/debt-freedom" component={DebtFreedom} />
      <Route path="/insurance" component={Insurance} />
      <Route path="/documents" component={Documents} />
      <Route path="/checklists" component={Checklists} />
      <Route path="/bill-calendar" component={BillCalendar} />
      <Route path="/guide" component={Guide} />
      <Route path="/help" component={Help} />
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppInner() {
  const { user, loading } = useAuth();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user && location !== "/guide") {
      navigate("/guide", { replace: true });
    }
  }, [user, loading, location, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center dark">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-green-500 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full bg-background dark">
        <Guide />
      </div>
    );
  }

  return (
    <Layout>
      <Router />
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppInner />
          </WouterRouter>
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
