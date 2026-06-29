import { useState, useEffect } from "react";
import { CheckSquare, Square, ChevronDown, ChevronRight, RotateCcw } from "lucide-react";

const CY = new Date().getFullYear();

type CheckItem = { id: string; text: string; detail?: string; link?: string; linkLabel?: string };
type Section = { id: string; title: string; icon: string; items: CheckItem[] };
type Checklist = { id: string; title: string; subtitle: string; icon: string; sections: Section[] };

const CHECKLISTS: Checklist[] = [
  {
    id: "q4",
    title: `Q4 Year-End Checklist (${CY})`,
    subtitle: "Everything to do before December 31",
    icon: "🗓️",
    sections: [
      {
        id: "q4-retirement",
        title: "Retirement Contributions",
        icon: "🔥",
        items: [
          { id: "q4-r1", text: "Max out Solo 401(k) employee deferral by Dec 31", detail: `$23,500 employee limit for ${CY} (+$7,500 catch-up if 50+)` },
          { id: "q4-r2", text: "Decide SEP-IRA contribution amount (can be made by tax deadline)", detail: "Deadline: April 15 of following year (or Oct 15 with extension). Max = 25% of net SE income, up to $70k." },
          { id: "q4-r3", text: "Max out Roth IRA (you)", detail: `$7,000 limit for ${CY} (+$1,000 catch-up if 50+). Income limits apply.` },
          { id: "q4-r4", text: "Max out Spouse Roth IRA", detail: `$7,000 limit for ${CY}. Spousal IRA allowed if spouse has W-2 income.` },
          { id: "q4-r5", text: "Check HSA contributions for the year", detail: `$8,550 family limit for ${CY}` },
          { id: "q4-r6", text: "Review Roth conversion opportunity", detail: "Calculate remaining room in current tax bracket. Conversions must be completed by Dec 31." },
        ],
      },
      {
        id: "q4-taxes",
        title: "Tax Actions",
        icon: "📋",
        items: [
          { id: "q4-t1", text: "Make Q4 estimated tax payment (federal)", detail: `Due January 15, ${CY + 1}` },
          { id: "q4-t2", text: "Make Q4 estimated tax payment (state)", detail: `Due varies by state — check your state's deadline` },
          { id: "q4-t3", text: "Harvest tax losses in taxable brokerage accounts", detail: "Sell positions at a loss to offset capital gains. Beware 30-day wash sale rule." },
          { id: "q4-t4", text: "Accelerate deductible business expenses before Dec 31", detail: "Prepay software, equipment, supplies, travel — if you'll need them in Q1 anyway." },
          { id: "q4-t5", text: "Review QBI deduction eligibility for each LLC", detail: "20% deduction on qualified business income. Phases out at higher income levels." },
          { id: "q4-t6", text: "Verify all mileage logs are complete and documented", detail: "IRS requires date, destination, miles, and business purpose for each trip." },
          { id: "q4-t7", text: "Confirm home office square footage calculation", detail: "Regular and exclusive business use required. Simplified method: $5/sq ft, max 300 sq ft." },
        ],
      },
      {
        id: "q4-business",
        title: "Business (Each LLC)",
        icon: "🏢",
        items: [
          { id: "q4-b1", text: "Run P&L for each LLC — reconcile vs expected", detail: "Compare actuals to what you expected at the start of the year." },
          { id: "q4-b2", text: "Pay reasonable S-corp salary if applicable", detail: "Must pay reasonable compensation before year-end if entity is S-corp." },
          { id: "q4-b3", text: "Review accounts receivable — collect or write off uncollectable", detail: "Bad debts can be deductible if on accrual basis." },
          { id: "q4-b4", text: "Purchase needed equipment (Section 179 / bonus depreciation)", detail: "Asset must be placed in service by Dec 31 to count for this tax year." },
          { id: "q4-b5", text: "Review subscriptions and recurring business expenses — cancel unused", detail: "December is a great time to audit SaaS tools and vendor contracts." },
          { id: "q4-b6", text: "Check that all annual LLC filings / state reports are current", detail: "Annual reports, franchise taxes, registered agent fees." },
        ],
      },
      {
        id: "q4-estate",
        title: "Estate & Insurance",
        icon: "⚖️",
        items: [
          { id: "q4-e1", text: "Verify beneficiary designations on all retirement accounts and life insurance", detail: "These override your will. Check after any life change (marriage, birth, divorce)." },
          { id: "q4-e2", text: "Review umbrella policy coverage limit", detail: "Rule of thumb: cover at least your net worth." },
          { id: "q4-e3", text: "Ensure disability insurance covers current income level", detail: "Income should be updated if you had a significant income change this year." },
          { id: "q4-e4", text: "Review and update estate plan if needed", detail: "Especially important after major life changes: new LLC, home purchase, child, marriage." },
        ],
      },
    ],
  },
  {
    id: "annual",
    title: "Annual Financial Review",
    subtitle: "Do this together, once a year (January is ideal)",
    icon: "📊",
    sections: [
      {
        id: "ar-net-worth",
        title: "Net Worth & Investments",
        icon: "💰",
        items: [
          { id: "ar-nw1", text: "Record January 1st net worth snapshot", detail: "Assets minus liabilities. Benchmark to track year-over-year progress." },
          { id: "ar-nw2", text: "Rebalance retirement account allocations to target", detail: "If your target is 80/20 stocks/bonds and you've drifted, rebalance back." },
          { id: "ar-nw3", text: "Review each retirement account — performance vs benchmark", detail: "Is each account growing as expected? Are expense ratios reasonable?" },
          { id: "ar-nw4", text: "Calculate actual savings rate for prior year", detail: "Net cash saved ÷ gross income. Target 20%+ for accelerated FIRE." },
          { id: "ar-nw5", text: "Update FIRE progress — recalculate fire number", detail: "Income needs change over time. Recalculate with current target spending." },
        ],
      },
      {
        id: "ar-budgets",
        title: "Budget & Spending",
        icon: "🎯",
        items: [
          { id: "ar-b1", text: "Review last year's spending by category", detail: "Compare to budgets. Identify categories that consistently ran over." },
          { id: "ar-b2", text: "Update budget amounts for new year", detail: "Adjust for inflation, new expenses (child, home, vehicle), or income changes." },
          { id: "ar-b3", text: "Review and cancel unused subscriptions", detail: "Pull the full subscriptions list. Cancel anything unused or duplicated." },
          { id: "ar-b4", text: "Set savings goals for the year", detail: "Vacation fund, emergency fund top-up, down payment, etc." },
        ],
      },
      {
        id: "ar-business",
        title: "Business Review",
        icon: "🏢",
        items: [
          { id: "ar-bus1", text: "P&L review for each LLC — compare to prior year", detail: "Which LLCs are growing? Which need attention?" },
          { id: "ar-bus2", text: "Set revenue targets for each LLC", detail: "Write down the goal. It makes it real." },
          { id: "ar-bus3", text: "Review pricing for each business's services/products", detail: "Have costs gone up? Have competitors raised prices? When did you last raise?" },
          { id: "ar-bus4", text: "Review business insurance for each LLC", detail: "E&O, GL, cyber — still adequate coverage? Any new risks?" },
          { id: "ar-bus5", text: "Check business licenses and registrations are current", detail: "Annual reports, state filings, professional licenses, permits." },
        ],
      },
      {
        id: "ar-planning",
        title: "Planning & Protection",
        icon: "🛡️",
        items: [
          { id: "ar-p1", text: "Review life insurance coverage for both spouses", detail: "Rule of thumb: 10-12x income. Does it cover mortgage and kids through college?" },
          { id: "ar-p2", text: "Verify emergency fund covers 6 months of expenses", detail: "Recalculate if spending has changed significantly." },
          { id: "ar-p3", text: "Update contribution limits for new year", detail: `${CY + 1} limits will be announced in late ${CY}. Adjust payroll/contributions accordingly.` },
          { id: "ar-p4", text: "Review estate documents — are they still accurate?", detail: "Executor, guardianship, healthcare proxy, power of attorney." },
          { id: "ar-p5", text: "Discuss financial goals as a couple — are you aligned?", detail: "FIRE timeline, risk tolerance, spending priorities, next big purchase." },
          { id: "ar-p6", text: "Verify all critical documents are findable by your spouse", detail: "Account logins, insurance policies, tax returns, estate documents." },
        ],
      },
      {
        id: "ar-taxes",
        title: "Tax Prep",
        icon: "📋",
        items: [
          { id: "ar-tx1", text: "Gather all W-2s (spouse's employer)", detail: "Should arrive by January 31." },
          { id: "ar-tx2", text: "Gather 1099s for each LLC and investment accounts", detail: "1099-NEC (contractor income), 1099-INT, 1099-DIV, 1099-B." },
          { id: "ar-tx3", text: "Compile mileage logs for each LLC", detail: "Total business miles per entity for the year." },
          { id: "ar-tx4", text: "Gather home office records", detail: "Sq footage, rent/mortgage, utilities, internet." },
          { id: "ar-tx5", text: "Set up CPA meeting / tax prep appointment", detail: "Self-employed returns with multiple LLCs are complex. Don't wait until April." },
        ],
      },
    ],
  },
  {
    id: "quarterly",
    title: "Quarterly Routine",
    subtitle: "30 minutes every quarter keeps you on track",
    icon: "⏱️",
    sections: [
      {
        id: "qr-tasks",
        title: "Every Quarter (Q1: Apr · Q2: Jun · Q3: Sep · Q4: Jan)",
        icon: "📅",
        items: [
          { id: "qr-1", text: "Pay quarterly estimated taxes (federal + state)", detail: "Due Q1: Apr 15 · Q2: Jun 16 · Q3: Sep 15 · Q4: Jan 15" },
          { id: "qr-2", text: "Review P&L for each LLC — are we on track vs plan?", detail: "Catch surprises early. Adjust if a client churned or a big expense hit." },
          { id: "qr-3", text: "Check savings rate for the quarter", detail: "Total saved ÷ total income for the quarter." },
          { id: "qr-4", text: "Review FIRE progress — did the portfolio grow?", detail: "Update account balances in Retirement > Accounts." },
          { id: "qr-5", text: "Review budget adherence — any categories consistently over?", detail: "Adjust budgets or behavior for next quarter." },
          { id: "qr-6", text: "Log mileage, reconcile expense receipts", detail: "Easier quarterly than annually. Verify categorization in Transactions." },
          { id: "qr-7", text: "Check retirement account contribution pace", detail: "On track to max out by year end? Adjust if behind." },
        ],
      },
    ],
  },
];

