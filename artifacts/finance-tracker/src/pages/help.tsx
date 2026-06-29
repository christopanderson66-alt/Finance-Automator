import { useState } from "react";
import {
  BookOpen, Wallet, ArrowRightLeft, Target, PieChart, Zap,
  LineChart, Flame, Car, Receipt, TrendingUp, ChevronRight,
  AlertCircle, CheckCircle2, Info, Lock, Building2, RefreshCw,
  Users, Tag, BarChart3, HelpCircle, Star, Shield, Lightbulb,
  FileText, KeyRound
} from "lucide-react";
import { cn } from "@/lib/utils";

type Section = {
  id: string;
  label: string;
  icon: React.ElementType;
};

const SECTIONS: Section[] = [
  { id: "start",       label: "Quick Start",         icon: Star },
  { id: "accounts",   label: "Bank Accounts",        icon: Wallet },
  { id: "transactions",label: "Transactions",        icon: ArrowRightLeft },
  { id: "tagging",    label: "Auto-Tagging",         icon: Zap },
  { id: "budgets",    label: "Budgets",              icon: Target },
  { id: "reports",    label: "Reports & P&L",        icon: BarChart3 },
  { id: "networth",   label: "Net Worth",            icon: LineChart },
  { id: "retirement", label: "Retirement & FIRE",    icon: Flame },
  { id: "goals",      label: "Savings Goals",        icon: TrendingUp },
  { id: "mileage",    label: "Mileage Tracker",      icon: Car },
  { id: "taxes",      label: "Tax Estimator",        icon: Receipt },
  { id: "users",      label: "User Management",      icon: Users },
  { id: "livedata",   label: "Going Live",           icon: Shield },
];

function Callout({ type, children }: { type: "info" | "warning" | "success" | "tip"; children: React.ReactNode }) {
  const styles = {
    info:    { bg: "bg-blue-500/10 border-blue-500/30",   icon: Info,          iconClass: "text-blue-400" },
    warning: { bg: "bg-amber-500/10 border-amber-500/30", icon: AlertCircle,   iconClass: "text-amber-400" },
    success: { bg: "bg-green-500/10 border-green-500/30", icon: CheckCircle2,  iconClass: "text-green-400" },
    tip:     { bg: "bg-purple-500/10 border-purple-500/30",icon: Lightbulb,    iconClass: "text-purple-400" },
  }[type];
  const Icon = styles.icon;
  return (
    <div className={cn("flex gap-3 border rounded-lg p-4 my-4 text-sm", styles.bg)}>
      <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", styles.iconClass)} />
      <div className="text-muted-foreground leading-relaxed">{children}</div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 mb-6">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-sm font-bold text-primary">{n}</div>
      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-foreground mb-1">{title}</h4>
        <div className="text-sm text-muted-foreground leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="px-1.5 py-0.5 bg-muted border border-border rounded text-xs font-mono">{children}</kbd>;
}

function SectionHeader({ icon: Icon, title, subtitle }: { icon: React.ElementType; title: string; subtitle: string }) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-lg bg-primary/20 flex items-center justify-center">
          <Icon className="w-5 h-5 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
      </div>
      <p className="text-muted-foreground text-sm">{subtitle}</p>
      <div className="mt-4 border-t border-border" />
    </div>
  );
}

