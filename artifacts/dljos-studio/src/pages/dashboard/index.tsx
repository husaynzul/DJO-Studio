import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import {
  Eye, Clock, Users, DollarSign, TrendingUp, ThumbsUp,
  Smartphone, Monitor, Tv, Tablet, Play, ExternalLink,
  ArrowUpRight, ArrowDownRight, ChevronDown, Settings2, X,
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

const PIE_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#ec4899"];
const BAR_COLORS = ["#22c55e", "#3b82f6", "#ef4444", "#f59e0b", "#a855f7", "#06b6d4"];

function getFlagEmoji(code: string): string {
  if (!code || code.length !== 2) return "🌐";
  return code.toUpperCase().split("").map(c => String.fromCodePoint(0x1F1E6 - 65 + c.charCodeAt(0))).join("");
}

// ─── Section Visibility ───────────────────────────────────────────────────────
const SECTION_DEFS = [
  { id: "kpis",           label: "KPI Overview",        group: "Main" },
  { id: "performance",    label: "Channel Performance", group: "Main" },
  { id: "engagement",     label: "How Viewers Engaged", group: "Analytics" },
  { id: "traffic-sources",label: "Traffic Sources",     group: "Analytics" },
  { id: "geography",      label: "Top Geographies",     group: "Analytics" },
  { id: "device",         label: "Device Type",         group: "Analytics" },
  { id: "shorts",         label: "Top Shorts",          group: "Content" },
  { id: "top-content",    label: "Top Content",         group: "Sidebar" },
  { id: "realtime",       label: "Realtime",            group: "Sidebar" },
  { id: "top-traffic",    label: "Top Traffic Sources", group: "Sidebar" },
  { id: "top-countries",  label: "Top Countries",       group: "Sidebar" },
  { id: "subscription",   label: "Subscription Status", group: "Sidebar" },
] as const;

type SectionId = typeof SECTION_DEFS[number]["id"];
const ALL_SECTIONS: SectionId[] = SECTION_DEFS.map(s => s.id);
const STORAGE_KEY = "dljos_sections_v3";

function useSectionVisibility() {
  const [visible, setVisible] = useState<Set<SectionId>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return new Set(JSON.parse(raw) as SectionId[]);
    } catch {}
    return new Set(ALL_SECTIONS);
  });
  const toggle = (id: SectionId) => setVisible(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    return next;
  });
  const show = (id: SectionId) => visible.has(id);
  const reset = () => {
    const all = new Set(ALL_SECTIONS);
    setVisible(all);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ALL_SECTIONS));
  };
  return { show, toggle, reset, visible };
}

