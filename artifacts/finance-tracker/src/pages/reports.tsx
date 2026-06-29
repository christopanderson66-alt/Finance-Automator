import { useState, useEffect, useRef } from "react";
import { useGetMonthlyReport, useGetSpendingByCategory } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ViewType = "all" | "home" | "business";
type ReportTab = "overview" | "pl" | "moneyflow";

type PLEntity = {
  entityId: number;
  entityName: string;
  months: Array<{ month: string; revenue: number; expenses: number; net: number; txCount: number }>;
};

type MoneyFlowNode = { id: string; name: string; amount: number; color: string };
type MoneyFlowLink = { source: string; target: string; value: number };
type MoneyFlowData = {
  month: string;
  sources: MoneyFlowNode[];
  targets: MoneyFlowNode[];
  links: MoneyFlowLink[];
  summary: { totalIncome: number; totalExpenses: number; savings: number };
};

type LayoutNode = MoneyFlowNode & { x: number; y: number; h: number };
type LayoutLink = MoneyFlowLink & { path: string; srcColor: string; tgtColor: string; gradId: string };

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatMonth(m: string) {
  const [year, month] = m.split("-");
  return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

// ─── Sankey layout constants ────────────────────────────────────────────
const SVG_W = 960;
const SVG_H = 540;
const PAD_Y = 20;
const NODE_W = 18;
const NODE_GAP = 10;
const LEFT_NODE_X = 210;
const RIGHT_NODE_X = 730;

function computeSankeyLayout(data: MoneyFlowData): {
  sourceNodes: LayoutNode[];
  targetNodes: LayoutNode[];
  links: LayoutLink[];
} {
  const { sources, targets, links, summary } = data;
  const total = summary.totalIncome;
  if (total <= 0 || sources.length === 0) return { sourceNodes: [], targetNodes: [], links: [] };

  const leftBarArea = SVG_H - PAD_Y * 2 - Math.max(0, sources.length - 1) * NODE_GAP;
  const rightBarArea = SVG_H - PAD_Y * 2 - Math.max(0, targets.length - 1) * NODE_GAP;

  let ly = PAD_Y;
  const sourceNodes: LayoutNode[] = sources.map((src) => {
    const h = Math.max(6, (src.amount / total) * leftBarArea);
    const node: LayoutNode = { ...src, x: LEFT_NODE_X, y: ly, h };
    ly += h + NODE_GAP;
    return node;
  });

  let ry = PAD_Y;
  const targetNodes: LayoutNode[] = targets.map((tgt) => {
    const h = Math.max(6, (tgt.amount / total) * rightBarArea);
    const node: LayoutNode = { ...tgt, x: RIGHT_NODE_X, y: ry, h };
    ry += h + NODE_GAP;
    return node;
  });

  const srcOffsets: Record<string, number> = {};
  const tgtOffsets: Record<string, number> = {};
  const layoutLinks: LayoutLink[] = [];

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    const srcNode = sourceNodes.find((n) => n.id === link.source);
    const tgtNode = targetNodes.find((n) => n.id === link.target);
    if (!srcNode || !tgtNode) continue;

    const lhSrc = (link.value / total) * leftBarArea;
    const lhTgt = (link.value / total) * rightBarArea;

    const srcOff = srcOffsets[link.source] ?? 0;
    const tgtOff = tgtOffsets[link.target] ?? 0;
    srcOffsets[link.source] = srcOff + lhSrc;
    tgtOffsets[link.target] = tgtOff + lhTgt;

    const x0 = LEFT_NODE_X + NODE_W;
    const y0t = srcNode.y + srcOff;
    const y0b = y0t + lhSrc;
    const x1 = RIGHT_NODE_X;
    const y1t = tgtNode.y + tgtOff;
    const y1b = y1t + lhTgt;
    const mx = (x0 + x1) / 2;

    const path = [
      `M ${x0} ${y0t}`,
      `C ${mx} ${y0t}, ${mx} ${y1t}, ${x1} ${y1t}`,
      `L ${x1} ${y1b}`,
      `C ${mx} ${y1b}, ${mx} ${y0b}, ${x0} ${y0b}`,
      "Z",
    ].join(" ");

    layoutLinks.push({
      ...link,
      path,
      srcColor: srcNode.color,
      tgtColor: tgtNode.color,
      gradId: `mf-grad-${i}`,
    });
  }

  return { sourceNodes, targetNodes, links: layoutLinks };
}

