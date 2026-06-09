import { useState, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import {
  Eye, Clock, Users, DollarSign, TrendingUp, ThumbsUp, Download,
  Smartphone, Monitor, Tv, Tablet, Play, ExternalLink,
  ArrowUpRight, ArrowDownRight, ChevronDown, UserPlus,
  GripHorizontal, X, Plus, RotateCcw, Settings2,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell,
} from "recharts";
import RGL from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { useDashboardLayout, WIDGET_DEFS, type WidgetId } from "@/hooks/useDashboardLayout";
import { useRef, useEffect } from "react";

const GridLayout: any = (RGL as any).default ?? RGL;

function useContainerWidth(fallback = 1200) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(entries => {
      for (const e of entries) setWidth(e.contentRect.width);
    });
    ro.observe(ref.current);
    setWidth(ref.current.offsetWidth);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string) {
  const r = await fetch(`${BASE}${path}`, { credentials: "include" });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}

function fmt(n?: number | null, decimals = 0): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

const PIE_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#ec4899"];
const BAR_COLORS = ["#22c55e", "#3b82f6", "#ef4444", "#f59e0b", "#a855f7", "#06b6d4"];

function getFlagEmoji(code: string): string {
  if (!code || code.length !== 2) return "🌐";
  return code.toUpperCase().split("").map(c => String.fromCodePoint(0x1F1E6 - 65 + c.charCodeAt(0))).join("");
}