// ─── Video Modal (See More) ───────────────────────────────────────────────────
function VideoModal({ title, subtitle, videos, onClose }: {
  title: string; subtitle?: string; videos: any[]; onClose: () => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative bg-[#0d0d0d] border border-[#2a2a2a] rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1a1a1a] shrink-0">
          <div>
            <p className="text-base font-bold text-white">{title}</p>
            {subtitle && <p className="text-xs text-[#555] mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-[#555] hover:text-white transition-colors p-1 rounded-lg hover:bg-[#1a1a1a]">
            <X className="w-5 h-5" />
          </button>
        </div>
        {/* Column headers */}
        <div className="grid text-[10px] text-[#555] font-medium px-5 py-2 border-b border-[#1a1a1a] shrink-0 gap-2"
          style={{ gridTemplateColumns: "24px 1fr 60px 50px 55px 55px" }}>
          <span>#</span><span>Video</span>
          <span className="text-right">Views</span>
          <span className="text-right">CTR</span>
          <span className="text-right">Avg View</span>
          <span className="text-right">Watch min</span>
        </div>
        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto px-5 py-2">
          {videos.length === 0
            ? <p className="text-xs text-[#444] text-center py-10">No videos found</p>
            : videos.map((v: any, i: number) => (
              <div key={v.id}
                className="grid items-center py-2.5 border-b border-[#0f0f0f] hover:bg-[#161616] rounded-lg px-2 -mx-2 transition-colors gap-2"
                style={{ gridTemplateColumns: "24px 1fr 60px 50px 55px 55px" }}>
                <span className="text-[11px] text-[#444] font-medium">{i + 1}</span>
                <div className="flex items-center gap-2.5 min-w-0">
                  {v.thumbnail
                    ? <img src={v.thumbnail} alt="" className={cn("rounded object-cover shrink-0 bg-[#1a1a1a]", v.isShort ? "w-8 h-12" : "w-14 h-9")} />
                    : <div className={cn("rounded bg-[#1a1a1a] shrink-0", v.isShort ? "w-8 h-12" : "w-14 h-9")} />}
                  <div className="min-w-0">
                    <p className="text-xs text-white/85 line-clamp-2 leading-tight">{v.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {v.isShort && <span className="text-[9px] text-red-400 font-semibold">#Shorts</span>}
                      {v.publishedAt && <span className="text-[9px] text-[#444]">{v.publishedAt}</span>}
                    </div>
                  </div>
                </div>
                <span className="text-xs text-white font-semibold text-right">{fmt(v.views)}</span>
                <span className="text-[11px] text-[#777] text-right">{v.ctr != null ? `${v.ctr}%` : "—"}</span>
                <span className="text-[11px] text-[#777] text-right">{v.avgViewDuration != null ? `${v.avgViewDuration}m` : "—"}</span>
                <div className="flex items-center justify-end gap-2">
                  <span className="text-[11px] text-[#777]">{v.watchMinutes != null ? fmt(v.watchMinutes) : "—"}</span>
                  <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-[#333] hover:text-red-500 transition-colors shrink-0">
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

// ─── Mini Sparkline SVG ───────────────────────────────────────────────────────
function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) return <div className="w-20 h-9 opacity-10 rounded" style={{ backgroundColor: color }} />;
  const max = Math.max(...data), min = Math.min(...data), range = max - min || 1;
  const W = 80, H = 36;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * W},${H - ((v - min) / range) * (H - 4) - 2}`).join(" ");
  const gradId = `sg${color.replace("#", "")}`;
  return (
    <svg width={W} height={H} className="overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`0,${H} ${pts} ${W},${H}`} fill={`url(#${gradId})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// ─── Period Tabs ──────────────────────────────────────────────────────────────
const PERIOD_TABS = [
  { label: "7D", value: "7d" }, { label: "28D", value: "28d" }, { label: "90D", value: "90d" },
  { label: "365D", value: "365d" }, { label: "Jan", value: "jan" }, { label: "Feb", value: "feb" },
  { label: "Mar", value: "mar" }, { label: "Apr", value: "apr" }, { label: "May", value: "may" },
  { label: "Jun", value: "jun" }, { label: "Jul", value: "jul" }, { label: "Aug", value: "aug" },
  { label: "Sep", value: "sep" }, { label: "Oct", value: "oct" }, { label: "Nov", value: "nov" },
  { label: "Dec", value: "dec" }, { label: "2025", value: "year-2025" }, { label: "2024", value: "year-2024" },
  { label: "2023", value: "year-2023" }, { label: "Lifetime", value: "lifetime" },
];

function PeriodTabs({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
      {PERIOD_TABS.map(tab => (
        <button key={tab.value} onClick={() => onChange(tab.value)}
          className={cn("px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0 whitespace-nowrap",
            period === tab.value ? "bg-red-600 text-white" : "text-[#666] hover:text-white hover:bg-[#1a1a1a]")}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({ label, value, delta, prefix = "", suffix = "", icon: Icon, iconBg, iconColor, sparkData, sparkColor, loading }: {
  label: string; value?: number | null; delta?: number | null; prefix?: string; suffix?: string;
  icon: any; iconBg: string; iconColor: string; sparkData?: number[]; sparkColor: string; loading?: boolean;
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
      {loading
        ? <Skeleton className="h-7 w-24 bg-[#1a1a1a]" />
        : <p className="text-2xl font-bold text-white tracking-tight leading-tight">{prefix}{fmt(value)}{suffix}</p>}
      {loading
        ? <Skeleton className="h-3 w-28 bg-[#1a1a1a]" />
        : delta != null
          ? <p className={cn("text-[11px] flex items-center gap-0.5 font-medium", isPos ? "text-green-500" : "text-red-400")}>
              {isPos ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {Math.abs(delta)}% vs prev period
            </p>
          : <p className="text-[11px] text-[#444]">All time</p>}
      <div className="mt-auto pt-1 flex justify-end">
        <MiniSparkline data={sparkData ?? []} color={sparkColor} />
      </div>
    </div>
  );
}

// ─── Performance Chart ────────────────────────────────────────────────────────
const METRIC_TABS = [
  { key: "views",       label: "Views",       color: "#ef4444" },
  { key: "watchTime",   label: "Watch time",  color: "#3b82f6" },
  { key: "subscribers", label: "Subscribers", color: "#22c55e" },
  { key: "revenue",     label: "Revenue",     color: "#f59e0b" },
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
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
      {isLoading
        ? <Skeleton className="h-52 w-full bg-[#1a1a1a] rounded-lg" />
        : chartData.length === 0
          ? <div className="h-52 flex items-center justify-center text-[#444] text-xs">Connect your YouTube channel to see performance data</div>
          : (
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
                <Tooltip contentStyle={{ backgroundColor: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: "8px", fontSize: 11 }}
                  labelStyle={{ color: "#fff" }} itemStyle={{ color: cfg.color }}
                  formatter={(v: any) => [fmt(v), cfg.label]} />
                <Area type="monotone" dataKey="value" stroke={cfg.color} strokeWidth={2} fill="url(#perfGrad)" dot={false} activeDot={{ r: 3, fill: cfg.color }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
      <button className="mt-2 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Top Content Sidebar ──────────────────────────────────────────────────────
function TopContentCard({ period, allVideos, loading }: { period: string; allVideos: any[]; loading: boolean }) {
  const [modal, setModal] = useState(false);
  const periodLabel = PERIOD_TABS.find(t => t.value === period)?.label ?? period.toUpperCase();
  return (
    <>
      <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-white">Top content</p>
          <span className="text-[10px] text-[#444]">{periodLabel}</span>
        </div>
        {loading
          ? <div className="space-y-2">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full bg-[#1a1a1a]" />)}</div>
          : allVideos.length === 0
            ? <p className="text-xs text-[#444] text-center py-6">No content data available</p>
            : (
              <>
                <div className="grid text-[10px] text-[#555] font-medium pb-2 border-b border-[#1a1a1a] gap-1"
                  style={{ gridTemplateColumns: "16px 1fr 46px 36px 38px" }}>
                  <span>#</span><span>Video</span>
                  <span className="text-right">Views</span>
                  <span className="text-right">CTR</span>
                  <span className="text-right">AVD</span>
                </div>
                <div className="flex-1 overflow-y-auto max-h-[520px]">
                  {allVideos.map((v: any, i: number) => (
                    <div key={v.id}
                      className="grid items-center py-2 border-b border-[#0f0f0f] hover:bg-[#161616] transition-colors rounded gap-1"
                      style={{ gridTemplateColumns: "16px 1fr 46px 36px 38px" }}>
                      <span className="text-[10px] text-[#444]">{i + 1}</span>
                      <div className="flex items-center gap-1.5 min-w-0 pr-1">
                        {v.thumbnail
                          ? <img src={v.thumbnail} alt="" className="w-10 h-7 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                          : <div className="w-10 h-7 rounded bg-[#1a1a1a] shrink-0" />}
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
        <button
          onClick={() => allVideos.length > 0 && setModal(true)}
          className="mt-3 text-[11px] text-red-500 hover:text-red-400 transition-colors text-left font-medium"
        >
          See all {allVideos.length > 0 ? `(${allVideos.length})` : ""}
        </button>
      </div>
      {modal && (
        <VideoModal
          title="Top Content"
          subtitle={`All videos · ${periodLabel}`}
          videos={allVideos}
          onClose={() => setModal(false)}
        />
      )}
    </>
  );
}

// ─── Top Shorts (full width) ──────────────────────────────────────────────────
function TopShortsSection({ allVideos, loading, period }: { allVideos: any[]; loading: boolean; period: string }) {
  const [modal, setModal] = useState(false);
  const shorts = useMemo(() => allVideos.filter(v => v.isShort), [allVideos]);
  const displayed = shorts.length > 0 ? shorts : allVideos;
  const isActuallyShorts = shorts.length > 0;
  const periodLabel = PERIOD_TABS.find(t => t.value === period)?.label ?? period.toUpperCase();

  return (
    <>
      <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold text-white">{isActuallyShorts ? "Top Shorts" : "Top Videos"}</p>
            <p className="text-[10px] text-[#555]">Views · {periodLabel}</p>
          </div>
          <button
            onClick={() => displayed.length > 0 && setModal(true)}
            className="text-xs text-red-500 hover:text-red-400 transition-colors font-medium"
          >
            See all {displayed.length > 0 ? `(${displayed.length})` : ""}
          </button>
        </div>

        {loading
          ? <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-40 bg-[#1a1a1a] rounded-xl" />)}
            </div>
          : displayed.length === 0
            ? <p className="text-xs text-[#444] text-center py-6">No data available</p>
            : (
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
                {displayed.slice(0, 6).map((v: any, i: number) => (
                  <a key={v.id} href={v.url} target="_blank" rel="noopener noreferrer"
                    className="group bg-[#0d0d0d] border border-[#1a1a1a] rounded-xl overflow-hidden hover:border-[#2a2a2a] transition-all">
                    {/* Thumbnail */}
                    <div className={cn("relative bg-[#1a1a1a] overflow-hidden", isActuallyShorts ? "aspect-[9/16]" : "aspect-video")}>
                      {v.thumbnail
                        ? <img src={v.thumbnail} alt="" className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center"><Play className="w-6 h-6 text-[#333]" /></div>}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all" />
                      <div className="absolute top-1.5 left-1.5">
                        <span className="text-[9px] bg-black/60 text-white px-1.5 py-0.5 rounded-full font-bold">#{i + 1}</span>
                      </div>
                      {isActuallyShorts && (
                        <div className="absolute top-1.5 right-1.5">
                          <span className="text-[9px] bg-red-600 text-white px-1.5 py-0.5 rounded-full font-bold">Shorts</span>
                        </div>
                      )}
                    </div>
                    {/* Info */}
                    <div className="p-2.5">
                      <p className="text-[11px] text-white/80 line-clamp-2 leading-tight mb-1.5 font-medium">{v.title}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-[10px] text-[#888]">
                          <Eye className="w-2.5 h-2.5" />
                          <span className="font-semibold text-white">{fmt(v.views)}</span>
                        </div>
                        {v.ctr != null && (
                          <span className="text-[10px] text-[#666]">CTR {v.ctr}%</span>
                        )}
                      </div>
                      {v.avgViewDuration != null && (
                        <p className="text-[10px] text-[#555] mt-0.5">
                          <Clock className="w-2.5 h-2.5 inline mr-0.5" />{v.avgViewDuration}m avg
                        </p>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            )}
      </div>
      {modal && (
        <VideoModal
          title={isActuallyShorts ? "Top Shorts" : "Top Videos"}
          subtitle={`All content · ${periodLabel}`}
          videos={displayed}
          onClose={() => setModal(false)}
        />
      )}
    </>
  );
}

// ─── Realtime Card ────────────────────────────────────────────────────────────
function RealtimeCard() {
  const { data } = useQuery({
    queryKey: ["dashboard-realtime"],
    queryFn: () => apiFetch("/api/dashboard/realtime"),
    staleTime: 60_000, refetchInterval: 60_000,
  });
  const d = data as any;
  const topVideos: any[] = d?.topRealtimeVideos ?? [];
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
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
      <div className="grid grid-cols-2 gap-2 mb-3">
        {d?.views48h != null && (
          <div className="p-2 bg-[#0d0d0d] rounded-lg border border-[#1a1a1a]">
            <p className="text-[10px] text-[#555]">Last 48 Hours</p>
            <p className="text-sm font-bold text-white">{fmt(d.views48h)}</p>
          </div>
        )}
        {d?.watchMinutesToday != null && (
          <div className="p-2 bg-[#0d0d0d] rounded-lg border border-[#1a1a1a]">
            <p className="text-[10px] text-[#555]">Watch min.</p>
            <p className="text-sm font-bold text-white">{fmt(d.watchMinutesToday)}</p>
          </div>
        )}
      </div>
      {topVideos.length > 0 && (
        <div>
          <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2">Recent Videos</p>
          <div className="space-y-2">
            {topVideos.slice(0, 3).map((v: any) => (
              <div key={v.id} className="flex items-center gap-2">
                {v.thumbnail
                  ? <img src={v.thumbnail} alt="" className="w-8 h-6 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                  : <div className="w-8 h-6 rounded bg-[#1a1a1a] shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-white/70 truncate">{v.title}</p>
                  <p className="text-[9px] text-[#444]">{fmt(v.views)} total views</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {d?.dataSource === "none" && <p className="text-xs text-[#444] text-center py-2">Connect YouTube to see realtime data</p>}
    </div>
  );
}

// ─── Engagement Card ──────────────────────────────────────────────────────────
function ViewersEngagedCard({ stats, audienceData }: { stats: any; audienceData: any }) {
  const noData = !stats || stats.dataSource === "none";
  const views = stats?.views ?? 0, likes = stats?.likes ?? 0, comments = stats?.comments ?? 0;
  const avgViewPct = stats?.averageViewPercentage, ctr = stats?.ctr;
  const likeRate = views > 0 ? parseFloat(((likes / views) * 100).toFixed(2)) : null;
  const commentRate = views > 0 ? parseFloat(((comments / views) * 100).toFixed(2)) : null;
  const subscribed = audienceData?.subscribedStatus?.subscribed ?? null;
  const unsubscribed = audienceData?.subscribedStatus?.unsubscribed ?? null;
  const rows = [
    { label: "Avg % of video watched", value: avgViewPct != null ? `${avgViewPct.toFixed(1)}%` : null, color: "#3b82f6", bar: avgViewPct ?? 0, max: 100 },
    { label: "Impressions CTR",        value: ctr != null && ctr > 0 ? `${ctr}%` : null,              color: "#f59e0b", bar: ctr ?? 0,       max: 20 },
    { label: "Like rate (per 100)",    value: likeRate != null ? `${likeRate}%` : null,                color: "#22c55e", bar: likeRate ?? 0,  max: 10 },
    { label: "Comment rate (per 100)", value: commentRate != null ? `${commentRate}%` : null,          color: "#a855f7", bar: commentRate ?? 0, max: 5 },
  ].filter(r => r.value != null);
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">How viewers engaged</p>
      <p className="text-[10px] text-[#555] mb-3">YouTube Analytics · real metrics</p>
      {noData
        ? <p className="text-xs text-[#444] text-center py-4">Connect YouTube to see engagement</p>
        : rows.length === 0
          ? <p className="text-xs text-[#444] text-center py-4">No engagement data</p>
          : (
            <>
              <div className="space-y-3">
                {rows.map(r => (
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
                  <div className="h-3 rounded-full overflow-hidden bg-[#1a1a1a] flex">
                    <div className="h-full bg-red-500" style={{ width: `${subscribed}%` }} />
                    <div className="h-full bg-[#2a2a2a]" style={{ width: `${unsubscribed}%` }} />
                  </div>
                  <div className="flex justify-between mt-1.5">
                    <span className="text-[10px] text-[#888] flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" />Subscribed {subscribed.toFixed(1)}%</span>
                    <span className="text-[10px] text-[#888] flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#2a2a2a] border border-[#444] inline-block" />Unsubs. {unsubscribed.toFixed(1)}%</span>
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
  const periodLabel = PERIOD_TABS.find(t => t.value === period)?.label ?? period.toUpperCase();
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Traffic source types</p>
      <p className="text-[10px] text-[#555] mb-3">Views · {periodLabel}</p>
      {trafficLoading
        ? <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
        : sources.length === 0
          ? <p className="text-xs text-[#444] text-center py-6">{trafficData?.dataSource === "none" ? "Connect YouTube" : "No traffic data"}</p>
          : (
            <>
              <div className="relative flex items-center justify-center mb-3">
                <ResponsiveContainer width="100%" height={120}>
                  <PieChart>
                    <Pie data={sources.slice(0, 6)} cx="50%" cy="50%" innerRadius={38} outerRadius={55} dataKey="views" paddingAngle={2} startAngle={90} endAngle={450}>
                      {sources.slice(0, 6).map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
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
                    <span className="text-[#555] text-[10px] shrink-0">{fmt(s.views)}</span>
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Top geographies</p>
      <p className="text-[10px] text-[#555] mb-3">Views by country · {periodLabel} · YouTube Analytics API</p>
      {audienceLoading
        ? <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
        : countries.length === 0
          ? <p className="text-xs text-[#444] text-center py-6">{audienceData?.dataSource === "none" ? "Connect YouTube" : "No geography data for this period."}</p>
          : (
            <div className="space-y-2">
              {countries.slice(0, 6).map((c: any, i: number) => (
                <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
                  <span className="text-base leading-none shrink-0">{getFlagEmoji(c.countryCode)}</span>
                  <span className="text-[#555] w-5 shrink-0 font-mono text-[10px]">{c.countryCode}</span>
                  <span className="text-[#888] flex-1 truncate min-w-0">{c.countryName || c.countryCode}</span>
                  <div className="w-16 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden shrink-0">
                    <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
                  </div>
                  <span className="text-white font-semibold w-9 text-right shrink-0">{c.percentage}%</span>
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-0.5">Device type</p>
      <p className="text-[10px] text-[#555] mb-3">Watch time by device</p>
      {audienceLoading
        ? <Skeleton className="h-32 w-full bg-[#1a1a1a]" />
        : devices.length === 0
          ? <p className="text-xs text-[#444] text-center py-6">{audienceData?.dataSource === "none" ? "Connect YouTube" : "No device data"}</p>
          : (
            <>
              <div className="relative flex items-center justify-center mb-3">
                <ResponsiveContainer width="100%" height={120}>
                  <PieChart>
                    <Pie data={devices} cx="50%" cy="50%" innerRadius={38} outerRadius={55} dataKey="percentage" paddingAngle={2} startAngle={90} endAngle={450}>
                      {devices.map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-3">Top traffic sources</p>
      {trafficLoading
        ? <Skeleton className="h-28 w-full bg-[#1a1a1a]" />
        : sources.length === 0
          ? <p className="text-xs text-[#444] text-center py-4">{trafficData?.dataSource === "none" ? "Connect YouTube" : "No data"}</p>
          : (
            <>
              <div className="relative flex justify-center mb-3">
                <ResponsiveContainer width="100%" height={90}>
                  <PieChart>
                    <Pie data={sources.slice(0, 5)} cx="50%" cy="50%" innerRadius={28} outerRadius={42} dataKey="views" paddingAngle={2}>
                      {sources.slice(0, 5).map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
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
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-3">Top countries</p>
      {audienceLoading
        ? <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-5 w-full bg-[#1a1a1a]" />)}</div>
        : countries.length === 0
          ? <p className="text-xs text-[#444] text-center py-4">{audienceData?.dataSource === "none" ? "Connect YouTube" : "No data"}</p>
          : (
            <div className="space-y-2">
              {countries.slice(0, 8).map((c: any, i: number) => (
                <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
                  <span className="text-sm leading-none shrink-0">{getFlagEmoji(c.countryCode)}</span>
                  <span className="text-[#888] flex-1 truncate">{c.countryName || c.countryCode}</span>
                  <div className="w-12 h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden shrink-0">
                    <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: i === 0 ? "#22c55e" : i === 1 ? "#3b82f6" : "#a855f7" }} />
                  </div>
                  <span className="text-white font-semibold w-9 text-right shrink-0">{c.percentage}%</span>
                </div>
              ))}
            </div>
          )}
      <button className="mt-3 text-[11px] text-[#555] hover:text-white transition-colors">See more</button>
    </div>
  );
}

// ─── Subscription Card ────────────────────────────────────────────────────────
function SubscriptionCard() {
  return (
    <div className="bg-[#111] border border-[#1e1e1e] rounded-xl p-4">
      <p className="text-xs font-semibold text-white mb-3">Subscription &amp; Billing</p>
      <div className="space-y-2">
        {[
          { color: "#555",    label: "Subscription status" },
          { color: "#22c55e", label: "Subscribed" },
          { color: "#ef4444", label: "Subscription Denied" },
          { color: "#444",    label: "Subscribing" },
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

// ─── Date range label ─────────────────────────────────────────────────────────
function getDateRangeLabel(period: string, statsData: any): string {
  if (statsData?.startDate && statsData?.endDate) {
    const s = new Date(statsData.startDate), e = new Date(statsData.endDate);
    const fmtD = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return `${fmtD(s)} – ${fmtD(e)}, ${e.getFullYear()}`;
  }
  const labels: Record<string, string> = { "7d": "Last 7 days", "28d": "Last 28 days", "90d": "Last 90 days", "365d": "Last 365 days", "lifetime": "All time" };
  if (labels[period]) return labels[period];
  const ym = period.match(/^year-(\d{4})$/); if (ym) return `Year ${ym[1]}`;
  const months: Record<string, string> = { jan:"January",feb:"February",mar:"March",apr:"April",may:"May",jun:"June",jul:"July",aug:"August",sep:"September",oct:"October",nov:"November",dec:"December" };
  return months[period] ?? period.toUpperCase();
}

// ─── Customize Panel ──────────────────────────────────────────────────────────
function CustomizePanel({ show, toggle, reset, visible, onClose }: {
  show: (id: SectionId) => boolean; toggle: (id: SectionId) => void;
  reset: () => void; visible: Set<SectionId>; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const groups = ["Main", "Analytics", "Content", "Sidebar"];
  return (
    <div ref={ref} className="absolute right-0 top-10 z-50 w-72 bg-[#111] border border-[#2a2a2a] rounded-xl shadow-2xl shadow-black/60 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold text-white">Customize sections</p>
        <div className="flex items-center gap-2">
          <button onClick={reset} className="text-[10px] text-[#555] hover:text-white transition-colors">Reset</button>
          <button onClick={onClose} className="text-[#555] hover:text-white transition-colors"><X className="w-4 h-4" /></button>
        </div>
      </div>
      <div className="space-y-4">
        {groups.map(group => {
          const items = SECTION_DEFS.filter(s => s.group === group);
          return (
            <div key={group}>
              <p className="text-[10px] text-[#444] uppercase tracking-wider font-semibold mb-2">{group}</p>
              <div className="space-y-1">
                {items.map(s => (
                  <label key={s.id} className="flex items-center justify-between gap-3 py-1.5 px-2 rounded-lg hover:bg-[#1a1a1a] cursor-pointer transition-colors">
                    <span className="text-xs text-[#aaa]">{s.label}</span>
                    <button onClick={() => toggle(s.id)}
                      className={cn("relative w-8 h-4 rounded-full transition-colors shrink-0", show(s.id) ? "bg-red-600" : "bg-[#2a2a2a]")}>
                      <span className={cn("absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform", show(s.id) ? "translate-x-4" : "translate-x-0.5")} />
                    </button>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [period, setPeriod] = useState("28d");
  const [panelOpen, setPanelOpen] = useState(false);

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
  const { data: topVideosRaw, isLoading: videosLoading } = useQuery({
    queryKey: ["dashboard-top-videos", period],
    queryFn: () => apiFetch(`/api/dashboard/top-videos?period=${period}`),
    staleTime: 5 * 60_000,
  });
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });

  const { show, toggle, reset, visible } = useSectionVisibility();

  const s = stats as any;
  const sp = (sparklines as any)?.sparklines ?? {};
  const allVideos: any[] = Array.isArray(topVideosRaw) ? topVideosRaw : [];
  const connectBanner = !(me as any)?.youtubeChannelId;
  const dateRangeLabel = getDateRangeLabel(period, s);
  const periodDisplay = PERIOD_TABS.find(t => t.value === period)?.label ?? period.toUpperCase();
  const hiddenCount = ALL_SECTIONS.length - visible.size;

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
          <button onClick={() => { window.location.href = `${BASE}/api/auth/google`; }}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors shrink-0">
            Connect YouTube
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Dashboard</h1>
          <p className="text-xs text-[#555] mt-0.5">Welcome back! Here's what's happening with your channel</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-3 bg-[#141414] border border-[#1e1e1e] rounded-lg px-3 py-2">
            <div className="text-right">
              <p className="text-[10px] text-[#555] leading-tight">{periodDisplay}</p>
              <p className="text-xs text-white font-semibold leading-tight">{dateRangeLabel}</p>
            </div>
          </div>
          <div className="relative">
            <button
              onClick={() => setPanelOpen(p => !p)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs transition-all",
                panelOpen ? "bg-red-600 border-red-600 text-white" : "bg-[#1a1a1a] border-[#1e1e1e] hover:border-[#2a2a2a] text-[#888] hover:text-white"
              )}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Sections
              {hiddenCount > 0 && (
                <span className="bg-red-600 text-white text-[9px] font-bold rounded-full px-1 min-w-[16px] text-center leading-4">
                  {hiddenCount}
                </span>
              )}
            </button>
            {panelOpen && (
              <CustomizePanel show={show} toggle={toggle} reset={reset} visible={visible} onClose={() => setPanelOpen(false)} />
            )}
          </div>
        </div>
      </div>

      {/* Period Tabs */}
      <PeriodTabs period={period} onChange={setPeriod} />

      {/* KPI Cards — 6 metrics */}
      {show("kpis") && (
        <div className="grid grid-cols-2 xl:grid-cols-6 gap-3">
          <KpiCard label="Views" value={s?.views} delta={s?.viewsDelta} icon={Eye}
            iconBg="bg-red-500/10" iconColor="text-red-500" sparkData={sp.views} sparkColor="#ef4444" loading={statsLoading} />
          <KpiCard label="Watch time (hrs)" value={s?.watchTimeHours} delta={s?.watchTimeDelta} icon={Clock}
            iconBg="bg-blue-500/10" iconColor="text-blue-500" sparkData={sp.watchTime} sparkColor="#3b82f6" loading={statsLoading} />
          <KpiCard label="Subscribers" value={s?.subscribers} delta={s?.subscribersDelta} icon={Users}
            iconBg="bg-green-500/10" iconColor="text-green-500" sparkData={sp.subscribers} sparkColor="#22c55e" loading={statsLoading} />
          <KpiCard label="Revenue (est.)" value={s?.estimatedRevenue} delta={s?.revenueDelta} prefix="$" icon={DollarSign}
            iconBg="bg-yellow-500/10" iconColor="text-yellow-500" sparkData={sp.revenue} sparkColor="#f59e0b" loading={statsLoading} />
          <KpiCard label="Impressions" value={s?.impressions} delta={null} icon={TrendingUp}
            iconBg="bg-purple-500/10" iconColor="text-purple-500" sparkData={[]} sparkColor="#a855f7" loading={statsLoading} />
          <KpiCard label="Likes" value={s?.likes} delta={null} icon={ThumbsUp}
            iconBg="bg-pink-500/10" iconColor="text-pink-500" sparkData={sp.likes} sparkColor="#ec4899" loading={statsLoading} />
        </div>
      )}

      {/* Main content area */}
      <div className="flex gap-4">
        {/* Left column */}
        <div className="flex-1 min-w-0 space-y-4">
          {show("performance") && <PerformanceChart period={period} />}

          {/* Analytics row */}
          {(show("engagement") || show("traffic-sources") || show("geography") || show("device")) && (
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {show("engagement") && <ViewersEngagedCard stats={s} audienceData={audienceData} />}
              {show("traffic-sources") && <TrafficSourceTypesCard period={period} trafficData={trafficData} trafficLoading={trafficLoading} />}
              {show("geography") && <TopGeographiesCard audienceData={audienceData} audienceLoading={audienceLoading} period={period} />}
              {show("device") && <DeviceTypeCard audienceData={audienceData} audienceLoading={audienceLoading} />}
            </div>
          )}

          {/* Top Shorts — full width */}
          {show("shorts") && (
            <TopShortsSection allVideos={allVideos} loading={videosLoading} period={period} />
          )}
        </div>

        {/* Right sidebar */}
        {(show("top-content") || show("realtime") || show("top-traffic") || show("top-countries") || show("subscription")) && (
          <div className="w-64 xl:w-72 shrink-0 space-y-4">
            {show("top-content") && <TopContentCard period={period} allVideos={allVideos} loading={videosLoading} />}
            {show("realtime") && <RealtimeCard />}
            {show("top-traffic") && <TopTrafficSourcesSidebar trafficData={trafficData} trafficLoading={trafficLoading} />}
            {show("top-countries") && <TopCountriesSidebar audienceData={audienceData} audienceLoading={audienceLoading} />}
            {show("subscription") && <SubscriptionCard />}
          </div>
        )}
      </div>
    </div>
  );
}