// ─── MoneyFlowTab ────────────────────────────────────────────────────────
function MoneyFlowTab({ view }: { view: ViewType }) {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [month, setMonth] = useState(defaultMonth);
  const [data, setData] = useState<MoneyFlowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ month });
    if (view !== "all") params.set("type", view);
    fetch(`${BASE}/api/reports/money-flow?${params}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [month, view]);

  const layout = data ? computeSankeyLayout(data) : null;
  const isEmpty = !layout || layout.sourceNodes.length === 0;

  function handleLinkEnter(link: LayoutLink, e: React.MouseEvent<SVGPathElement>) {
    setHoveredLink(`${link.source}-${link.target}`);
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    const scaleX = SVG_W / rect.width;
    const scaleY = SVG_H / rect.height;
    const svgX = (e.clientX - rect.left) * scaleX;
    const svgY = (e.clientY - rect.top) * scaleY;
    const srcNode = layout?.sourceNodes.find((n) => n.id === link.source);
    const tgtNode = layout?.targetNodes.find((n) => n.id === link.target);
    setTooltip({
      x: svgX,
      y: svgY,
      lines: [
        `${srcNode?.name ?? link.source}`,
        `→ ${tgtNode?.name ?? link.target}`,
        formatCurrency(link.value),
      ],
    });
  }

  function handleNodeEnter(node: LayoutNode) {
    setHoveredNode(node.id);
    setTooltip(null);
  }

  function handleClear() {
    setHoveredLink(null);
    setHoveredNode(null);
    setTooltip(null);
  }

  const LABEL_MAX = 20;
  function truncate(s: string) { return s.length > LABEL_MAX ? s.slice(0, LABEL_MAX - 1) + "…" : s; }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex items-center gap-4 flex-wrap">
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {data && (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-green-500 font-semibold">{formatCurrency(data.summary.totalIncome)} in</span>
            <span className="text-muted-foreground">→</span>
            <span className="text-red-400 font-semibold">{formatCurrency(data.summary.totalExpenses)} out</span>
            {data.summary.savings > 0 && (
              <>
                <span className="text-muted-foreground">·</span>
                <span className="text-green-500 font-semibold">{formatCurrency(data.summary.savings)} saved</span>
              </>
            )}
          </div>
        )}
        <span className="text-xs text-muted-foreground ml-auto hidden md:block">Hover over flows or nodes to highlight</span>
      </div>

      {/* Sankey */}
      <div className="bg-card border border-border rounded-xl p-6 overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Loading money flow…</div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground text-sm gap-2">
            <p className="font-semibold">No data for {month}</p>
            <p className="text-xs">Add or import transactions to see your money flow here.</p>
          </div>
        ) : (
          <div className="relative">
            {/* Column headers */}
            <div className="flex text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3" style={{ paddingLeft: LEFT_NODE_X + NODE_W + 8, paddingRight: SVG_W - RIGHT_NODE_X + 8 }}>
              <span style={{ marginLeft: -(LEFT_NODE_X + NODE_W + 8), width: LEFT_NODE_X }}>Income Sources</span>
              <span className="flex-1 text-right" style={{ marginRight: -(SVG_W - RIGHT_NODE_X - NODE_W) + 8 }}>Spending & Savings</span>
            </div>

            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full"
              style={{ minWidth: 600, maxHeight: 560 }}
              onMouseLeave={handleClear}
            >
              <defs>
                {layout!.links.map((link) => (
                  <linearGradient key={link.gradId} id={link.gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={link.srcColor} stopOpacity="0.6" />
                    <stop offset="100%" stopColor={link.tgtColor} stopOpacity="0.6" />
                  </linearGradient>
                ))}
              </defs>

              {/* ── Links ── */}
              {layout!.links.map((link) => {
                const key = `${link.source}-${link.target}`;
                const isHoveredLink = hoveredLink === key;
                const isNodeRelated = hoveredNode === link.source || hoveredNode === link.target;
                const anyHover = hoveredLink !== null || hoveredNode !== null;
                const dimmed = anyHover && !isHoveredLink && !isNodeRelated;
                return (
                  <path
                    key={key}
                    d={link.path}
                    fill={`url(#${link.gradId})`}
                    opacity={dimmed ? 0.06 : isHoveredLink ? 0.9 : isNodeRelated ? 0.65 : 0.32}
                    style={{ transition: "opacity 0.12s ease", cursor: "crosshair" }}
                    onMouseEnter={(e) => handleLinkEnter(link, e)}
                    onMouseLeave={() => { setHoveredLink(null); setTooltip(null); }}
                  />
                );
              })}

              {/* ── Source nodes (income) ── */}
              {layout!.sourceNodes.map((node) => {
                const isHov = hoveredNode === node.id;
                const anyHover = hoveredLink !== null || hoveredNode !== null;
                const dimmed = anyHover && !isHov && hoveredNode !== null;
                const mid = node.y + node.h / 2;
                const showAmt = node.h > 30;
                return (
                  <g
                    key={node.id}
                    onMouseEnter={() => handleNodeEnter(node)}
                    onMouseLeave={handleClear}
                    style={{ cursor: "default" }}
                  >
                    <rect
                      x={node.x}
                      y={node.y}
                      width={NODE_W}
                      height={node.h}
                      fill={node.color}
                      rx={3}
                      opacity={dimmed ? 0.25 : isHov ? 1 : 0.88}
                    />
                    {/* Name label */}
                    <text
                      x={node.x - 10}
                      y={showAmt ? mid - 7 : mid}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fontSize={11}
                      fontWeight={isHov ? 700 : 500}
                      fill={isHov ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))"}
                    >
                      {truncate(node.name)}
                    </text>
                    {/* Amount label */}
                    {showAmt && (
                      <text
                        x={node.x - 10}
                        y={mid + 9}
                        textAnchor="end"
                        dominantBaseline="middle"
                        fontSize={11}
                        fontWeight={700}
                        fill={node.color}
                        opacity={dimmed ? 0.3 : 1}
                      >
                        {formatCurrency(node.amount)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* ── Target nodes (expenses + savings) ── */}
              {layout!.targetNodes.map((node) => {
                const isHov = hoveredNode === node.id;
                const anyHover = hoveredLink !== null || hoveredNode !== null;
                const dimmed = anyHover && !isHov && hoveredNode !== null;
                const mid = node.y + node.h / 2;
                const showAmt = node.h > 30;
                return (
                  <g
                    key={node.id}
                    onMouseEnter={() => handleNodeEnter(node)}
                    onMouseLeave={handleClear}
                    style={{ cursor: "default" }}
                  >
                    <rect
                      x={node.x}
                      y={node.y}
                      width={NODE_W}
                      height={node.h}
                      fill={node.color}
                      rx={3}
                      opacity={dimmed ? 0.25 : isHov ? 1 : 0.88}
                    />
                    {/* Name label */}
                    <text
                      x={node.x + NODE_W + 10}
                      y={showAmt ? mid - 7 : mid}
                      textAnchor="start"
                      dominantBaseline="middle"
                      fontSize={11}
                      fontWeight={isHov ? 700 : 500}
                      fill={isHov ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))"}
                    >
                      {truncate(node.name)}
                    </text>
                    {/* Amount label */}
                    {showAmt && (
                      <text
                        x={node.x + NODE_W + 10}
                        y={mid + 9}
                        textAnchor="start"
                        dominantBaseline="middle"
                        fontSize={11}
                        fontWeight={700}
                        fill={node.color}
                        opacity={dimmed ? 0.3 : 1}
                      >
                        {formatCurrency(node.amount)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* ── Tooltip ── */}
              {tooltip && (
                <g>
                  <rect
                    x={Math.min(tooltip.x + 10, SVG_W - 170)}
                    y={Math.max(tooltip.y - 48, 4)}
                    width={158}
                    height={58}
                    rx={6}
                    fill="hsl(var(--card))"
                    stroke="hsl(var(--border))"
                    strokeWidth={1}
                  />
                  {tooltip.lines.map((line, i) => (
                    <text
                      key={i}
                      x={Math.min(tooltip.x + 20, SVG_W - 160)}
                      y={Math.max(tooltip.y - 32, 16) + i * 17}
                      fontSize={i === 2 ? 13 : 11}
                      fontWeight={i === 2 ? 700 : i === 0 ? 600 : 400}
                      fill={i === 2 ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))"}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              )}
            </svg>

            {/* Legend */}
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 pt-4 border-t border-border">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider w-full mb-1">Legend</span>
              {layout!.sourceNodes.map((n) => (
                <div key={n.id} className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: n.color }} />
                  <span className="text-xs text-muted-foreground">{n.name}</span>
                </div>
              ))}
              <div className="w-px h-3.5 bg-border self-center mx-1" />
              {layout!.targetNodes.map((n) => (
                <div key={n.id} className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: n.color }} />
                  <span className="text-xs text-muted-foreground">{n.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Summary cards */}
      {data && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Total Income</p>
            <p className="text-xl font-bold text-green-500 mt-1.5">{formatCurrency(data.summary.totalIncome)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {layout!.sourceNodes.length} source{layout!.sourceNodes.length !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Total Spending</p>
            <p className="text-xl font-bold text-red-400 mt-1.5">{formatCurrency(data.summary.totalExpenses)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {layout!.targetNodes.filter((n) => n.id !== "savings").length} categories
            </p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Net Saved</p>
            <p className={`text-xl font-bold mt-1.5 ${data.summary.savings >= 0 ? "text-green-500" : "text-red-400"}`}>
              {formatCurrency(data.summary.savings)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {data.summary.totalIncome > 0
                ? `${((data.summary.savings / data.summary.totalIncome) * 100).toFixed(1)}% savings rate`
                : "—"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── P&L Report ─────────────────────────────────────────────────────────
function PLReport() {
  const [plData, setPLData] = useState<PLEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState<number | "all">("all");

  useEffect(() => {
    fetch(`${BASE}/api/reports/pl?months=12`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setPLData(d.entities ?? []); setLoading(false); });
  }, []);

  const entitiesWithData = plData.filter((e) => e.months.length > 0);

  const allMonthsSet = new Set<string>();
  for (const e of entitiesWithData) {
    for (const m of e.months) allMonthsSet.add(m.month);
  }
  const allMonths = Array.from(allMonthsSet).sort();

  const displayEntity = selectedEntity === "all" ? null : plData.find((e) => e.entityId === selectedEntity);

  const chartData = (() => {
    if (displayEntity) {
      return displayEntity.months.map((m) => ({
        month: formatMonth(m.month),
        Revenue: m.revenue,
        Expenses: m.expenses,
        Net: m.net,
      }));
    }
    return allMonths.map((mo) => {
      const row: Record<string, unknown> = { month: formatMonth(mo) };
      let totalRevenue = 0, totalExpenses = 0;
      for (const e of entitiesWithData) {
        const mData = e.months.find((m) => m.month === mo);
        if (mData) {
          totalRevenue += mData.revenue;
          totalExpenses += mData.expenses;
        }
      }
      row.Revenue = totalRevenue;
      row.Expenses = totalExpenses;
      row.Net = totalRevenue - totalExpenses;
      return row;
    });
  })();

  const summaryEntities = displayEntity ? [displayEntity] : entitiesWithData;
  const totalRevenue = summaryEntities.reduce((s, e) => s + e.months.reduce((ms, m) => ms + m.revenue, 0), 0);
  const totalExpenses = summaryEntities.reduce((s, e) => s + e.months.reduce((ms, m) => ms + m.expenses, 0), 0);
  const totalNet = totalRevenue - totalExpenses;

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Loading P&L data…</div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <select
          value={selectedEntity}
          onChange={(e) => setSelectedEntity(e.target.value === "all" ? "all" : parseInt(e.target.value))}
          className="bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="all">All Companies (Combined)</option>
          {entitiesWithData.map((e) => <option key={e.entityId} value={e.entityId}>{e.entityName}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">Last 12 months · Transactions tagged to a company</span>
      </div>

      {entitiesWithData.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center text-muted-foreground text-sm space-y-2">
          <p className="font-medium">No business P&L data yet</p>
          <p className="text-xs">Tag transactions to a company in the Transactions page to see P&L here.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">12-Month Revenue</p>
              <p className="text-2xl font-bold text-green-500 mt-2">{formatCurrency(totalRevenue)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">12-Month Expenses</p>
              <p className="text-2xl font-bold text-red-400 mt-2">{formatCurrency(totalExpenses)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Net Profit</p>
              <p className={`text-2xl font-bold mt-2 ${totalNet >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(totalNet)}</p>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-sm font-semibold mb-6">Monthly P&L — {displayEntity?.entityName ?? "All Companies"}</h2>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: number, name: string) => [formatCurrency(v), name]} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }} />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "16px" }} />
                  <Bar dataKey="Revenue" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="hsl(0 84% 60%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {selectedEntity === "all" && entitiesWithData.length > 0 && (
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-border">
                <h2 className="text-sm font-semibold">By Company</h2>
              </div>
              <div className="divide-y divide-border">
                {entitiesWithData.map((e) => {
                  const rev = e.months.reduce((s, m) => s + m.revenue, 0);
                  const exp = e.months.reduce((s, m) => s + m.expenses, 0);
                  const net = rev - exp;
                  return (
                    <div key={e.entityId} className="flex items-center px-5 py-3.5 gap-4">
                      <p className="flex-1 text-sm font-medium">{e.entityName}</p>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Revenue</p>
                        <p className="text-sm font-semibold text-green-500 tabular-nums">{formatCurrency(rev)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Expenses</p>
                        <p className="text-sm font-semibold text-red-400 tabular-nums">{formatCurrency(exp)}</p>
                      </div>
                      <div className="text-right min-w-[90px]">
                        <p className="text-xs text-muted-foreground">Net</p>
                        <p className={`text-sm font-bold tabular-nums ${net >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(net)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Main Reports page ───────────────────────────────────────────────────
export default function Reports() {
  const [view, setView] = useState<ViewType>("all");
  const [reportTab, setReportTab] = useState<ReportTab>("overview");
  const month = new Date().toISOString().slice(0, 7);
  const params = { type: view === "all" ? undefined : view };

  const { data: monthly, isLoading: monthlyLoading } = useGetMonthlyReport({ months: 6, ...params });
  const { data: spending } = useGetSpendingByCategory({ month, ...params });

  const viewTabs: { label: string; value: ViewType }[] = [
    { label: "All", value: "all" },
    { label: "Home", value: "home" },
    { label: "Business", value: "business" },
  ];

  const totalIncome = monthly?.reduce((s, m) => s + m.income, 0) ?? 0;
  const totalExpenses = monthly?.reduce((s, m) => s + m.expenses, 0) ?? 0;
  const avgNet = monthly?.length ? (totalIncome - totalExpenses) / monthly.length : 0;

  const chartData = monthly?.map((m) => ({
    month: formatMonth(m.month),
    Income: m.income,
    Expenses: m.expenses,
    Net: m.net,
  }));

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground text-sm mt-1">Financial overview, money flow, and business P&L</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Report type tabs */}
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            <button
              onClick={() => setReportTab("overview")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${reportTab === "overview" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              Overview
            </button>
            <button
              onClick={() => setReportTab("moneyflow")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${reportTab === "moneyflow" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              Money Flow
            </button>
            <button
              onClick={() => setReportTab("pl")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${reportTab === "pl" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              P&L by Company
            </button>
          </div>
          {(reportTab === "overview" || reportTab === "moneyflow") && (
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              {viewTabs.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setView(t.value)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${view === t.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {reportTab === "pl" ? (
        <PLReport />
      ) : reportTab === "moneyflow" ? (
        <MoneyFlowTab view={view} />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">6-Month Income</p>
              <p className="text-2xl font-bold text-green-500 mt-2">{formatCurrency(totalIncome)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">6-Month Expenses</p>
              <p className="text-2xl font-bold text-red-400 mt-2">{formatCurrency(totalExpenses)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Avg Monthly Net</p>
              <p className={`text-2xl font-bold mt-2 ${avgNet >= 0 ? "text-green-500" : "text-red-400"}`}>{formatCurrency(avgNet)}</p>
            </div>
          </div>

          {/* Monthly Bar Chart */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-sm font-semibold mb-6">Monthly Income vs. Expenses</h2>
            {monthlyLoading ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Loading…</div>
            ) : !chartData || chartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data available</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: number, name: string) => [formatCurrency(v), name]} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }} />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "16px" }} />
                  <Bar dataKey="Income" fill="hsl(142 71% 45%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="hsl(0 84% 60%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Spending Breakdown */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-sm font-semibold mb-6">Spending Breakdown — {new Date().toLocaleDateString("en-US", { month: "long" })}</h2>
            {!spending || spending.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">No spending data for this month</div>
            ) : (
              <div className="flex flex-col md:flex-row gap-8 items-start">
                <ResponsiveContainer width={180} height={180}>
                  <PieChart>
                    <Pie data={spending} dataKey="amount" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                      {spending.map((entry, i) => <Cell key={i} fill={entry.categoryColor} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                  {spending.map((cat, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.categoryColor }} />
                      <span className="flex-1 text-sm text-muted-foreground">{cat.categoryName}</span>
                      <span className="text-sm font-medium tabular-nums">{formatCurrency(cat.amount)}</span>
                      <span className="text-xs text-muted-foreground w-10 text-right">{cat.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