const STORAGE_KEY = "checklist_state_v2";

function loadState(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"); } catch { return {}; }
}

function saveState(s: Record<string, boolean>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export default function Checklists() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => loadState());
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [activeList, setActiveList] = useState(CHECKLISTS[0].id);

  useEffect(() => { saveState(checked); }, [checked]);

  const toggle = (id: string) => setChecked((p) => ({ ...p, [id]: !p[id] }));
  const toggleCollapse = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));
  const reset = (listId: string) => {
    const cl = CHECKLISTS.find((c) => c.id === listId);
    if (!cl) return;
    const ids = cl.sections.flatMap((s) => s.items.map((i) => i.id));
    setChecked((p) => { const next = { ...p }; ids.forEach((id) => { delete next[id]; }); return next; });
  };

  const cl = CHECKLISTS.find((c) => c.id === activeList)!;
  const allItems = cl.sections.flatMap((s) => s.items);
  const doneCount = allItems.filter((i) => checked[i.id]).length;
  const totalCount = allItems.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="p-8 space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Financial Checklists</h1>
        <p className="text-muted-foreground text-sm mt-1">Year-end, annual review, and quarterly — all in one place. Progress saves automatically.</p>
      </div>

      {/* Checklist selector */}
      <div className="flex gap-2 flex-wrap">
        {CHECKLISTS.map((c) => (
          <button key={c.id} onClick={() => setActiveList(c.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${activeList === c.id ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:bg-muted"}`}>
            {c.icon} {c.title.split("(")[0].trim()}
          </button>
        ))}
      </div>

      {/* Progress */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold text-sm">{cl.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{cl.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-2xl font-bold">{pct}%</p>
              <p className="text-xs text-muted-foreground">{doneCount}/{totalCount} done</p>
            </div>
            <button onClick={() => reset(cl.id)} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors" title="Reset checklist">
              <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </div>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${pct === 100 ? "bg-green-500" : pct > 50 ? "bg-indigo-500" : "bg-indigo-500/60"}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Sections */}
      {cl.sections.map((section) => {
        const sectionDone = section.items.filter((i) => checked[i.id]).length;
        const isCollapsed = collapsed[section.id];
        return (
          <div key={section.id} className="bg-card border border-border rounded-xl overflow-hidden">
            <button onClick={() => toggleCollapse(section.id)} className="w-full flex items-center justify-between gap-3 p-5 hover:bg-muted/30 transition-colors text-left">
              <div className="flex items-center gap-2">
                <span className="text-base">{section.icon}</span>
                <span className="font-semibold text-sm">{section.title}</span>
                <span className="text-xs text-muted-foreground">({sectionDone}/{section.items.length})</span>
                {sectionDone === section.items.length && <span className="text-xs bg-green-500/15 text-green-500 px-1.5 py-0.5 rounded-full">Complete ✓</span>}
              </div>
              {isCollapsed ? <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
            </button>
            {!isCollapsed && (
              <div className="px-5 pb-5 space-y-2">
                {section.items.map((item) => (
                  <div key={item.id} className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer hover:bg-muted/40 transition-colors group ${checked[item.id] ? "opacity-60" : ""}`} onClick={() => toggle(item.id)}>
                    <div className="flex-shrink-0 mt-0.5">
                      {checked[item.id]
                        ? <CheckSquare className="w-4 h-4 text-green-500" />
                        : <Square className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${checked[item.id] ? "line-through text-muted-foreground" : ""}`}>{item.text}</p>
                      {item.detail && <p className="text-xs text-muted-foreground mt-0.5">{item.detail}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