function QuickStart() {
  return (
    <div>
      <SectionHeader icon={Star} title="Quick Start Guide" subtitle="Get up and running in under 10 minutes." />

      <h3 className="font-semibold text-foreground mb-3">Demo Credentials (sample data loaded)</h3>
      <div className="grid grid-cols-2 gap-3 mb-6">
        {[
          { role: "Admin (You — John)", user: "john", note: "Full access to all 5 companies + personal" },
          { role: "Spouse (Sarah)", user: "sarah", note: "Sees personal + Anderson Leasing only" },
        ].map((c) => (
          <div key={c.user} className="border border-border rounded-lg p-4 bg-card">
            <p className="text-xs text-muted-foreground mb-1">{c.role}</p>
            <div className="flex items-center gap-2 mb-2">
              <KeyRound className="w-3.5 h-3.5 text-muted-foreground" />
              <code className="text-sm font-mono text-foreground">username: {c.user}</code>
            </div>
            <div className="flex items-center gap-2 mb-2">
              <Lock className="w-3.5 h-3.5 text-muted-foreground" />
              <code className="text-sm font-mono text-foreground">password: Demo1234!</code>
            </div>
            <p className="text-xs text-muted-foreground">{c.note}</p>
          </div>
        ))}
      </div>

      <Callout type="success">
        The app is pre-loaded with 6 months of sample data across all 5 companies — 231 transactions, budgets, net worth entries, retirement profile, savings goals, mileage logs, and subscription tracking. Explore freely before connecting real bank accounts.
      </Callout>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Your 5 Companies</h3>
      <div className="space-y-2 mb-6">
        {[
          { name: "Amazing Blue Inc",          color: "#3b82f6", desc: "Main holding company — consulting revenue from Meridian Group, Apex Solutions" },
          { name: "Amazing Blue Services LLC", color: "#06b6d4", desc: "Service contracts — Pinnacle Mgmt, Summit Corp, Rivera Group" },
          { name: "Amazing Blue Express LLC",  color: "#8b5cf6", desc: "Freight & trucking — NorTex Logistics, Gulf Carriers" },
          { name: "Anderson Leasing LLC",      color: "#f59e0b", desc: "Fleet leasing income — visible to Sarah's account" },
          { name: "Fargo Fluids LLC",          color: "#10b981", desc: "Chemical supply — PetroChem, Gulf Energy, BayouChem" },
        ].map((e) => (
          <div key={e.name} className="flex items-start gap-3 border border-border rounded-lg p-3 bg-card">
            <div className="w-3 h-3 rounded-full mt-0.5 flex-shrink-0" style={{ backgroundColor: e.color }} />
            <div>
              <p className="text-sm font-medium text-foreground">{e.name}</p>
              <p className="text-xs text-muted-foreground">{e.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <h3 className="font-semibold text-foreground mb-4 mt-6">Recommended First-Week Workflow</h3>
      <Step n={1} title="Explore the sample data">Browse the Dashboard, Transactions, Reports, and P&L tabs to see how the app looks with real data. Everything shown is fake but realistic.</Step>
      <Step n={2} title="Connect your first bank account">Go to Accounts → Connect Account. Use Plaid to link Chase Business. Start with one account to test the flow.</Step>
      <Step n={3} title="Set up Auto-Tagging rules">Go to Business → Auto-Tagging. Add rules for recurring merchants (Shell, Amazon, QuickBooks). This pre-classifies future transactions automatically.</Step>
      <Step n={4} title="Classify your first month of real transactions">Go to Transactions. Click each transaction to assign it to the right entity (company) and mark tax-deductible ones.</Step>
      <Step n={5} title="Set up budgets">Go to Budgets. Add monthly limits for your key spending categories. The dashboard will track progress.</Step>
      <Step n={6} title="Clear sample data when ready">Go to Settings → Data Management when you're ready to enter real data. This removes all sample transactions while keeping your settings and rules.</Step>
    </div>
  );
}

function BankAccountsSection() {
  return (
    <div>
      <SectionHeader icon={Wallet} title="Bank Accounts" subtitle="Connect your banks securely via Plaid — read-only, no credentials stored." />

      <Callout type="info">
        <strong>How Plaid works:</strong> Plaid is a bank-connection service used by thousands of finance apps. You log in to your bank through Plaid's secure window — your username/password never touches this app. We only receive read-only transaction data.
      </Callout>

      <h3 className="font-semibold text-foreground mb-4 mt-4">Connecting an Account</h3>
      <Step n={1} title="Go to Accounts page">Click <strong>Accounts</strong> in the left sidebar.</Step>
      <Step n={2} title="Click Connect Account">The Plaid Link window will open. Search for your bank by name.</Step>
      <Step n={3} title="Log in through Plaid">Enter your bank credentials in the Plaid window. These are sent directly to your bank — not stored here.</Step>
      <Step n={4} title="Select accounts">Plaid will show your accounts (checking, savings, credit card). Select the ones you want to track.</Step>
      <Step n={5} title="Sync transactions">After connecting, click <strong>Sync</strong> on the account card. Plaid pulls up to 24 months of transaction history.</Step>

      <Callout type="warning">
        <strong>Suggested connection order for your setup:</strong>
        <ol className="mt-2 space-y-1 list-decimal list-inside">
          <li>Chase Business Checking (Amazing Blue Inc)</li>
          <li>Chase Business Savings (Amazing Blue Inc)</li>
          <li>Connect remaining business accounts one by one</li>
          <li>Chase Personal Checking (last — keeps business clean)</li>
        </ol>
      </Callout>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Managing Accounts</h3>
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Sync</strong> — pulls fresh transactions from Plaid (do this weekly or when you know new transactions arrived)</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Disconnect</strong> — removes the bank connection and all associated transactions</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Balance display</strong> — shows current balance from your last sync, not real-time</span></li>
      </ul>

      <Callout type="tip">
        If Plaid credentials aren't configured, the app runs in demo mode with sample data. To go live, add <code className="text-xs font-mono bg-muted px-1 rounded">PLAID_CLIENT_ID</code> and <code className="text-xs font-mono bg-muted px-1 rounded">PLAID_SECRET</code> environment variables.
      </Callout>
    </div>
  );
}

function TransactionsSection() {
  return (
    <div>
      <SectionHeader icon={ArrowRightLeft} title="Transactions" subtitle="Classify, tag, and annotate every transaction across all your entities." />

      <h3 className="font-semibold text-foreground mb-3">Understanding the Transaction List</h3>
      <ul className="space-y-2 text-sm text-muted-foreground mb-6">
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Negative amounts</strong> (shown in green) = Income / credit to your account</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Positive amounts</strong> (shown in red/white) = Expense / debit from your account</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Entity dot</strong> — colored dot showing which company the transaction belongs to</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Tax leaf icon</strong> — indicates the transaction is marked tax-deductible</span></li>
      </ul>

      <h3 className="font-semibold text-foreground mb-4">Editing a Transaction</h3>
      <Step n={1} title="Click any transaction row">A slide-out panel opens with all editable fields.</Step>
      <Step n={2} title="Set the Entity">Choose which of your 5 companies this belongs to, or leave as Personal/None. This drives your P&L reports.</Step>
      <Step n={3} title="Set the Type">
        <ul className="mt-1 space-y-1">
          <li><strong>Business</strong> — appears in business P&L reports</li>
          <li><strong>Home</strong> — personal/household expenses</li>
          <li><strong>Uncategorized</strong> — needs review</li>
        </ul>
      </Step>
      <Step n={4} title="Set the Category">Choose from categories like Transportation, Office & Supplies, Insurance, etc.</Step>
      <Step n={5} title="Mark Tax Deductible">Toggle on for legitimate business deductions. These roll up in the Tax Estimator.</Step>
      <Step n={6} title="Add a Note">Optionally describe what the transaction was for — useful for receipts and audit trail.</Step>

      <Callout type="tip">
        <strong>Power tip — Filter before bulk-editing:</strong> Use the filter bar to narrow by date, entity, or type. This helps you focus on one company at a time (e.g., "show all uncategorized business transactions for Amazing Blue Express").
      </Callout>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Filters Available</h3>
      <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
        {["Date range","Entity (company)","Transaction type (Business/Home)","Category","Tax deductible only","Search by merchant"].map(f => (
          <div key={f} className="flex items-center gap-2 border border-border rounded px-3 py-2 bg-card">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
            <span className="text-xs">{f}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TaggingSection() {
  return (
    <div>
      <SectionHeader icon={Zap} title="Auto-Tagging Rules" subtitle="Set rules once — every matching transaction gets classified automatically, including past transactions." />

      <Callout type="success">
        <strong>This is the highest-leverage feature.</strong> Once you set up 20–30 rules for your most common merchants, 80%+ of all transactions will classify themselves. You only have to manually touch the unusual ones.
      </Callout>

      <h3 className="font-semibold text-foreground mb-4 mt-4">Creating a Rule</h3>
      <Step n={1} title="Go to Business → Auto-Tagging">Find it in the Business section of the left sidebar.</Step>
      <Step n={2} title="Click Add Rule">A dialog opens with the rule builder.</Step>
      <Step n={3} title="Enter a Merchant Pattern">Type a partial merchant name (case-insensitive). Examples:
        <ul className="mt-2 space-y-1 ml-4 list-disc">
          <li><code className="text-xs bg-muted px-1 rounded">Shell</code> — matches "Shell Oil", "Shell Gas Station", "Shell #4421"</li>
          <li><code className="text-xs bg-muted px-1 rounded">QuickBooks</code> — matches any QuickBooks billing</li>
          <li><code className="text-xs bg-muted px-1 rounded">Pilot Flying</code> — matches Pilot Flying J fuel stops</li>
        </ul>
      </Step>
      <Step n={4} title="Set Category, Entity, Type, Tax Deductible">These values will be applied to every matching transaction.</Step>
      <Step n={5} title="Save — rules apply retroactively">All existing transactions that match the pattern are updated immediately.</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Recommended Rules to Add First</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="text-left py-2 pr-4 font-medium">Pattern</th>
              <th className="text-left py-2 pr-4 font-medium">Category</th>
              <th className="text-left py-2 pr-4 font-medium">Entity</th>
              <th className="text-left py-2 font-medium">Tax Ded.</th>
            </tr>
          </thead>
          <tbody className="text-muted-foreground">
            {[
              ["Shell Oil","Transportation","Amazing Blue Inc","✓"],
              ["Pilot Flying J","Transportation","AB Express LLC","✓"],
              ["QuickBooks","Subscriptions","Amazing Blue Inc","✓"],
              ["Salesforce","Subscriptions","AB Services LLC","✓"],
              ["McLeod","Subscriptions","AB Express LLC","✓"],
              ["Progressive Commercial","Insurance","AB Express LLC","✓"],
              ["Geico Business","Insurance","Amazing Blue Inc","✓"],
              ["Univar Solutions","Office & Supplies","Fargo Fluids LLC","✓"],
              ["Amazon Business","Office & Supplies","Amazing Blue Inc","✓"],
              ["Comcast Business","Utilities","(any)","✓"],
              ["H-E-B","Food & Dining","(none/personal)","✗"],
              ["Direct Deposit","Income","(none/personal)","✗"],
            ].map(([p,c,e,t]) => (
              <tr key={p} className="border-b border-border/50">
                <td className="py-1.5 pr-4"><code className="bg-muted px-1 rounded text-xs">{p}</code></td>
                <td className="py-1.5 pr-4">{c}</td>
                <td className="py-1.5 pr-4">{e}</td>
                <td className="py-1.5">{t}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Callout type="tip">
        Rules are matched by substring — so "Shell" will match any transaction containing the word "Shell". Make rules specific enough to avoid false positives. If in doubt, preview which transactions would match before saving.
      </Callout>
    </div>
  );
}

function BudgetsSection() {
  return (
    <div>
      <SectionHeader icon={Target} title="Budgets" subtitle="Set spending limits per category. The dashboard shows progress with color-coded status bars." />

      <h3 className="font-semibold text-foreground mb-4">Creating a Budget</h3>
      <Step n={1} title="Go to Budgets">Click Budgets in the left sidebar.</Step>
      <Step n={2} title="Click Add Budget">Choose a category, set an amount, and select the period (monthly, weekly, yearly).</Step>
      <Step n={3} title="Set a Type filter">Leave blank for all transactions, or set to Business / Home to scope the budget to a specific type.</Step>
      <Step n={4} title="Watch the dashboard">The dashboard Summary section shows budget progress bars in green (under 75%), amber (75–90%), and red (over 90%).</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Budget Intelligence Alerts</h3>
      <p className="text-sm text-muted-foreground mb-3">The dashboard displays spending velocity warnings automatically:</p>
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">"73% used with 12 days left"</strong> — pace warning if you're on track to exceed budget</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Red bar</strong> — over budget this month</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Rollover</strong> — unspent budget can carry to next month (configurable per budget)</span></li>
      </ul>

      <Callout type="tip">
        Suggested starting budgets for your situation: Transportation $600/mo (home), Food & Dining $800/mo, Healthcare $400/mo, Entertainment $300/mo. Business budgets should be set per-category based on your historical averages from the P&L report.
      </Callout>
    </div>
  );
}

function ReportsSection() {
  return (
    <div>
      <SectionHeader icon={BarChart3} title="Reports & P&L" subtitle="Income vs expense charts, spending breakdowns, and per-entity profit & loss." />

      <h3 className="font-semibold text-foreground mb-3">Report Tabs</h3>
      <div className="space-y-3 mb-6">
        {[
          { tab: "Overview", desc: "6-month bar chart of income vs expenses. Toggle All / Home / Business." },
          { tab: "Spending Breakdown", desc: "Pie chart of spending by category for the selected month." },
          { tab: "P&L by Entity", desc: "Profit & Loss table per company, per month. Shows revenue, expenses, and net profit." },
          { tab: "Tax Summary", desc: "Total tax-deductible expenses by category, ready for your accountant." },
        ].map(({ tab, desc }) => (
          <div key={tab} className="border border-border rounded-lg p-3 bg-card">
            <p className="text-sm font-medium text-foreground mb-1">{tab}</p>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </div>
        ))}
      </div>

      <h3 className="font-semibold text-foreground mb-3 mt-4">P&L by Entity — How It Works</h3>
      <Callout type="info">
        The P&L report reads the <strong>Entity</strong> field on each transaction. This is why classifying transactions to the correct entity is so important — it's what makes the P&L accurate.
      </Callout>
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Revenue</strong> = transactions with negative amounts (income/credits)</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Expenses</strong> = transactions with positive amounts (debits)</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span><strong className="text-foreground">Net Profit</strong> = Revenue − Expenses per entity per month</span></li>
      </ul>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Sample P&L (6-month totals from demo data)</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="text-left py-2 pr-4 font-medium">Entity</th>
              <th className="text-right py-2 pr-4 font-medium">Revenue</th>
              <th className="text-right py-2 pr-4 font-medium">Expenses</th>
              <th className="text-right py-2 font-medium">Net Profit</th>
            </tr>
          </thead>
          <tbody className="text-muted-foreground">
            {[
              ["Amazing Blue Inc",          "$621,500","$15,765","$605,735"],
              ["Amazing Blue Express LLC",  "$444,600","$49,585","$395,015"],
              ["Amazing Blue Services LLC", "$310,800","$4,962", "$305,838"],
              ["Fargo Fluids LLC",          "$248,500","$48,493","$200,007"],
              ["Anderson Leasing LLC",      "$146,800","$31,305","$115,495"],
              ["Personal",                  "$90,000", "$24,030","$65,970"],
            ].map(([e,r,x,p]) => (
              <tr key={e} className="border-b border-border/50">
                <td className="py-1.5 pr-4 text-foreground font-medium">{e}</td>
                <td className="py-1.5 pr-4 text-right text-green-400">{r}</td>
                <td className="py-1.5 pr-4 text-right">{x}</td>
                <td className="py-1.5 text-right text-green-400 font-semibold">{p}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground mt-2 italic">These are sample figures — replace with your real data when you connect live accounts.</p>
    </div>
  );
}

function NetWorthSection() {
  return (
    <div>
      <SectionHeader icon={LineChart} title="Net Worth Tracker" subtitle="Track assets and liabilities across all entities. See your total wealth over time." />

      <h3 className="font-semibold text-foreground mb-4">Adding Entries</h3>
      <Step n={1} title="Go to Planning → Net Worth">Click Net Worth in the Planning section of the sidebar.</Step>
      <Step n={2} title="Add an Asset">Click Add Entry. Set type to Asset. Choose a category (Real Estate, Checking, Investment, Vehicle, etc.).</Step>
      <Step n={3} title="Link to an Entity (optional)">For business assets, link to the correct company. This lets you see each LLC's asset base.</Step>
      <Step n={4} title="Add your Liabilities">Repeat for liabilities (mortgage, car loans, business loans). Enter as negative values — the app will display them correctly.</Step>
      <Step n={5} title="Update monthly">Re-enter updated balances each month to build a net worth trend chart.</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Asset Categories Available</h3>
      <div className="grid grid-cols-3 gap-2">
        {["Real Estate","Checking Account","Savings Account","Investment Account","Retirement Account","Vehicle","Business Equity","Life Insurance (CSV)","Other"].map(c => (
          <div key={c} className="border border-border rounded px-2 py-1.5 text-xs text-muted-foreground bg-card">{c}</div>
        ))}
      </div>

      <Callout type="tip">
        The demo data includes a complete net worth snapshot as of June 2026 — primary residence at $485k, all 5 business accounts, retirement accounts, vehicles, fleet assets, and all liabilities including the SBA loan. Use it as a template for your first real entry.
      </Callout>
    </div>
  );
}

function RetirementSection() {
  return (
    <div>
      <SectionHeader icon={Flame} title="Retirement & FIRE Calculator" subtitle="Project your retirement date. See when you hit your FIRE number and how much monthly income you can expect." />

      <h3 className="font-semibold text-foreground mb-4">Setting Up Your Profile</h3>
      <Step n={1} title="Go to Planning → Retirement & FIRE">Open the Retirement page.</Step>
      <Step n={2} title="Enter your current age and target retirement age">The demo is set to age 42, target 58 — 16 years to retire.</Step>
      <Step n={3} title="Set current retirement savings">Total of all retirement accounts (Solo 401k + SEP-IRA + Roth IRA + spouse 401k + HSA).</Step>
      <Step n={4} title="Set monthly contribution">How much you're adding to all retirement accounts combined each month.</Step>
      <Step n={5} title="Set target annual income in retirement">How much you want to spend per year in retirement. The calculator works backwards to find your FIRE number.</Step>
      <Step n={6} title="Adjust expected return % and inflation %">Default is 8% return, 3% inflation — conservative real return of ~5%.</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Managing Retirement Accounts</h3>
      <div className="space-y-2 mb-4">
        {[
          { type: "Solo 401(k)", limit: "$69,000/yr", note: "Best for self-employed with high income — employee + employer contributions" },
          { type: "SEP-IRA",     limit: "25% of net / $69k", note: "Simpler than Solo 401k, good for multiple entities" },
          { type: "Roth IRA",    limit: "$7,000/yr", note: "Tax-free growth — contribute if income allows" },
          { type: "HSA",         limit: "$4,150 self / $8,300 family", note: "Triple tax advantage — invest it, don't spend it" },
          { type: "Spouse 401(k)",limit: "$23,000/yr + match", note: "Maximize employer match first" },
        ].map(({ type, limit, note }) => (
          <div key={type} className="border border-border rounded-lg p-3 bg-card">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm font-medium text-foreground">{type}</p>
              <span className="text-xs text-primary font-mono">{limit}</span>
            </div>
            <p className="text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>

      <Callout type="info">
        <strong>Demo profile:</strong> Age 42 → target age 58, $399k saved, $6,800/month contribution, $180k target annual income, 8% return, Social Security $2,800/mo. At this pace, the FIRE number is projected to be reached around age 56–57.
      </Callout>
    </div>
  );
}

function GoalsSection() {
  return (
    <div>
      <SectionHeader icon={TrendingUp} title="Savings Goals" subtitle="Create named goals with target amounts and deadlines. Track progress with visual indicators." />

      <h3 className="font-semibold text-foreground mb-4">Creating a Goal</h3>
      <Step n={1} title="Go to Planning → Savings Goals">Open the Goals page.</Step>
      <Step n={2} title="Click Add Goal">Enter a name, target amount, and optional target date.</Step>
      <Step n={3} title="Set current amount saved">Enter how much you've already set aside for this goal.</Step>
      <Step n={4} title="Link to an entity (optional)">For business goals (e.g., new truck for AB Express), link to the correct company.</Step>
      <Step n={5} title="Update as you save">Edit the goal's current amount periodically to track progress.</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Demo Goals (use as templates)</h3>
      <div className="space-y-2">
        {[
          { name: "Business Emergency Fund (6-mo)", target: "$120,000", current: "$88,400", pct: 74 },
          { name: "New Fleet Vehicle – AB Express",  target: "$85,000",  current: "$42,000", pct: 49 },
          { name: "Family Vacation – Italy 2027",    target: "$18,000",  current: "$6,800",  pct: 38 },
          { name: "Down Payment – Rental Property",  target: "$120,000", current: "$34,000", pct: 28 },
          { name: "Shop Equipment – Fargo Fluids",   target: "$45,000",  current: "$22,000", pct: 49 },
        ].map(({ name, target, current, pct }) => (
          <div key={name} className="border border-border rounded-lg p-3 bg-card">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-foreground font-medium text-xs">{name}</span>
              <span className="text-muted-foreground text-xs">{current} / {target}</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MileageSection() {
  return (
    <div>
      <SectionHeader icon={Car} title="Mileage Tracker" subtitle="Log business drives per company. The app calculates your IRS deduction automatically." />

      <Callout type="info">
        <strong>2026 IRS standard mileage rate: $0.67/mile</strong> for business use. Every mile you log converts to a tax deduction. For your 5 companies, this adds up quickly.
      </Callout>

      <h3 className="font-semibold text-foreground mb-4">Logging a Trip</h3>
      <Step n={1} title="Go to Business → Mileage">Open the Mileage page.</Step>
      <Step n={2} title="Click Add Trip">Enter the date, start location, end location, number of miles, and purpose.</Step>
      <Step n={3} title="Select the entity">Choose which company the drive was for (this matters for the business deduction).</Step>
      <Step n={4} title="Save">The deduction amount ($0.67 × miles) is calculated automatically.</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Tips for Maximizing Mileage Deductions</h3>
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span>Log trips the same day — it's easy to forget exact miles later</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span>Include client meetings, bank runs, supply pickups, and site visits</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span>For AB Express LLC, truck mileage is a major deduction — log every load</span></li>
        <li className="flex gap-2"><ChevronRight className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" /><span>The purpose field is your documentation — be specific ("Client meeting – Meridian Group Q2 review")</span></li>
      </ul>
    </div>
  );
}

function TaxSection() {
  return (
    <div>
      <SectionHeader icon={Receipt} title="Tax Estimator" subtitle="See your estimated quarterly tax bill based on real P&L data. Never be surprised at tax time." />

      <h3 className="font-semibold text-foreground mb-3">How the Tax Estimator Works</h3>
      <p className="text-sm text-muted-foreground mb-4">The estimator reads your classified transactions and calculates estimated federal and self-employment tax. It is a planning tool — always verify with your CPA.</p>

      <div className="space-y-3 mb-6">
        {[
          { label: "Gross Revenue",      desc: "Sum of all income transactions (negative amounts) across all entities" },
          { label: "Tax Deductions",     desc: "Sum of all transactions marked tax-deductible" },
          { label: "Mileage Deduction",  desc: "Total miles logged × $0.67 IRS rate" },
          { label: "Net Taxable Income", desc: "Gross Revenue − Business Expenses − Mileage − Other deductions" },
          { label: "SE Tax (15.3%)",     desc: "Self-employment tax on net business income" },
          { label: "Federal Income Tax", desc: "Estimated based on 2026 brackets for your filing status" },
          { label: "Quarterly Payment",  desc: "Estimated amount per quarter (divide annual by 4)" },
        ].map(({ label, desc }) => (
          <div key={label} className="flex gap-3 border border-border rounded-lg p-3 bg-card">
            <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">{label}</p>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      <Callout type="warning">
        <strong>2026 Quarterly due dates:</strong> April 15, June 16, September 15, January 15, 2027. Mark these in your calendar and set aside money each month.
      </Callout>

      <h3 className="font-semibold text-foreground mb-3 mt-4">Maximizing Deductions</h3>
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" /><span>Mark all legitimate business expenses as tax-deductible (insurance, office supplies, subscriptions, fuel)</span></li>
        <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" /><span>Log all business mileage — use the Mileage Tracker</span></li>
        <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" /><span>Max out Solo 401(k) and SEP-IRA contributions — these reduce SE tax</span></li>
        <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 flex-shrink-0" /><span>Track home office deduction separately (not in this app — use Form 8829)</span></li>
      </ul>
    </div>
  );
}

function UsersSection() {
  return (
    <div>
      <SectionHeader icon={Users} title="User Management" subtitle="Manage admin and spouse accounts. Control which entities Sarah can see." />

      <h3 className="font-semibold text-foreground mb-3">Account Roles</h3>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-sm font-semibold text-foreground mb-2">Admin (John)</p>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Full access to all 5 companies</li>
            <li>• Can create and edit tagging rules</li>
            <li>• Can manage users and settings</li>
            <li>• Sees all transactions, reports, P&L</li>
            <li>• Manages retirement, net worth, goals</li>
          </ul>
        </div>
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-sm font-semibold text-foreground mb-2">Spouse (Sarah)</p>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Sees personal transactions</li>
            <li>• Sees Anderson Leasing (spouse-visible)</li>
            <li>• Cannot see other 4 companies</li>
            <li>• Cannot modify tagging rules</li>
            <li>• Limited to overview features</li>
          </ul>
        </div>
      </div>

      <h3 className="font-semibold text-foreground mb-4">Managing Spouse Visibility</h3>
      <Step n={1} title="Go to Settings">Open Settings from the left sidebar.</Step>
      <Step n={2} title="Find the Entity Visibility section">Each entity has a toggle — spouse visible on/off.</Step>
      <Step n={3} title="Toggle Anderson Leasing as spouse-visible">Sarah can see Anderson Leasing because it was set up that way. Toggle others on/off as needed.</Step>

      <h3 className="font-semibold text-foreground mb-4 mt-6">Adding / Removing Users</h3>
      <Step n={1} title="Go to Settings → Users">Scroll to the Users Management section.</Step>
      <Step n={2} title="Click Add User">Enter username, display name, password, and role (admin or spouse).</Step>
      <Step n={3} title="Share credentials with the person">They can log in immediately with the username and password you created.</Step>

      <Callout type="warning">
        There is currently one admin account (John). Do not delete the admin account — you will need to create a new admin first before removing the original one.
      </Callout>
    </div>
  );
}

function LiveDataSection() {
  return (
    <div>
      <SectionHeader icon={Shield} title="Going Live with Real Data" subtitle="When you're ready to switch from sample data to real bank connections." />

      <Callout type="warning">
        <strong>Before you go live:</strong> Remove all sample transactions first (Settings → Data Management → Clear Sample Data). Mixing sample and real transactions will distort your reports.
      </Callout>

      <h3 className="font-semibold text-foreground mb-4 mt-4">Step-by-Step Go-Live Checklist</h3>
      <Step n={1} title="Set up Plaid credentials">Add PLAID_CLIENT_ID and PLAID_SECRET in the app's environment secrets. Contact your Replit project admin if you don't have access to these settings.</Step>
      <Step n={2} title="Set up Auto-Tagging rules">Go to Business → Auto-Tagging and add all your rules BEFORE connecting banks. This way, your first sync will already be classified.</Step>
      <Step n={3} title="Clear sample data">Go to Settings → Data Management → Clear Sample Data. This removes the demo transactions while keeping your rules, budgets, categories, and user accounts.</Step>
      <Step n={4} title="Connect first bank account">Go to Accounts → Connect Account. Start with your primary business checking account.</Step>
      <Step n={5} title="Review and classify first sync">Go to Transactions. Filter by "uncategorized" and work through any transactions the auto-tagging rules didn't catch.</Step>
      <Step n={6} title="Connect remaining accounts one by one">Add your remaining Chase business accounts, then Wells Fargo, then personal accounts.</Step>
      <Step n={7} title="Update Net Worth with real balances">Go to Net Worth and update each entry with real account balances and current values.</Step>
      <Step n={8} title="Update Retirement profile">Go to Retirement & FIRE and enter your actual retirement account balances.</Step>
      <Step n={9} title="Set up weekly routine">Every Monday: sync accounts, review new transactions, check dashboard. Takes 10 minutes once the system is running smoothly.</Step>

      <h3 className="font-semibold text-foreground mb-3 mt-6">Demo Credentials to Change</h3>
      <Callout type="warning">
        Change the default demo passwords immediately when going live. Go to Settings → Users → edit each user's password. Use strong unique passwords — this app has access to your full financial picture.
      </Callout>

      <h3 className="font-semibold text-foreground mb-3 mt-4">Plaid Environment</h3>
      <div className="space-y-2 text-sm text-muted-foreground">
        <div className="flex gap-3 border border-border rounded-lg p-3 bg-card">
          <div><p className="text-foreground font-medium">Sandbox mode</p><p className="text-xs">Default — uses fake bank data. Good for testing the flow without real credentials.</p></div>
        </div>
        <div className="flex gap-3 border border-border rounded-lg p-3 bg-card">
          <div><p className="text-foreground font-medium">Production mode</p><p className="text-xs">Set PLAID_ENV=production in environment secrets. Required for real bank connections.</p></div>
        </div>
      </div>
    </div>
  );
}

const SECTION_CONTENT: Record<string, React.ReactNode> = {
  start:        <QuickStart />,
  accounts:     <BankAccountsSection />,
  transactions: <TransactionsSection />,
  tagging:      <TaggingSection />,
  budgets:      <BudgetsSection />,
  reports:      <ReportsSection />,
  networth:     <NetWorthSection />,
  retirement:   <RetirementSection />,
  goals:        <GoalsSection />,
  mileage:      <MileageSection />,
  taxes:        <TaxSection />,
  users:        <UsersSection />,
  livedata:     <LiveDataSection />,
};

export default function Help() {
  const [activeSection, setActiveSection] = useState("start");

  return (
    <div className="flex h-full">
      {/* Sidebar nav */}
      <div className="w-56 flex-shrink-0 border-r border-border overflow-y-auto bg-sidebar/30">
        <div className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">User Guide</h2>
          </div>
          <nav className="space-y-0.5">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left text-xs font-medium transition-colors",
                  activeSection === id
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto p-8">
          {SECTION_CONTENT[activeSection]}
        </div>
      </div>
    </div>
  );
}
