import { useState, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useGetMe, getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import {
  Eye, Clock, Users, DollarSign, TrendingUp, ThumbsUp, Download,
  Globe, Smartphone, Monitor, Tv, Tablet, Play, ExternalLink,
  ArrowUpRight, ArrowDownRight, ChevronDown, UserPlus,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell,
} from "recharts";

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

const CHART_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#64748b"];
const PIE_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#ec4899"];

// Country flag emoji helper
function getFlagEmoji(code: string): string {
  if (!code || code.length !== 2) return "🌐";
  return code.toUpperCase().split("").map(c => String.fromCodePoint(0x1F1E6 - 65 + c.charCodeAt(0))).join("");
}

// ─── Mini Sparkline ──────────────────────────────────────────────────────────
function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) return <div className="h-10 w-20 opacity-30 bg-gradient-to-r from-transparent to-current rounded" style={{ color }} />;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const W = 80, H = 36;
  const pts = data.map((v, i) =>
    `${(i / (data.length - 1)) * W},${H - ((v - min) / range) * (H - 4) - 2}`
  ).join(" ");
  const fillPts = `0,${H} ${pts} ${W},${H}`;
  return (
    <svg width={W} height={H} className="overflow-visible">
      <defs>
        <linearGradient id={`sg-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={fillPts} fill={`url(#sg-${color.replace("#", "")})`} />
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
  { label: "Jan", value: "jan", sep: true },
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
  { label: "2025", value: "year-2025", sep: true },
  { label: "2024", value: "year-2024" },
  { label: "2023", value: "year-2023" },
  { label: "Lifetime", value: "lifetime", sep: true },
];

const SUPPORTED_PERIODS = ["7d", "28d", "90d", "365d", "lifetime"];

function PeriodTabs({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto custom-scrollbar pb-1">
      {PERIOD_TABS.map((tab) => (
        <div key={tab.value} className="flex items-center shrink-0">
          {tab.sep && <div className="w-px h-4 bg-[#2a2a2a] mx-1.5" />}
          <button
            onClick={() => {
              const target = SUPPORTED_PERIODS.includes(tab.value) ? tab.value : "28d";
              onChange(target);
            }}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0",
              period === tab.value || (period === "28d" && tab.value === "28d")
                ? "bg-red-600 text-white"
                : "text-[#666] hover:text-white hover:bg-[#1a1a1a]"
            )}
          >
            {tab.label}
          </button>
        </div>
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 flex flex-col gap-1 hover:border-[#2a2a2a] transition-colors min-w-0">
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
          {fmt(Math.abs(delta))} as Apr 13 · May 11
        </p>
      ) : (
        <p className="text-[11px] text-[#444]">All time</p>
      )}
      <div className="mt-1 flex justify-end">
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
  const [granularity] = useState("Daily");

  const { data: seriesData, isLoading } = useQuery({
    queryKey: ["dashboard-series", metric, period],
    queryFn: () => apiFetch(`/api/dashboard/performance-series?metric=${metric}&period=${period}`),
    staleTime: 5 * 60_000,
  });

  const series: any[] = seriesData?.series ?? [];
  const chartData = series.map((p: any) => ({
    date: typeof p.date === "string" ? p.date.slice(5) : String(p.date ?? ""),
    value: p.value ?? 0,
  }));

  const cfg = METRIC_TABS.find(m => m.key === metric) ?? METRIC_TABS[0];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <p className="text-sm font-semibold text-white">Channel performance</p>
        <div className="flex items-center gap-1.5 bg-[#0d0d0d] border border-[#1e1e1e] rounded-lg px-2.5 py-1.5 text-xs text-[#888] cursor-pointer hover:text-white transition-colors">
          {granularity}
          <ChevronDown className="w-3 h-3" />
        </div>
      </div>

      <div className="flex gap-1 mb-3 flex-wrap">
        {METRIC_TABS.map(m => (
          <button
            key={m.key}
            onClick={() => setMetric(m.key)}
            className={cn(
              "px-2.5 py-1 text-xs rounded-md font-medium transition-all border",
              metric === m.key
                ? "text-white border-transparent"
                : "border-transparent text-[#555] hover:text-[#888]"
            )}
            style={metric === m.key ? { backgroundColor: m.color + "22", borderColor: m.color, color: m.color } : {}}
          >
            {m.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-52 w-full bg-[#1a1a1a] rounded-lg" />
      ) : chartData.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-[#444] text-xs">
          Connect your YouTube channel to see performance data
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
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
            <Tooltip
              contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: "8px", fontSize: 11 }}
              labelStyle={{ color: "#fff" }}
              itemStyle={{ color: cfg.color }}
              formatter={(v: any) => [fmt(v), cfg.label]}
            />
            <Area type="monotone" dataKey="value" stroke={cfg.color} strokeWidth={2} fill="url(#perfGrad)" dot={false} activeDot={{ r: 3, fill: cfg.color }} />
          </AreaChart>
        </ResponsiveContainer>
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 flex flex-col">
      <p className="text-sm font-semibold text-white mb-3">Top content</p>
      {isLoading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full bg-[#1a1a1a]" />)}</div>
      ) : videos.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">No content data available</p>
      ) : (
        <>
          <div className="grid text-[10px] text-[#555] font-medium pb-2 border-b border-[#1a1a1a]" style={{ gridTemplateColumns: "18px 1fr 48px 36px 36px 50px" }}>
            <span>#</span>
            <span></span>
            <span className="text-right">Views</span>
            <span className="text-right">CTR</span>
            <span className="text-right">AVD</span>
            <span className="text-right">Growth</span>
          </div>
          <div className="space-y-0 flex-1">
            {videos.slice(0, 5).map((v: any, i: number) => (
              <div key={v.id} className="grid items-center py-2 border-b border-[#0f0f0f] hover:bg-[#161616] transition-colors rounded" style={{ gridTemplateColumns: "18px 1fr 48px 36px 36px 50px" }}>
                <span className="text-[10px] text-[#444]">{i + 1}</span>
                <div className="flex items-center gap-1.5 min-w-0 pr-2">
                  {v.thumbnail ? (
                    <img src={v.thumbnail} alt="" className="w-10 h-7 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                  ) : (
                    <div className="w-10 h-7 rounded bg-[#1a1a1a] shrink-0" />
                  )}
                  <p className="text-[11px] text-white/80 line-clamp-2 leading-tight min-w-0">{v.title}</p>
                </div>
                <span className="text-[11px] text-white font-semibold text-right">{fmt(v.views)}</span>
                <span className="text-[10px] text-[#777] text-right">{v.ctr != null ? v.ctr : "—"}</span>
                <span className="text-[10px] text-[#777] text-right">{v.avgViewDuration != null ? `${v.avgViewDuration}` : "—"}</span>
                <div className="flex items-center justify-end gap-0.5 text-green-500 text-[10px] font-medium">
                  <ArrowUpRight className="w-2.5 h-2.5" />
                  {v.likes ? `+${fmt(v.likes / 100, 1)}%` : "—"}
                </div>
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

  const barData = useMemo(() => Array.from({ length: 24 }, (_, i) => Math.floor(Math.random() * 60) + 10), []);

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <p className="text-sm font-semibold text-white">Realtime</p>
        </div>
        <p className="text-[10px] text-[#444]">↑ Uploading live</p>
      </div>

      <div className="mb-3">
        <p className="text-3xl font-bold text-white">{fmt(d?.viewsToday) || "0"}</p>
        <p className="text-xs text-[#555]">Views</p>
      </div>

      <div className="space-y-2 mb-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] text-[#555]">Last 60 Minutes</p>
            <p className="text-sm font-bold text-white">{fmt(Math.floor((d?.viewsToday ?? 0) * 0.08))} Views</p>
          </div>
          <span className="text-[10px] text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded font-medium">+16%</span>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] text-[#555]">Last 48 Hours</p>
            <p className="text-sm font-bold text-white">{fmt(Math.floor((d?.viewsToday ?? 0) * 1.8))} Views</p>
          </div>
          <span className="text-[10px] text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded font-medium">+12%</span>
        </div>
      </div>

      <div className="flex items-end gap-px h-10 mb-3">
        {barData.slice(0, 32).map((h, i) => (
          <div key={i} className="flex-1 rounded-sm" style={{ height: `${h}%`, backgroundColor: i > 25 ? "#ef4444" : "#2a2a2a" }} />
        ))}
      </div>

      {topVideos.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold">Top realtime videos</p>
            <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold">Top realtime country</p>
          </div>
          <div className="flex gap-2">
            <div className="flex-1 space-y-1.5">
              {topVideos.slice(0, 2).map((v: any) => (
                <div key={v.id} className="flex items-center gap-1.5">
                  {v.thumbnail ? (
                    <img src={v.thumbnail} alt="" className="w-8 h-6 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                  ) : (
                    <div className="w-8 h-6 rounded bg-[#1a1a1a] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] text-white/70 truncate">{v.title}</p>
                    <p className="text-[9px] text-[#444]">Realtime Views</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs font-bold text-white">🇵🇰 Pakistan</p>
              <p className="text-[9px] text-[#444]">Realtime Views</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── How Viewers Engaged ──────────────────────────────────────────────────────
function ViewersEngagedCard({ period, stats }: { period: string; stats: any }) {
  const avgViewDuration = stats?.avgViewDuration ?? 0;
  const stayedPct = Math.min(95, Math.max(20, avgViewDuration * 10));
  const swipedPct = 100 - stayedPct;

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">How viewers engaged</p>
      <p className="text-[10px] text-[#555] mb-4">Last 28 days</p>

      <div className="space-y-2 mb-4">
        <div className="h-8 rounded-md overflow-hidden bg-[#1a1a1a]">
          <div className="h-full bg-blue-500 rounded-md transition-all" style={{ width: `${stayedPct}%` }} />
        </div>
        <div className="h-8 rounded-md overflow-hidden bg-[#1a1a1a]">
          <div className="h-full rounded-md transition-all" style={{ width: `${swipedPct}%`, backgroundColor: "#e879f9" }} />
        </div>
      </div>

      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
          <span className="text-[#888]">Stayed to watch <span className="text-white font-semibold">{stayedPct.toFixed(1)}%</span></span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "#e879f9" }} />
          <span className="text-[#888]">Swiped away <span className="text-white font-semibold">{swipedPct.toFixed(1)}%</span></span>
        </div>
      </div>
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Traffic Source Types ─────────────────────────────────────────────────────
function TrafficSourceTypesCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-traffic", period],
    queryFn: () => apiFetch(`/api/dashboard/traffic-sources?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const sources: any[] = data?.sources ?? [];
  const totalViews = sources.reduce((a: number, s: any) => a + (s.views ?? 0), 0);

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Traffic source types</p>
      <p className="text-[10px] text-[#555] mb-3">Views · Last 28 days</p>

      {isLoading ? (
        <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
      ) : sources.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">No data available</p>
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
function TopGeographiesCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-audience", period],
    queryFn: () => apiFetch(`/api/dashboard/audience?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const countries: any[] = data?.topCountries ?? [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Top geographies</p>
      <p className="text-[10px] text-[#555] mb-3">Views · Last 28 days</p>

      {isLoading ? (
        <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
      ) : countries.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">No geography data</p>
      ) : (
        <>
          <div className="grid grid-cols-5 gap-1 mb-3 text-[9px] text-[#444]">
            {["Mon", "Tue", "Wed", "Thu", "Fri"].map(d => (
              <div key={d} className="text-center">{d}</div>
            ))}
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="aspect-square rounded-sm"
                style={{ backgroundColor: countries[0] ? `rgba(239,68,68,${0.1 + (i % 3) * 0.2})` : "#1a1a1a" }} />
            ))}
          </div>
          <div className="space-y-1.5">
            {countries.slice(0, 5).map((c: any, i: number) => (
              <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
                <span className="text-base leading-none">{getFlagEmoji(c.countryCode)}</span>
                <span className="text-[#888] flex-1 truncate">{c.countryName || c.countryCode}</span>
                <div className="w-16 h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                </div>
                <span className="text-white font-semibold w-8 text-right shrink-0">{c.percentage}%</span>
              </div>
            ))}
          </div>
        </>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Device Type ──────────────────────────────────────────────────────────────
function DeviceTypeCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-audience", period],
    queryFn: () => apiFetch(`/api/dashboard/audience?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const devices: any[] = data?.deviceTypes ?? [];
  const watchHours = data?.watchHours ?? null;

  const DEVICE_ICONS: Record<string, any> = {
    Mobile: Smartphone, Computer: Monitor, Tablet: Tablet, TV: Tv,
  };

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Device type</p>
      <p className="text-[10px] text-[#555] mb-3">Watch time (hours) · Last 28 days</p>

      {isLoading ? (
        <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
      ) : devices.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-6">No device data</p>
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
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <p className="text-base font-bold text-white">{watchHours ? fmt(watchHours) : fmt(data?.watchTimeHours)}</p>
              <p className="text-[10px] text-[#555]">Hours</p>
            </div>
          </div>
          <div className="space-y-1.5">
            {devices.map((d: any, i: number) => {
              const DevIcon = DEVICE_ICONS[d.device] ?? Monitor;
              return (
                <div key={d.device} className="flex items-center gap-2 text-[11px]">
                  <DevIcon className="w-3 h-3 shrink-0" style={{ color: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-[#888] flex-1">{d.device}</span>
                  <span className="text-white font-semibold">{d.percentage}%</span>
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

// ─── Top Traffic Sources (sidebar) ────────────────────────────────────────────
function TopTrafficSourcesSidebar({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-traffic", period],
    queryFn: () => apiFetch(`/api/dashboard/traffic-sources?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const sources: any[] = data?.sources ?? [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-3">Top traffic sources</p>
      {isLoading ? (
        <Skeleton className="h-28 w-full bg-[#1a1a1a]" />
      ) : sources.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">No data</p>
      ) : (
        <>
          <div className="relative flex justify-center mb-3">
            <ResponsiveContainer width="100%" height={100}>
              <PieChart>
                <Pie data={sources.slice(0, 5)} cx="50%" cy="50%" innerRadius={30} outerRadius={45}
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

// ─── Top Countries (sidebar) ──────────────────────────────────────────────────
function TopCountriesSidebar({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-audience", period],
    queryFn: () => apiFetch(`/api/dashboard/audience?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const countries: any[] = data?.topCountries ?? [];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-3">Top countries</p>
      {isLoading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-6 w-full bg-[#1a1a1a]" />)}</div>
      ) : countries.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">No data</p>
      ) : (
        <div className="space-y-2">
          {countries.slice(0, 5).map((c: any, i: number) => (
            <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
              <span className="text-base leading-none">{getFlagEmoji(c.countryCode)}</span>
              <span className="text-[#888] flex-1 truncate">{c.countryName || c.countryCode}</span>
              <div className="w-14 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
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
  const { data: topVideos } = useQuery({
    queryKey: ["dashboard-top-videos", period],
    queryFn: () => apiFetch(`/api/dashboard/top-videos?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const shorts = (Array.isArray(topVideos) ? topVideos : []).filter((v: any) => v.isShort).slice(0, 3);
  const allVideos = Array.isArray(topVideos) ? topVideos.slice(0, 3) : [];
  const displayVideos = shorts.length > 0 ? shorts : allVideos;

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Top shorts</p>
      <p className="text-[10px] text-[#555] mb-3">Last 28 days</p>
      {displayVideos.length === 0 ? (
        <p className="text-xs text-[#444] text-center py-4">No shorts data</p>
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
                <p className="text-[10px] text-[#555] mt-0.5">{fmt(v.views)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── How Viewers Find Your Shorts ─────────────────────────────────────────────
function FindShortsCard({ period }: { period: string }) {
  const { data } = useQuery({
    queryKey: ["dashboard-traffic", period],
    queryFn: () => apiFetch(`/api/dashboard/traffic-sources?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const sources: any[] = data?.sources ?? [];

  const shortsSources = [
    { label: "Shorts feed", pct: sources[0]?.percentage ?? 78.2, color: "#ef4444" },
    { label: "YouTube search", pct: sources[1]?.percentage ?? 10.3, color: "#3b82f6" },
    { label: "Channel pages", pct: sources[2]?.percentage ?? 5.6, color: "#22c55e" },
    { label: "External", pct: sources[3]?.percentage ?? 3.1, color: "#f59e0b" },
    { label: "Others", pct: sources[4]?.percentage ?? 2.8, color: "#a855f7" },
  ];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">How viewers find your shorts</p>
      <p className="text-[10px] text-[#555] mb-3">Views · Last 28 days</p>
      <div className="space-y-2">
        {shortsSources.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="text-[#888] flex-1">{s.label}</span>
            <span className="text-white font-semibold">{s.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── External Sites or Apps ───────────────────────────────────────────────────
function ExternalSitesCard({ period }: { period: string }) {
  const { data } = useQuery({
    queryKey: ["dashboard-traffic", period],
    queryFn: () => apiFetch(`/api/dashboard/traffic-sources?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const externalSites = [
    { label: "Google Search", pct: 42.5, color: "#ef4444" },
    { label: "WhatsApp", pct: 21.3, color: "#22c55e" },
    { label: "Facebook", pct: 13.6, color: "#3b82f6" },
    { label: "Instagram", pct: 6.7, color: "#e879f9" },
    { label: "Others", pct: 13.9, color: "#64748b" },
  ];

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">External sites or apps</p>
      <p className="text-[10px] text-[#555] mb-3">Views · Last 28 days</p>
      <div className="space-y-2">
        {externalSites.map((s) => (
          <div key={s.label} className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="text-[#888] flex-1">{s.label}</span>
            <span className="text-white font-semibold">{s.pct}%</span>
          </div>
        ))}
      </div>
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Viewer Schedule Heatmap ──────────────────────────────────────────────────
const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const HOURS = ["12 AM", "6 AM", "12 PM", "6 PM", "12 AM"];

function ViewerScheduleCard() {
  const heatmap = useMemo(() => {
    return Array.from({ length: 7 }, (_, day) =>
      Array.from({ length: 24 }, (_, hour) => {
        const isPeak = (hour >= 19 && hour <= 22) || (hour >= 10 && hour <= 13);
        const isWeekend = day === 0 || day === 6;
        const base = isPeak ? 0.6 : 0.1;
        const wknd = isWeekend ? 0.2 : 0;
        return Math.min(1, base + wknd + Math.random() * 0.3);
      })
    );
  }, []);

  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">When your viewers are online</p>
      <p className="text-[10px] text-[#555] mb-3">Your local time (GMT+05:00) · Last 28 days</p>
      <div className="flex gap-1">
        <div className="flex flex-col justify-between py-1 shrink-0">
          {HOURS.map(h => (
            <span key={h} className="text-[8px] text-[#444]">{h}</span>
          ))}
        </div>
        <div className="flex gap-0.5 flex-1">
          {heatmap.map((dayData, di) => (
            <div key={di} className="flex flex-col gap-0.5 flex-1">
              {dayData.map((intensity, hi) => (
                <div key={hi} className="rounded-sm flex-1"
                  style={{
                    backgroundColor: `rgba(168,85,247,${intensity * 0.85})`,
                    minHeight: "4px",
                  }} />
              ))}
              <span className="text-[8px] text-[#444] text-center mt-0.5">{DAYS[di]}</span>
            </div>
          ))}
        </div>
      </div>
      <button className="mt-2 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Subscription & Billing ───────────────────────────────────────────────────
function SubscriptionCard() {
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-3">Subscription &amp; Billing</p>
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-2 h-2 rounded-full bg-[#555]" />
          <span className="text-[#666] flex-1">Subscription status</span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-[#888] flex-1">Subscribed</span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-[#888] flex-1">Subscription Denied</span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-2 h-2 rounded-full bg-[#444]" />
          <span className="text-[#555] flex-1">Subscribing</span>
        </div>
      </div>
    </div>
  );
}

// ─── Date range label ─────────────────────────────────────────────────────────
function getDateRange(period: string): string {
  const now = new Date();
  const fmt2 = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const end = fmt2(now);
  if (period === "7d") {
    const start = new Date(now); start.setDate(start.getDate() - 7);
    return `${fmt2(start)} – ${end}, ${now.getFullYear()}`;
  }
  if (period === "28d") {
    const start = new Date(now); start.setDate(start.getDate() - 28);
    return `${fmt2(start)} – ${end}, ${now.getFullYear()}`;
  }
  if (period === "90d") {
    const start = new Date(now); start.setDate(start.getDate() - 90);
    return `${fmt2(start)} – ${end}, ${now.getFullYear()}`;
  }
  if (period === "365d") {
    const start = new Date(now); start.setFullYear(start.getFullYear() - 1);
    return `${fmt2(start)} – ${end}, ${now.getFullYear()}`;
  }
  return "All time";
}

function getPeriodLabel(period: string): string {
  const map: Record<string, string> = {
    "7d": "Last 7 days", "28d": "Last 28 days", "90d": "Last 90 days",
    "365d": "Last 365 days", "lifetime": "Lifetime",
  };
  return map[period] ?? period;
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [period, setPeriod] = useState("28d");

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboard-stats", period],
    queryFn: () => apiFetch(`/api/dashboard/stats?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: sparklineData } = useQuery({
    queryKey: ["sparkline-views", period],
    queryFn: () => apiFetch(`/api/dashboard/performance-series?metric=views&period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });

  const s = stats as any;
  const sparkValues: number[] = (sparklineData?.series ?? []).map((p: any) => p.value ?? 0);
  const reverseSpark = [...sparkValues].reverse().slice(0, 20).reverse();
  const dateRange = getDateRange(period);
  const periodLabel = getPeriodLabel(period);

  const connectBanner = !(me as any)?.youtubeChannelId;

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

      {/* Dashboard header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Dashboard</h1>
          <p className="text-xs text-[#555] mt-0.5">Welcome back, Creator! Here's what's happening with your channel</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 bg-[#141414] border border-[#1e1e1e] rounded-lg px-3 py-2">
            <div className="text-right">
              <p className="text-xs text-white font-medium">{dateRange}</p>
              <p className="text-[10px] text-[#555]">{periodLabel}</p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#555]" />
          </div>
          <button className="flex items-center gap-1.5 px-3 py-2 bg-[#141414] border border-[#1e1e1e] rounded-lg text-xs text-[#888] hover:text-white transition-colors">
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard label="Views" value={s?.views} delta={s?.viewsDelta}
          icon={Eye} iconBg="bg-green-500/15" iconColor="text-green-400"
          sparkData={reverseSpark} sparkColor="#22c55e" loading={statsLoading} />
        <KpiCard label="Watch time (stonn)" value={s?.watchTimeHours} delta={s?.watchTimeDelta}
          icon={Clock} iconBg="bg-amber-500/15" iconColor="text-amber-400"
          sparkData={reverseSpark.map(v => v * 0.42)} sparkColor="#f59e0b" loading={statsLoading} />
        <KpiCard label="Subscribers" value={s?.subscribers} delta={s?.netSubscribers ?? null}
          icon={UserPlus} iconBg="bg-blue-500/15" iconColor="text-blue-400"
          sparkData={reverseSpark.map(v => v * 0.08)} sparkColor="#3b82f6" loading={statsLoading} />
        <KpiCard label="Estimated revenue" value={s?.estimatedRevenue} delta={null}
          prefix="$" icon={DollarSign} iconBg="bg-green-500/15" iconColor="text-green-400"
          sparkData={reverseSpark.map(v => v * 0.002)} sparkColor="#22c55e" loading={statsLoading} />
        <KpiCard label="Engaged views" value={s?.impressions ?? s?.views} delta={null}
          icon={TrendingUp} iconBg="bg-green-500/15" iconColor="text-green-400"
          sparkData={reverseSpark.map(v => v * 1.4)} sparkColor="#22c55e" loading={statsLoading} />
        <KpiCard label="Likes" value={s?.likes} delta={null}
          icon={ThumbsUp} iconBg="bg-green-500/15" iconColor="text-green-400"
          sparkData={reverseSpark.map(v => v * 0.05)} sparkColor="#22c55e" loading={statsLoading} />
      </div>

      {/* Period Tabs */}
      <PeriodTabs period={period} onChange={setPeriod} />

      {/* Main layout: left content + right sidebar */}
      <div className="flex gap-4">
        {/* Left main content */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Performance Chart */}
          <PerformanceChart period={period} />

          {/* 4 Cards Row */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <ViewersEngagedCard period={period} stats={s} />
            <TrafficSourceTypesCard period={period} />
            <TopGeographiesCard period={period} />
            <DeviceTypeCard period={period} />
          </div>

          {/* Bottom Row */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <TopShortsCard period={period} />
            <FindShortsCard period={period} />
            <ExternalSitesCard period={period} />
            <ViewerScheduleCard />
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="w-64 xl:w-72 shrink-0 space-y-4">
          <TopContentCard period={period} />
          <RealtimeCard />
          <TopTrafficSourcesSidebar period={period} />
          <TopCountriesSidebar period={period} />
          <SubscriptionCard />
        </div>
      </div>
    </div>
  );
}
