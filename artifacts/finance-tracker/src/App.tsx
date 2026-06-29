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
} from "lucide-react";
import { cn } from "@/lib/utils";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function Sidebar() {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/accounts", label: "Accounts", icon: Wallet },
    { href: "/transactions", label: "Transactions", icon: ArrowRightLeft },
    { href: "/budgets", label: "Budgets", icon: Target },
    { href: "/reports", label: "Reports", icon: PieChart },
    { href: "/subscriptions", label: "Subscriptions", icon: RefreshCw },
    { href: "/routines", label: "Routines", icon: CalendarClock },
    { href: "/import", label: "Import", icon: Upload },
    { href: "/settings", label: "Settings", icon: SettingsIcon },
  ];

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
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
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
                <Icon className="w-4 h-4" />
                {item.label}
              </div>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-sidebar-border">
        <p className="text-xs text-sidebar-foreground/40">Bank data via Plaid · Read-only</p>
      </div>
    </div>
  );
}

function MobileNav() {
  const [location] = useLocation();
  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/accounts", label: "Accounts", icon: Wallet },
    { href: "/transactions", label: "Transactions", icon: ArrowRightLeft },
    { href: "/budgets", label: "Budgets", icon: Target },
    { href: "/reports", label: "Reports", icon: PieChart },
  ];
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
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Layout>
            <Router />
          </Layout>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