// ─── Mini Sparkline SVG ───────────────────────────────────────────────────────
function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) {
    return <div className="w-20 h-9 opacity-10 rounded" style={{ backgroundColor: color }} />;
  }
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const W = 80, H = 36;
  const pts = data.map((v, i) =>
    `${(i / (data.length - 1)) * W},${H - ((v - min) / range) * (H - 4) - 2}`
  ).join(" ");
  const fillPts = `0,${H} ${pts} ${W},${H}`;
  const gradId = `sg${color.replace("#", "")}`;
  return (
    <svg width={W} height={H} className="overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={fillPts} fill={`url(#${gradId})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// ─── Period Tabs ──────────────────────────────────────────────────────────────
const PERIOD_TABS = [
  { label: "7D", value: "7d" },
  { label: "28D", value: "28d" },
  { label: "90D", value: "90d" },
  { label: "365D", value: "365d" },
  { label: "Jan", value: "jan" },
  { label: "Feb", value: "feb" },
  { label: "Mar", value: "mar" },
  { label: "Apr", value: "apr" },
  { label: "May", value: "may" },
  { label: "Jun", value: "jun" },
  { label: "Jul", value: "jul" },
  { label: "Aug", value: "aug" },
  { label: "Sep", value: "sep" },
  { label: "Oct", value: "oct" },
  { label: "Nov", value: "nov" },
  { label: "Dec", value: "dec" },
  { label: "2025", value: "year-2025" },
  { label: "2024", value: "year-2024" },
  { label: "2023", value: "year-2023" },
  { label: "Lifetime", value: "lifetime" },
];

function PeriodTabs({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
      {PERIOD_TABS.map(tab => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={cn(
            "px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0 whitespace-nowrap",
            period === tab.value
              ? "bg-red-600 text-white"
              : "text-[#666] hover:text-white hover:bg-[#1a1a1a]"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({
  label, value, delta, prefix = "", suffix = "",
  icon: Icon, iconBg, iconColor, sparkData, sparkColor, loading,
}: {
  label: string; value?: number | null; delta?: number | null;
  prefix?: string; suffix?: string; icon: any;
  iconBg: string; iconColor: string;
  sparkData?: number[]; sparkColor: string; loading?: boolean;
}) {
  const isPos = (delta ?? 0) >= 0;
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 flex flex-col gap-1 hover:border-[#2a2a2a] transition-colors min-w-0 h-full">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] text-[#666] font-medium leading-tight">{label}</p>
        <div className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0", iconBg)}>
          <Icon className={cn("w-4 h-4", iconColor)} />
        </div>
      </div>
      {loading ? (
        <Skeleton className="h-7 w-24 bg-[#1a1a1a]" />
      ) : (
        <p className="text-2xl font-bold text-white tracking-tight leading-tight">
          {prefix}{fmt(value)}{suffix}
        </p>
      )}
      {loading ? (
        <Skeleton className="h-3 w-28 bg-[#1a1a1a]" />
      ) : delta !== null && delta !== undefined ? (
        <p className={cn("text-[11px] flex items-center gap-0.5 font-medium", isPos ? "text-green-500" : "text-red-400")}>
          {isPos ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {Math.abs(delta)}% vs prev period
        </p>
      ) : (
        <p className="text-[11px] text-[#444]">All time</p>
      )}
      <div className="mt-auto pt-1 flex justify-end">
        <MiniSparkline data={sparkData ?? []} color={sparkColor} />
      </div>
    </div>
  );
}

// ─── Performance Chart ────────────────────────────────────────────────────────
const METRIC_TABS = [
  { key: "views", label: "Views", color: "#ef4444" },
  { key: "watchTime", label: "Watch time", color: "#3b82f6" },
  { key: "subscribers", label: "Subscribers", color: "#22c55e" },
  { key: "revenue", label: "Revenue", color: "#f59e0b" },
  { key: "impressions", label: "Impressions", color: "#a855f7" },
] as const;

function PerformanceChart({ period }: { period: string }) {
  const [metric, setMetric] = useState<string>("views");

  const { data: seriesData, isLoading } = useQuery({
    queryKey: ["dashboard-series", metric, period],
    queryFn: () => apiFetch(`/api/dashboard/performance-series?metric=${metric}&period=${period}`),
    staleTime: 5 * 60_000,
  });

  const chartData = (seriesData?.series ?? []).map((p: any) => ({
    date: typeof p.date === "string" ? p.date.slice(5) : String(p.date ?? ""),
    value: p.value ?? 0,
  }));

  const cfg = METRIC_TABS.find(m => m.key === metric) ?? METRIC_TABS[0];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <p className="text-sm font-semibold text-white">Channel performance</p>
        <div className="flex items-center gap-1.5 bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg px-2.5 py-1.5 text-xs text-[#888]">
          Daily <ChevronDown className="w-3 h-3" />
        </div>
      </div>
      <div className="flex gap-1 mb-3 flex-wrap">
        {METRIC_TABS.map(m => (
          <button key={m.key} onClick={() => setMetric(m.key)}
            className={cn("px-2.5 py-1 text-xs rounded-md font-medium transition-all border border-transparent",
              metric === m.key ? "text-white" : "text-[#555] hover:text-[#888]")}
            style={metric === m.key ? { backgroundColor: m.color + "22", borderColor: m.color, color: m.color } : {}}>
            {m.label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <Skeleton className="flex-1 w-full bg-[#1a1a1a] rounded-lg" />
      ) : chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[#444] text-xs">
          Connect your YouTube channel to see performance data
        </div>
      ) : (
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={cfg.color} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={cfg.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#444", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis tick={{ fill: "#444", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} />
              <Tooltip contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: "8px", fontSize: 11 }}
                labelStyle={{ color: "#fff" }} itemStyle={{ color: cfg.color }}
                formatter={(v: any) => [fmt(v), cfg.label]} />
              <Area type="monotone" dataKey="value" stroke={cfg.color} strokeWidth={2} fill="url(#perfGrad)" dot={false} activeDot={{ r: 3, fill: cfg.color }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      <button className="mt-2 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Top Content Table ────────────────────────────────────────────────────────
function TopContentCard({ period }: { period: string }) {
  const { data: topVideos, isLoading } = useQuery({
    queryKey: ["dashboard-top-videos", period],
    queryFn: () => apiFetch(`/api/dashboard/top-videos?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const videos: any[] = Array.isArray(topVideos) ? topVideos : [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 flex flex-col h-full">
      <p className="text-sm font-semibold text-white mb-3">Top content</p>
      {isLoading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full bg-[#1a1a1a]" />)}</div>
      ) : videos.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">No content data available</p>
      ) : (
        <>
          <div className="grid text-[10px] text-[#555] font-medium pb-2 border-b border-[#1a1a1a] gap-1"
            style={{ gridTemplateColumns: "16px 1fr 44px 36px 38px" }}>
            <span>#</span>
            <span>Video</span>
            <span className="text-right">Views</span>
            <span className="text-right">CTR</span>
            <span className="text-right">AVD</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            {videos.slice(0, 8).map((v: any, i: number) => (
              <div key={v.id} className="grid items-center py-2 border-b border-[#0f0f0f] hover:bg-[#161616] transition-colors rounded gap-1"
                style={{ gridTemplateColumns: "16px 1fr 44px 36px 38px" }}>
                <span className="text-[10px] text-[#444]">{i + 1}</span>
                <div className="flex items-center gap-1.5 min-w-0 pr-1">
                  {v.thumbnail ? (
                    <img src={v.thumbnail} alt="" className="w-10 h-7 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                  ) : (
                    <div className="w-10 h-7 rounded bg-[#1a1a1a] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/80 line-clamp-2 leading-tight">{v.title}</p>
                    {v.isShort && <span className="text-[9px] text-red-400 font-semibold">#Shorts</span>}
                  </div>
                </div>
                <span className="text-[11px] text-white font-semibold text-right">{fmt(v.views)}</span>
                <span className="text-[10px] text-[#777] text-right">{v.ctr != null ? `${v.ctr}%` : "—"}</span>
                <span className="text-[10px] text-[#777] text-right">{v.avgViewDuration != null ? `${v.avgViewDuration}m` : "—"}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors text-left">See more</button>
    </div>
  );
}

// ─── Realtime Card ────────────────────────────────────────────────────────────
function RealtimeCard() {
  const { data } = useQuery({
    queryKey: ["dashboard-realtime"],
    queryFn: () => apiFetch("/api/dashboard/realtime"),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const d = data as any;
  const topVideos: any[] = d?.topRealtimeVideos ?? [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <p className="text-sm font-semibold text-white">Realtime</p>
        </div>
        <p className="text-[10px] text-[#444]">↑ Live</p>
      </div>

      <div className="mb-3">
        <p className="text-3xl font-bold text-white">{d?.viewsToday != null ? fmt(d.viewsToday) : "—"}</p>
        <p className="text-xs text-[#555]">Views today</p>
      </div>

      {d?.views48h != null && (
        <div className="flex items-center justify-between mb-3 p-2 bg-[#0d0d0d] rounded-lg border border-[#1a1a1a]">
          <div>
            <p className="text-[10px] text-[#555]">Last 48 Hours</p>
            <p className="text-sm font-bold text-white">{fmt(d.views48h)} Views</p>
          </div>
        </div>
      )}

      {d?.watchMinutesToday != null && (
        <div className="flex items-center justify-between mb-3 p-2 bg-[#0d0d0d] rounded-lg border border-[#1a1a1a]">
          <div>
            <p className="text-[10px] text-[#555]">Watch Minutes Today</p>
            <p className="text-sm font-bold text-white">{fmt(d.watchMinutesToday)} min</p>
          </div>
        </div>
      )}

      {topVideos.length > 0 && (
        <div>
          <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2">Recent Videos</p>
          <div className="space-y-2">
            {topVideos.slice(0, 3).map((v: any) => (
              <div key={v.id} className="flex items-center gap-2">
                {v.thumbnail ? (
                  <img src={v.thumbnail} alt="" className="w-8 h-6 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                ) : (
                  <div className="w-8 h-6 rounded bg-[#1a1a1a] shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-white/70 truncate">{v.title}</p>
                  <p className="text-[9px] text-[#444]">{fmt(v.views)} total views</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {d?.dataSource === "none" && (
        <p className="text-xs text-[#444] text-center py-2">Connect YouTube to see realtime data</p>
      )}
    </div>
  );
}

// ─── How Viewers Engaged ──────────────────────────────────────────────────────
function ViewersEngagedCard({ stats, audienceData }: { stats: any; audienceData: any }) {
  const noData = !stats || stats.dataSource === "none";

  const views = stats?.views ?? 0;
  const likes = stats?.likes ?? 0;
  const comments = stats?.comments ?? 0;
  const avgViewPct = stats?.averageViewPercentage;
  const ctr = stats?.ctr;

  const likeRate = views > 0 ? parseFloat(((likes / views) * 100).toFixed(2)) : null;
  const commentRate = views > 0 ? parseFloat(((comments / views) * 100).toFixed(2)) : null;

  const subscribed = audienceData?.subscribedStatus?.subscribed ?? null;
  const unsubscribed = audienceData?.subscribedStatus?.unsubscribed ?? null;

  const rows = [
    { label: "Avg % of video watched", value: avgViewPct != null ? `${avgViewPct.toFixed(1)}%` : null, color: "#3b82f6", bar: avgViewPct ?? 0, max: 100 },
    { label: "Impressions CTR", value: ctr != null && ctr > 0 ? `${ctr}%` : null, color: "#f59e0b", bar: ctr ?? 0, max: 20 },
    { label: "Like rate (per 100 views)", value: likeRate != null ? `${likeRate}%` : null, color: "#22c55e", bar: likeRate ?? 0, max: 10 },
    { label: "Comment rate (per 100 views)", value: commentRate != null ? `${commentRate}%` : null, color: "#a855f7", bar: commentRate ?? 0, max: 5 },
  ].filter(r => r.value != null);

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">How viewers engaged</p>
      <p className="text-[10px] text-[#555] mb-3">YouTube Analytics · real metrics</p>

      {noData ? (
        <p className="text-xs text-[#444] text-center py-4">Connect YouTube to see engagement</p>
      ) : rows.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">No engagement data for this period</p>
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((r) => (
              <div key={r.label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-[#777]">{r.label}</span>
                  <span className="text-[11px] font-semibold text-white">{r.value}</span>
                </div>
                <div className="h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (r.bar / r.max) * 100)}%`, backgroundColor: r.color }} />
                </div>
              </div>
            ))}
          </div>

          {subscribed != null && unsubscribed != null && (subscribed + unsubscribed) > 0 && (
            <div className="mt-3 pt-3 border-t border-[#1a1a1a]">
              <p className="text-[10px] text-[#555] mb-2">Viewer subscription status</p>
              <div className="h-3 rounded-full overflow-hidden bg-[#1a1a1a] flex">
                <div className="h-full bg-red-500 transition-all duration-500" style={{ width: `${subscribed}%` }} />
                <div className="h-full bg-[#2a2a2a] transition-all duration-500" style={{ width: `${unsubscribed}%` }} />
              </div>
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-[10px] text-[#888] flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
                  Subscribed {subscribed.toFixed(1)}%
                </span>
                <span className="text-[10px] text-[#888] flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#2a2a2a] border border-[#444] inline-block" />
                  Non-subscribed {unsubscribed.toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Traffic Source Types ─────────────────────────────────────────────────────
function TrafficSourceTypesCard({ period, trafficData, trafficLoading }: { period: string; trafficData: any; trafficLoading: boolean }) {
  const sources: any[] = trafficData?.sources ?? [];
  const totalViews = trafficData?.total ?? sources.reduce((a: number, s: any) => a + (s.views ?? 0), 0);

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">Traffic source types</p>
      <p className="text-[10px] text-[#555] mb-3">Views · {period.toUpperCase()}</p>

      {trafficLoading ? (
        <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
      ) : sources.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">
          {trafficData?.dataSource === "none" ? "Connect YouTube to see traffic data" : "No traffic data for this period"}
        </p>
      ) : (
        <>
          <div className="relative flex items-center justify-center mb-3">
            <ResponsiveContainer width="100%" height={120}>
              <PieChart>
                <Pie data={sources.slice(0, 6)} cx="50%" cy="50%" innerRadius={38} outerRadius={55}
                  dataKey="views" paddingAngle={2} startAngle={90} endAngle={450}>
                  {sources.slice(0, 6).map((_: any, i: number) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }}
                  formatter={(v: any, _: any, p: any) => [fmt(v) + " views", p?.payload?.source]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <p className="text-base font-bold text-white">{fmt(totalViews)}</p>
              <p className="text-[10px] text-[#555]">Views</p>
            </div>
          </div>
          <div className="space-y-1.5">
            {sources.slice(0, 5).map((s: any, i: number) => (
              <div key={s.rawSource ?? i} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                <span className="text-[#888] flex-1 truncate">{s.source}</span>
                <span className="text-white font-semibold shrink-0">{s.percentage}%</span>
              </div>
            ))}
          </div>
        </>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Top Geographies ──────────────────────────────────────────────────────────
function TopGeographiesCard({ audienceData, audienceLoading, period }: { audienceData: any; audienceLoading: boolean; period: string }) {
  const countries: any[] = audienceData?.topCountries ?? [];
  const periodLabel = PERIOD_TABS.find(t => t.value === period)?.label ?? period.toUpperCase();

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">Top geographies</p>
      <p className="text-[10px] text-[#555] mb-3">Views by country · {periodLabel} · YouTube Analytics API</p>

      {audienceLoading ? (
        <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
      ) : countries.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">
          {audienceData?.dataSource === "none" ? "Connect YouTube to see geography" : "No geography data for this period"}
        </p>
      ) : (
        <div className="space-y-2">
          {countries.slice(0, 6).map((c: any, i: number) => (
            <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
              <span className="text-base leading-none shrink-0">{getFlagEmoji(c.countryCode)}</span>
              <span className="text-[#888] flex-1 truncate min-w-0">{c.countryName || c.countryCode}</span>
              <div className="w-14 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden shrink-0">
                <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
              </div>
              <span className="text-white font-semibold w-8 text-right shrink-0">{c.percentage}%</span>
            </div>
          ))}
        </div>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Device Type ──────────────────────────────────────────────────────────────
function DeviceTypeCard({ audienceData, audienceLoading }: { audienceData: any; audienceLoading: boolean }) {
  const devices: any[] = audienceData?.deviceTypes ?? [];
  const watchHours = audienceData?.watchHours ?? null;

  const DEVICE_ICONS: Record<string, any> = { Mobile: Smartphone, Computer: Monitor, Tablet, TV: Tv };

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">Device type</p>
      <p className="text-[10px] text-[#555] mb-3">Watch time by device</p>

      {audienceLoading ? (
        <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
      ) : devices.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">
          {audienceData?.dataSource === "none" ? "Connect YouTube to see device data" : "No device data for this period"}
        </p>
      ) : (
        <>
          <div className="relative flex items-center justify-center mb-3">
            <ResponsiveContainer width="100%" height={120}>
              <PieChart>
                <Pie data={devices} cx="50%" cy="50%" innerRadius={38} outerRadius={55}
                  dataKey="percentage" paddingAngle={2} startAngle={90} endAngle={450}>
                  {devices.map((_: any, i: number) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }}
                  formatter={(v: any, _: any, p: any) => [`${v}%`, p?.payload?.device]} />
              </PieChart>
            </ResponsiveContainer>
            {watchHours != null && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <p className="text-base font-bold text-white">{fmt(watchHours)}</p>
                <p className="text-[10px] text-[#555]">Hours</p>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            {devices.map((d: any, i: number) => {
              const DevIcon = DEVICE_ICONS[d.device] ?? Monitor;
              return (
                <div key={d.device} className="flex items-center gap-2 text-[11px]">
                  <DevIcon className="w-3 h-3 shrink-0" style={{ color: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-[#888] flex-1">{d.device}</span>
                  <span className="text-[#555] text-[10px]">{fmt(d.views)}</span>
                  <span className="text-white font-semibold w-8 text-right">{d.percentage}%</span>
                </div>
              );
            })}
          </div>
        </>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Top Traffic Sources Sidebar ──────────────────────────────────────────────
function TopTrafficSourcesSidebar({ trafficData, trafficLoading }: { trafficData: any; trafficLoading: boolean }) {
  const sources: any[] = trafficData?.sources ?? [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-3">Top traffic sources</p>
      {trafficLoading ? (
        <Skeleton className="h-28 w-full bg-[#1a1a1a]" />
      ) : sources.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">
          {trafficData?.dataSource === "none" ? "Connect YouTube" : "No data"}
        </p>
      ) : (
        <>
          <div className="relative flex justify-center mb-3">
            <ResponsiveContainer width="100%" height={90}>
              <PieChart>
                <Pie data={sources.slice(0, 5)} cx="50%" cy="50%" innerRadius={28} outerRadius={42}
                  dataKey="views" paddingAngle={2}>
                  {sources.slice(0, 5).map((_: any, i: number) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5">
            {sources.slice(0, 5).map((s: any, i: number) => (
              <div key={s.rawSource ?? i} className="flex items-center gap-2 text-[11px]">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                <span className="text-[#888] flex-1 truncate">{s.source}</span>
                <span className="text-[#555] text-[10px]">{fmt(s.views)}</span>
                <span className="text-white font-semibold shrink-0 w-8 text-right">{s.percentage}%</span>
              </div>
            ))}
          </div>
        </>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Top Countries Sidebar ────────────────────────────────────────────────────
function TopCountriesSidebar({ audienceData, audienceLoading }: { audienceData: any; audienceLoading: boolean }) {
  const countries: any[] = audienceData?.topCountries ?? [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-3">Top countries</p>
      {audienceLoading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-5 w-full bg-[#1a1a1a]" />)}</div>
      ) : countries.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">
          {audienceData?.dataSource === "none" ? "Connect YouTube" : "No data"}
        </p>
      ) : (
        <div className="space-y-2">
          {countries.slice(0, 6).map((c: any, i: number) => (
            <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
              <span className="text-base leading-none shrink-0">{getFlagEmoji(c.countryCode)}</span>
              <span className="text-[#888] flex-1 truncate">{c.countryName || c.countryCode}</span>
              <div className="w-12 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden shrink-0">
                <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: i === 0 ? "#22c55e" : "#3b82f6" }} />
              </div>
              <span className="text-white font-semibold w-8 text-right shrink-0">{c.percentage}%</span>
            </div>
          ))}
        </div>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Top Shorts ───────────────────────────────────────────────────────────────
function TopShortsCard({ period }: { period: string }) {
  const { data: topVideos, isLoading } = useQuery({
    queryKey: ["dashboard-top-videos", period],
    queryFn: () => apiFetch(`/api/dashboard/top-videos?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const allVideos: any[] = Array.isArray(topVideos) ? topVideos : [];
  const shorts = allVideos.filter((v: any) => v.isShort);
  const displayVideos = shorts.length > 0 ? shorts.slice(0, 3) : allVideos.slice(0, 3);
  const isShowingShorts = shorts.length > 0;

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">
        {isShowingShorts ? "Top shorts" : "Top videos"}
      </p>
      <p className="text-[10px] text-[#555] mb-3">Views · {period.toUpperCase()}</p>
      {isLoading ? (
        <Skeleton className="h-24 w-full bg-[#1a1a1a]" />
      ) : displayVideos.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">No data for this period</p>
      ) : (
        <div className="space-y-2">
          {displayVideos.map((v: any) => (
            <div key={v.id} className="flex items-center gap-2">
              {v.thumbnail ? (
                <img src={v.thumbnail} alt="" className="w-10 h-14 rounded object-cover shrink-0 bg-[#1a1a1a]" />
              ) : (
                <div className="w-10 h-14 rounded bg-[#1a1a1a] shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-white/80 line-clamp-2 leading-tight">{v.title}</p>
                <p className="text-[10px] text-[#555] mt-0.5">{fmt(v.views)} views</p>
                {v.avgViewDuration != null && (
                  <p className="text-[10px] text-[#444]">AVD: {v.avgViewDuration}m</p>
                )}
              </div>
              <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-[#444] hover:text-red-500 shrink-0">
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── How Viewers Find Your Shorts ─────────────────────────────────────────────
function FindShortsCard({ trafficData, trafficLoading }: { trafficData: any; trafficLoading: boolean }) {
  const shortsSources: any[] = trafficData?.shortsSources ?? [];
  const generalSources: any[] = trafficData?.sources ?? [];
  const displaySources = shortsSources.length > 0 ? shortsSources : generalSources;
  const hasData = displaySources.length > 0;

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">How viewers find your shorts</p>
      <p className="text-[10px] text-[#555] mb-3">Views by source</p>
      {trafficLoading ? (
        <Skeleton className="h-24 w-full bg-[#1a1a1a]" />
      ) : !hasData ? (
        <p className="text-xs text-[#444] text-center py-4">
          {trafficData?.dataSource === "none" ? "Connect YouTube to see this data" : "No Shorts traffic data for this period"}
        </p>
      ) : (
        <div className="space-y-2">
          {displaySources.slice(0, 5).map((s: any, i: number) => (
            <div key={s.rawSource ?? s.source ?? i} className="flex items-center gap-2 text-[11px]">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
              <span className="text-[#888] flex-1 truncate">{s.source}</span>
              <span className="text-[#555] text-[10px] shrink-0">{fmt(s.views)}</span>
              <span className="text-white font-semibold shrink-0 w-9 text-right">{s.percentage}%</span>
            </div>
          ))}
        </div>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── External Sites or Apps ───────────────────────────────────────────────────
function ExternalSitesCard({ trafficData, trafficLoading }: { trafficData: any; trafficLoading: boolean }) {
  const externalSites: any[] = trafficData?.externalSites ?? [];
  const hasData = externalSites.length > 0;

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">External sites or apps</p>
      <p className="text-[10px] text-[#555] mb-3">Views from external sources</p>
      {trafficLoading ? (
        <Skeleton className="h-24 w-full bg-[#1a1a1a]" />
      ) : !hasData ? (
        <p className="text-xs text-[#444] text-center py-4">
          {trafficData?.dataSource === "none" ? "Connect YouTube to see external traffic" : "No external traffic data for this period"}
        </p>
      ) : (
        <div className="space-y-2">
          {externalSites.slice(0, 5).map((s: any, i: number) => (
            <div key={s.site ?? i} className="flex items-center gap-2 text-[11px]">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
              <span className="text-[#888] flex-1 truncate">{s.site || "Unknown"}</span>
              <span className="text-[#555] text-[10px] shrink-0">{fmt(s.views)}</span>
              <span className="text-white font-semibold shrink-0 w-9 text-right">{s.percentage}%</span>
            </div>
          ))}
        </div>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Viewer Schedule ──────────────────────────────────────────────────────────
function ViewerScheduleCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-viewer-schedule", period],
    queryFn: () => apiFetch(`/api/dashboard/viewer-schedule?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const dayOfWeek: any[] = data?.dayOfWeek ?? [];
  const hasData = dayOfWeek.length > 0 && dayOfWeek.some((d: any) => d.views > 0);

  const HOUR_CURVE = [0.3, 0.2, 0.15, 0.15, 0.2, 0.3, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.85, 0.8, 0.85, 0.9, 1.0, 0.95, 0.9, 0.85, 0.75, 0.6, 0.45];

  const heatmap = useMemo(() => {
    if (!hasData) return null;
    return dayOfWeek.map((d: any) =>
      HOUR_CURVE.map(h => parseFloat((d.intensity * h).toFixed(3)))
    );
  }, [dayOfWeek, hasData]);

  const HOURS_LABELS = ["12AM", "6AM", "12PM", "6PM"];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-0.5">When your viewers are online</p>
      <p className="text-[10px] text-[#555] mb-3">Day-of-week · {period.toUpperCase()}</p>

      {isLoading ? (
        <Skeleton className="h-28 w-full bg-[#1a1a1a]" />
      ) : !hasData ? (
        <p className="text-xs text-[#444] text-center py-4">
          {data?.dataSource === "none" ? "Connect YouTube to see schedule data" : "No schedule data for this period"}
        </p>
      ) : (
        <>
          <div className="flex gap-1">
            <div className="flex flex-col justify-between pb-4 shrink-0" style={{ height: 112 }}>
              {HOURS_LABELS.map(h => (
                <span key={h} className="text-[8px] text-[#444] leading-none">{h}</span>
              ))}
            </div>
            <div className="flex gap-0.5 flex-1">
              {heatmap!.map((dayData, di) => (
                <div key={di} className="flex flex-col gap-0.5 flex-1">
                  {dayData.map((intensity, hi) => (
                    <div key={hi} className="rounded-sm"
                      style={{
                        height: 4,
                        backgroundColor: intensity > 0.05 ? `rgba(168,85,247,${Math.min(0.9, intensity)})` : "#1a1a1a",
                      }} />
                  ))}
                  <span className="text-[8px] text-[#444] text-center mt-0.5">{dayOfWeek[di]?.day?.slice(0, 1)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex gap-3">
            {dayOfWeek.slice(0, 7).map((d: any) => (
              <div key={d.day} className="flex-1 text-center">
                <div className="text-[9px] text-white font-semibold">{fmt(d.avg)}</div>
                <div className="text-[8px] text-[#444]">{d.day}</div>
              </div>
            ))}
          </div>
          <p className="text-[9px] text-[#444] mt-1">Average daily views per day of week. Hour distribution is estimated.</p>
        </>
      )}
      <button className="mt-2 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Subscription & Billing ───────────────────────────────────────────────────
function SubscriptionCard() {
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 h-full flex flex-col">
      <p className="text-xs font-semibold text-white mb-3">Subscription &amp; Billing</p>
      <div className="space-y-2">
        {[
          { color: "#555", label: "Subscription status" },
          { color: "#22c55e", label: "Subscribed" },
          { color: "#ef4444", label: "Subscription Denied" },
          { color: "#444", label: "Subscribing" },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
            <span className="text-[#777]">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── KPI Grid ─────────────────────────────────────────────────────────────────
function KpiGrid({ stats, sparklines, loading }: { stats: any; sparklines: any; loading: boolean }) {
  const sp = sparklines?.sparklines ?? {};
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 h-full">
      <KpiCard label="Views" value={stats?.views} delta={stats?.viewsDelta} icon={Eye}
        iconBg="bg-red-500/10" iconColor="text-red-500" sparkData={sp.views} sparkColor="#ef4444" loading={loading} />
      <KpiCard label="Watch Time (hrs)" value={stats?.watchHours} delta={stats?.watchHoursDelta} icon={Clock}
        iconBg="bg-blue-500/10" iconColor="text-blue-500" sparkData={sp.watchTime} sparkColor="#3b82f6" loading={loading} />
      <KpiCard label="Subscribers" value={stats?.subscribers} delta={stats?.subscribersDelta} icon={Users}
        iconBg="bg-green-500/10" iconColor="text-green-500" sparkData={sp.subscribers} sparkColor="#22c55e" loading={loading} />
      <KpiCard label="Revenue (est.)" value={stats?.revenue} delta={stats?.revenueDelta} prefix="$" icon={DollarSign}
        iconBg="bg-yellow-500/10" iconColor="text-yellow-500" sparkData={sp.revenue} sparkColor="#f59e0b" loading={loading} />
    </div>
  );
}

// ─── Date range display ───────────────────────────────────────────────────────
function getDateRangeLabel(period: string, statsData: any): string {
  if (statsData?.startDate && statsData?.endDate) {
    const s = new Date(statsData.startDate);
    const e = new Date(statsData.endDate);
    const fmtD = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return `${fmtD(s)} – ${fmtD(e)}, ${e.getFullYear()}`;
  }
  const labels: Record<string, string> = {
    "7d": "Last 7 days", "28d": "Last 28 days", "90d": "Last 90 days",
    "365d": "Last 365 days", "lifetime": "All time",
  };
  if (labels[period]) return labels[period];
  const yearM = period.match(/^year-(\d{4})$/);
  if (yearM) return `Year ${yearM[1]}`;
  const months: Record<string, string> = {
    jan: "January", feb: "February", mar: "March", apr: "April",
    may: "May", jun: "June", jul: "July", aug: "August",
    sep: "September", oct: "October", nov: "November", dec: "December",
  };
  if (months[period]) return months[period];
  return period.toUpperCase();
}

// ─── Grid Item Wrapper ────────────────────────────────────────────────────────
function GridItem({
  id, editMode, onRemove, children,
}: {
  id: WidgetId; editMode: boolean; onRemove: (id: WidgetId) => void; children: React.ReactNode;
}) {
  return (
    <div className="relative h-full group">
      {editMode && (
        <>
          <div
            className="drag-handle absolute top-0 left-0 right-0 z-20 flex items-center justify-center gap-1.5
              bg-[#1a1a1a]/95 rounded-t-xl cursor-grab active:cursor-grabbing border-b border-[#2a2a2a]"
            style={{ height: 24 }}
          >
            <GripHorizontal className="w-4 h-4 text-[#555]" />
            <span className="text-[10px] text-[#555] font-medium">
              {WIDGET_DEFS.find(w => w.id === id)?.label}
            </span>
          </div>
          <button
            onMouseDown={e => e.stopPropagation()}
            onClick={() => onRemove(id)}
            className="absolute top-0.5 right-1 z-30 w-5 h-5 flex items-center justify-center
              rounded-full bg-[#2a2a2a] hover:bg-red-600 text-[#666] hover:text-white transition-all"
          >
            <X className="w-3 h-3" />
          </button>
        </>
      )}
      <div className={cn("h-full overflow-y-auto rounded-xl", editMode && "pt-6")}>
        {children}
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [period, setPeriod] = useState("28d");
  const [editMode, setEditMode] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboard-stats", period],
    queryFn: () => apiFetch(`/api/dashboard/stats?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: sparklines } = useQuery({
    queryKey: ["dashboard-sparklines", period],
    queryFn: () => apiFetch(`/api/dashboard/sparklines?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: audienceData, isLoading: audienceLoading } = useQuery({
    queryKey: ["dashboard-audience", period],
    queryFn: () => apiFetch(`/api/dashboard/audience?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: trafficData, isLoading: trafficLoading } = useQuery({
    queryKey: ["dashboard-traffic", period],
    queryFn: () => apiFetch(`/api/dashboard/traffic-sources?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });

  const { visible, getItemLayout, updateLayouts, removeWidget, addWidget, resetLayout } = useDashboardLayout();
  const { ref: gridRef, width: gridWidth } = useContainerWidth();

  const s = stats as any;
  const connectBanner = !(me as any)?.youtubeChannelId;
  const dateRangeLabel = getDateRangeLabel(period, s);
  const periodDisplay = PERIOD_TABS.find(t => t.value === period)?.label ?? period.toUpperCase();

  const hiddenWidgets = WIDGET_DEFS.filter(w => !visible.includes(w.id));

  function renderWidget(id: WidgetId) {
    switch (id) {
      case "kpis":        return <KpiGrid stats={s} sparklines={sparklines} loading={statsLoading} />;
      case "performance": return <PerformanceChart period={period} />;
      case "top-content": return <TopContentCard period={period} />;
      case "realtime":    return <RealtimeCard />;
      case "engagement":  return <ViewersEngagedCard stats={s} audienceData={audienceData} />;
      case "traffic-sources": return <TrafficSourceTypesCard period={period} trafficData={trafficData} trafficLoading={trafficLoading} />;
      case "geography":   return <TopGeographiesCard audienceData={audienceData} audienceLoading={audienceLoading} period={period} />;
      case "device":      return <DeviceTypeCard audienceData={audienceData} audienceLoading={audienceLoading} />;
      case "shorts":      return <TopShortsCard period={period} />;
      case "find-shorts": return <FindShortsCard trafficData={trafficData} trafficLoading={trafficLoading} />;
      case "external":    return <ExternalSitesCard trafficData={trafficData} trafficLoading={trafficLoading} />;
      case "schedule":    return <ViewerScheduleCard period={period} />;
      case "top-traffic": return <TopTrafficSourcesSidebar trafficData={trafficData} trafficLoading={trafficLoading} />;
      case "top-countries": return <TopCountriesSidebar audienceData={audienceData} audienceLoading={audienceLoading} />;
      case "subscription": return <SubscriptionCard />;
      default: return null;
    }
  }

  const layout = visible.map(id => getItemLayout(id));

  return (
    <div className="space-y-4 pb-10">
      {connectBanner && (
        <div className="flex items-center justify-between p-3 bg-red-950/20 border border-red-900/30 rounded-xl">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-red-600/20 rounded-lg flex items-center justify-center">
              <Play className="w-4 h-4 text-red-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Connect your YouTube channel</p>
              <p className="text-xs text-[#666]">Sign in with Google to see your real analytics</p>
            </div>
          </div>
          <button
            onClick={() => { window.location.href = `${BASE}/api/auth/google`; }}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors shrink-0"
          >
            Connect YouTube
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Dashboard</h1>
          <p className="text-xs text-[#555] mt-0.5">
            {editMode ? "Drag to rearrange · Resize from corners · Click × to remove" : "Welcome back! Here's what's happening with your channel"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Period display */}
          {!editMode && (
            <div className="flex items-center gap-2 bg-[#141414] border border-[#1e1e1e] rounded-lg px-3 py-2">
              <div className="text-right">
                <p className="text-[10px] text-[#555] leading-tight">Period</p>
                <p className="text-xs text-white font-semibold leading-tight">{periodDisplay}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-[#555] leading-tight">Range</p>
                <p className="text-xs text-white font-semibold leading-tight">{dateRangeLabel}</p>
              </div>
            </div>
          )}

          {editMode ? (
            <>
              <button
                onClick={() => { resetLayout(); }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-[#888] hover:text-white text-xs transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                onClick={() => setEditMode(false)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-all"
              >
                Done
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditMode(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1a1a1a] border border-[#1e1e1e] hover:border-[#2a2a2a] text-[#888] hover:text-white text-xs transition-all"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Customize
            </button>
          )}
        </div>
      </div>

      {/* Period Tabs */}
      <PeriodTabs period={period} onChange={setPeriod} />

      {/* Edit mode banner */}
      {editMode && (
        <div className="flex items-center gap-2 px-3 py-2 bg-red-950/20 border border-red-900/30 rounded-lg">
          <Settings2 className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <p className="text-xs text-[#888]">
            <span className="text-white font-medium">Edit mode:</span> Drag the grip bar to move sections · Drag bottom-right corner to resize · Click <span className="text-red-400">×</span> to remove
          </p>
        </div>
      )}

      {/* Grid */}
      <div className="relative" ref={gridRef}>
        <style>{`
          .react-grid-item.react-grid-placeholder {
            background: rgba(239,68,68,0.15) !important;
            border: 1px dashed rgba(239,68,68,0.4) !important;
            border-radius: 12px !important;
          }
          .react-resizable-handle {
            opacity: 0;
            transition: opacity 0.15s;
            background: none;
            border: none;
            position: absolute;
            z-index: 25;
          }
          .react-grid-item:hover .react-resizable-handle,
          .react-grid-item.resizing .react-resizable-handle {
            opacity: 1;
          }
          .react-resizable-handle::after {
            content: '';
            position: absolute;
            background: #ef4444;
            border-radius: 2px;
            opacity: 0.8;
          }
          /* Corner handles */
          .react-resizable-handle-se { bottom: 0; right: 0; width: 14px; height: 14px; cursor: se-resize; }
          .react-resizable-handle-sw { bottom: 0; left: 0; width: 14px; height: 14px; cursor: sw-resize; }
          .react-resizable-handle-ne { top: 0; right: 0; width: 14px; height: 14px; cursor: ne-resize; }
          .react-resizable-handle-nw { top: 0; left: 0; width: 14px; height: 14px; cursor: nw-resize; }
          .react-resizable-handle-se::after,
          .react-resizable-handle-sw::after,
          .react-resizable-handle-ne::after,
          .react-resizable-handle-nw::after { width: 8px; height: 8px; top: 3px; left: 3px; border-radius: 50%; }
          /* Edge handles */
          .react-resizable-handle-s { bottom: 0; left: 50%; transform: translateX(-50%); width: 40px; height: 8px; cursor: s-resize; }
          .react-resizable-handle-n { top: 0; left: 50%; transform: translateX(-50%); width: 40px; height: 8px; cursor: n-resize; }
          .react-resizable-handle-e { right: 0; top: 50%; transform: translateY(-50%); width: 8px; height: 40px; cursor: e-resize; }
          .react-resizable-handle-w { left: 0; top: 50%; transform: translateY(-50%); width: 8px; height: 40px; cursor: w-resize; }
          .react-resizable-handle-s::after,
          .react-resizable-handle-n::after { width: 30px; height: 4px; top: 2px; left: 5px; border-radius: 2px; }
          .react-resizable-handle-e::after,
          .react-resizable-handle-w::after { width: 4px; height: 30px; top: 5px; left: 2px; border-radius: 2px; }
        `}</style>
        <GridLayout
          layout={layout}
          cols={12}
          rowHeight={40}
          width={gridWidth}
          margin={[8, 8]}
          containerPadding={[0, 0]}
          isDraggable={editMode}
          isResizable={editMode}
          resizeHandles={["s", "w", "e", "n", "sw", "nw", "se", "ne"]}
          draggableHandle=".drag-handle"
          onLayoutChange={(newLayout: any) => updateLayouts(newLayout)}
          useCSSTransforms={true}
        >
          {visible.map(id => (
            <div key={id}>
              <GridItem id={id} editMode={editMode} onRemove={removeWidget}>
                {renderWidget(id)}
              </GridItem>
            </div>
          ))}
        </GridLayout>
      </div>

      {/* Add Section Panel */}
      {editMode && hiddenWidgets.length > 0 && (
        <div className="mt-2 p-4 bg-[#111] border border-[#1e1e1e] rounded-xl">
          <div className="flex items-center gap-2 mb-3">
            <Plus className="w-4 h-4 text-[#555]" />
            <p className="text-xs font-semibold text-white">Add sections</p>
            <span className="text-[10px] text-[#555]">({hiddenWidgets.length} hidden)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {hiddenWidgets.map(w => (
              <button
                key={w.id}
                onClick={() => addWidget(w.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a]
                  hover:border-red-600/50 hover:bg-red-950/20 text-[#888] hover:text-white transition-all group"
              >
                <Plus className="w-3 h-3 text-[#555] group-hover:text-red-400" />
                <span className="text-xs font-medium">{w.label}</span>
                <span className="text-[10px] text-[#444] hidden group-hover:inline">{w.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {editMode && hiddenWidgets.length === 0 && (
        <div className="mt-2 p-3 bg-[#111] border border-[#1e1e1e] rounded-xl text-center">
          <p className="text-xs text-[#444]">All sections are visible · Remove some to add them back</p>
        </div>
      )}
    </div>
  );
}
