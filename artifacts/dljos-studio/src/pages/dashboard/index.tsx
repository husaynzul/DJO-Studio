import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useGetDashboardStats, useGetDashboardRealtime, useGetDashboardTopVideos,
  useGetDashboardAiInsights, useGetMe, getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp, Users, Clock, DollarSign, Eye, ArrowUpRight, ArrowDownRight,
  Zap, RefreshCw, AlertTriangle, CheckCircle, XCircle, ExternalLink,
  ThumbsUp, MessageSquare, Share2, MousePointerClick, Monitor, Smartphone,
  Globe, BarChart3, ChevronDown, Activity, Target, Search, MapPin,
  Play, Calendar, Download
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, BarChart, Bar, Legend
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

function parseDuration(iso?: string | null): string {
  if (!iso) return "—";
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return iso;
  const h = parseInt(m[1] || "0");
  const min = parseInt(m[2] || "0");
  const sec = parseInt(m[3] || "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

const CHART_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#64748b", "#10b981", "#ec4899"];

const PERIOD_OPTIONS = [
  { label: "Last 30 Days", value: "30d" },
  { label: "Last 60 Days", value: "60d" },
  { label: "Last 90 Days", value: "90d" },
  { label: "Last Year", value: "365d" },
  { label: "Lifetime", value: "lifetime" },
];

// ─── Period Selector ─────────────────────────────────────────────────────────
function PeriodSelector({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  return (
    <div className="flex items-center gap-1 bg-[#0d0d0d] border border-[#2a2a2a] rounded-lg p-1">
      {PERIOD_OPTIONS.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            "px-3 py-1.5 text-xs rounded-md font-medium transition-all",
            period === opt.value
              ? "bg-red-600 text-white shadow"
              : "text-[#888] hover:text-white hover:bg-[#1a1a1a]"
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ title, value, delta, icon: Icon, prefix = "", suffix = "", color = "text-primary", loading }: {
  title: string; value?: number | null; delta?: number | null;
  icon: any; prefix?: string; suffix?: string; color?: string; loading?: boolean;
}) {
  const isPositive = (delta ?? 0) >= 0;
  return (
    <div className="bg-[#111] border border-[#222] rounded-xl p-4 hover:border-[#333] transition-colors">
      <div className="flex justify-between items-start mb-3">
        <p className="text-xs text-[#666] uppercase tracking-wider font-medium">{title}</p>
        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center bg-opacity-10", color.replace("text-", "bg-") + "/10")}>
          <Icon className={cn("w-4 h-4", color)} />
        </div>
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24 mb-2 bg-[#1a1a1a]" />
      ) : (
        <h3 className="text-2xl font-bold text-white tracking-tight mb-1">
          {prefix}{fmt(value)}{suffix}
        </h3>
      )}
      <div className="flex items-center text-xs">
        {loading ? <Skeleton className="h-4 w-16 bg-[#1a1a1a]" /> :
          delta === null || delta === undefined ? (
            <span className="text-[#555]">All time</span>
          ) : (
            <span className={cn("flex items-center font-medium gap-0.5", isPositive ? "text-green-500" : "text-red-400")}>
              {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {Math.abs(delta)}%
              <span className="text-[#555] font-normal ml-1">vs prev period</span>
            </span>
          )
        }
      </div>
    </div>
  );
}

// ─── Connect Banner ───────────────────────────────────────────────────────────
function ConnectBanner({ channelId }: { channelId?: string | null }) {
  if (channelId) return null;
  return (
    <div className="flex items-center justify-between p-4 bg-red-950/20 border border-red-900/40 rounded-xl">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 bg-red-600/20 rounded-lg flex items-center justify-center">
          <Play className="w-4 h-4 text-red-500" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Connect your YouTube channel</p>
          <p className="text-xs text-[#666]">Sign in with Google to see your real analytics data</p>
        </div>
      </div>
      <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white" onClick={() => { window.location.href = `${BASE}/api/auth/google`; }}>
        Connect YouTube
      </Button>
    </div>
  );
}

// ─── Channel Header ───────────────────────────────────────────────────────────
function ChannelHeader({ channel, me }: { channel: any; me: any }) {
  const name = channel?.title ?? me?.youtubeChannelName ?? me?.name ?? "Your Channel";
  const thumb = channel?.thumbnail ?? me?.youtubeChannelThumbnail ?? me?.avatarUrl;
  const customUrl = channel?.customUrl;
  const subs = channel?.subscriberCount ?? null;
  const videos = channel?.videoCount ?? null;
  const totalViews = channel?.viewCount ?? null;

  return (
    <div className="relative rounded-xl overflow-hidden bg-[#111] border border-[#222]">
      <div className="h-20 bg-gradient-to-r from-red-950/60 via-[#1a0505] to-[#0d0d0d]" />
      <div className="px-5 pb-4">
        <div className="flex items-end justify-between -mt-8">
          <div className="flex items-end gap-3">
            {thumb ? (
              <img src={thumb} alt={name} className="w-14 h-14 rounded-xl border-2 border-[#111] object-cover" />
            ) : (
              <div className="w-14 h-14 rounded-xl border-2 border-[#111] bg-red-600/20 flex items-center justify-center text-xl font-bold text-red-500">
                {name[0]}
              </div>
            )}
            <div className="mb-1">
              <h2 className="text-base font-bold text-white">{name}</h2>
              {customUrl && <p className="text-xs text-[#555]">@{customUrl.replace("@", "")}</p>}
            </div>
          </div>
          {customUrl && (
            <a href={`https://youtube.com/${customUrl}`} target="_blank" rel="noopener noreferrer"
              className="mb-1 flex items-center gap-1 text-xs text-[#555] hover:text-white transition-colors">
              <ExternalLink className="w-3 h-3" /> View Channel
            </a>
          )}
        </div>
        <div className="flex gap-6 mt-3 pt-3 border-t border-[#1a1a1a]">
          {[
            { label: "Subscribers", value: subs },
            { label: "Videos", value: videos },
            { label: "Total Views", value: totalViews },
          ].map(({ label, value }) => (
            <div key={label}>
              <p className="text-[10px] text-[#555] uppercase tracking-wider">{label}</p>
              <p className="text-sm font-bold text-white">{fmt(value)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Performance Chart ────────────────────────────────────────────────────────
function PerformanceChart({ period }: { period: string }) {
  const [metric, setMetric] = useState<"views" | "watchTime" | "subscribers" | "impressions">("views");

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

  const METRIC_CONFIG = {
    views: { label: "Views", color: "#ef4444" },
    watchTime: { label: "Watch Time", color: "#3b82f6" },
    subscribers: { label: "Subscribers", color: "#22c55e" },
    impressions: { label: "Impressions", color: "#f59e0b" },
  };

  const cfg = METRIC_CONFIG[metric];

  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-white">Channel Performance</CardTitle>
          <div className="flex gap-1 flex-wrap">
            {(Object.keys(METRIC_CONFIG) as Array<keyof typeof METRIC_CONFIG>).map(m => (
              <button key={m} onClick={() => setMetric(m)}
                className={cn(
                  "px-2.5 py-1 text-xs rounded-md font-medium transition-all border",
                  metric === m ? "text-white border-transparent" : "border-[#222] text-[#666] hover:text-white"
                )}
                style={metric === m ? { backgroundColor: METRIC_CONFIG[m].color + "25", borderColor: METRIC_CONFIG[m].color } : {}}
              >
                {METRIC_CONFIG[m].label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? <Skeleton className="h-52 w-full bg-[#1a1a1a]" /> :
          chartData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-[#555] text-sm">
              No data available. Connect your YouTube channel first.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={cfg.color} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={cfg.color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#555", fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: "#555", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} />
                <Tooltip contentStyle={{ backgroundColor: "#161616", border: "1px solid #2a2a2a", borderRadius: "8px", fontSize: 11 }}
                  labelStyle={{ color: "#fff" }} itemStyle={{ color: cfg.color }} formatter={(v: any) => [fmt(v), cfg.label]} />
                <Area type="monotone" dataKey="value" stroke={cfg.color} strokeWidth={2} fill="url(#perfGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
      </CardContent>
    </Card>
  );
}

// ─── Realtime Card ────────────────────────────────────────────────────────────
function RealtimeCard() {
  const { data } = useGetDashboardRealtime();
  const topVideos = (data as any)?.topRealtimeVideos ?? [];
  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Realtime
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[#0d0d0d] rounded-lg p-3 border border-[#1a1a1a]">
            <p className="text-[10px] text-[#555] uppercase tracking-wider mb-1">Views Today</p>
            <h3 className="text-xl font-bold text-white">{fmt((data as any)?.viewsToday)}</h3>
          </div>
          <div className="bg-[#0d0d0d] rounded-lg p-3 border border-[#1a1a1a]">
            <p className="text-[10px] text-[#555] uppercase tracking-wider mb-1">Watch Min</p>
            <h3 className="text-xl font-bold text-white">{fmt((data as any)?.watchMinutesToday)}</h3>
          </div>
        </div>
        {topVideos.length > 0 && (
          <div>
            <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2">Latest Videos</p>
            <div className="space-y-2">
              {topVideos.slice(0, 4).map((v: any) => (
                <div key={v.id} className="flex items-center gap-2 text-xs">
                  {v.thumbnail ? (
                    <img src={v.thumbnail} alt="" className="w-10 h-7 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                  ) : (
                    <div className="w-10 h-7 rounded bg-[#1a1a1a] shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white/80 truncate leading-tight">{v.title}</p>
                    <p className="text-[#555]">{fmt(v.views)} views</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Traffic Sources Card ──────────────────────────────────────────────────────
function TrafficSourcesCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-traffic", period],
    queryFn: () => apiFetch(`/api/dashboard/traffic-sources?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const sources: any[] = data?.sources ?? [];
  const searchTerms: any[] = data?.searchTerms ?? [];

  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Globe className="w-3.5 h-3.5 text-[#666]" />
          Traffic Sources
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-48 w-full bg-[#1a1a1a]" /> : sources.length === 0 ? (
          <p className="text-xs text-[#555] text-center py-8">{data?.message || "No traffic data available"}</p>
        ) : (
          <div className="space-y-4">
            {/* Donut chart */}
            <ResponsiveContainer width="100%" height={140}>
              <PieChart>
                <Pie data={sources.slice(0, 8)} cx="50%" cy="50%" innerRadius={40} outerRadius={62}
                  dataKey="views" paddingAngle={2}>
                  {sources.slice(0, 8).map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#161616", border: "1px solid #222", borderRadius: "6px", fontSize: 11 }}
                  formatter={(v: any, _: any, p: any) => [fmt(v) + " views", p?.payload?.source]} />
              </PieChart>
            </ResponsiveContainer>

            {/* Source list */}
            <div className="space-y-1.5">
              {sources.slice(0, 7).map((s: any, i: number) => (
                <div key={s.rawSource} className="flex items-center gap-2 text-xs">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <span className="text-[#777] flex-1 truncate">{s.source}</span>
                  <span className="font-semibold text-white shrink-0">{s.percentage}%</span>
                  <span className="text-[#444] shrink-0 w-12 text-right">{fmt(s.views)}</span>
                </div>
              ))}
            </div>

            {/* Search terms */}
            {searchTerms.length > 0 && (
              <div className="border-t border-[#1a1a1a] pt-3">
                <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2 flex items-center gap-1">
                  <Search className="w-3 h-3" /> Top Search Terms
                </p>
                <div className="space-y-1">
                  {searchTerms.slice(0, 8).map((t: any, i: number) => (
                    <div key={t.term} className="flex items-center justify-between text-xs">
                      <span className="text-[#777] truncate flex-1 mr-2">{i + 1}. {t.term}</span>
                      <span className="text-white font-medium shrink-0">{fmt(t.views)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Audience Card ────────────────────────────────────────────────────────────
function AudienceCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-audience", period],
    queryFn: () => apiFetch(`/api/dashboard/audience?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const ageGroups: any[] = data?.ageGroups ?? [];
  const gender = data?.genderSplit;
  const countries: any[] = data?.topCountries ?? [];
  const devices: any[] = data?.deviceTypes ?? [];

  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-[#666]" />
          Audience
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? <Skeleton className="h-48 w-full bg-[#1a1a1a]" /> : (
          <>
            {/* Gender Split */}
            {gender && (gender.male !== null || gender.female !== null) && (
              <div>
                <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2">Gender</p>
                <div className="space-y-1.5">
                  {[
                    { label: "Male", value: gender.male, color: "#3b82f6" },
                    { label: "Female", value: gender.female, color: "#ec4899" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="flex items-center gap-2 text-xs">
                      <span className="text-[#777] w-12">{label}</span>
                      <div className="flex-1 bg-[#1a1a1a] rounded-full h-1.5 overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${value ?? 0}%`, backgroundColor: color }} />
                      </div>
                      <span className="font-semibold text-white w-10 text-right">{value?.toFixed(1) ?? "—"}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Age Groups */}
            {ageGroups.length > 0 && (
              <div>
                <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2">Age Groups</p>
                <ResponsiveContainer width="100%" height={120}>
                  <BarChart data={ageGroups} margin={{ top: 0, right: 0, left: -28, bottom: 0 }}>
                    <XAxis dataKey="range" tick={{ fill: "#555", fontSize: 9 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: "#555", fontSize: 9 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#161616", border: "1px solid #222", borderRadius: "6px", fontSize: 11 }}
                      formatter={(v: any, name: string) => [`${v?.toFixed(1)}%`, name]} />
                    <Bar dataKey="male" name="Male" fill="#3b82f6" radius={[2, 2, 0, 0]} maxBarSize={10} />
                    <Bar dataKey="female" name="Female" fill="#ec4899" radius={[2, 2, 0, 0]} maxBarSize={10} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Top Countries */}
            {countries.length > 0 && (
              <div>
                <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Top Countries
                </p>
                <div className="space-y-1.5">
                  {countries.slice(0, 8).map((c: any, i: number) => (
                    <div key={c.countryCode} className="flex items-center gap-2 text-xs">
                      <span className="text-[#777] flex-1 truncate">{c.countryName || c.countryCode}</span>
                      <div className="w-20 bg-[#1a1a1a] rounded-full h-1 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${c.percentage}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      </div>
                      <span className="font-semibold text-white w-9 text-right">{c.percentage}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Devices */}
            {devices.length > 0 && (
              <div>
                <p className="text-[10px] text-[#555] uppercase tracking-wider font-semibold mb-2">Devices</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {devices.slice(0, 4).map((d: any) => (
                    <div key={d.device} className="flex items-center gap-2 px-2 py-1.5 bg-[#0d0d0d] border border-[#1a1a1a] rounded-lg">
                      {d.device === "Mobile" ? <Smartphone className="w-3 h-3 text-[#555] shrink-0" /> : <Monitor className="w-3 h-3 text-[#555] shrink-0" />}
                      <div className="min-w-0">
                        <p className="text-xs text-white font-semibold">{d.percentage}%</p>
                        <p className="text-[10px] text-[#555] truncate">{d.device}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {countries.length === 0 && ageGroups.length === 0 && (
              <p className="text-xs text-[#555] text-center py-6">{data?.message || "No audience data available"}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Geography Card ───────────────────────────────────────────────────────────
function GeographyCard({ period }: { period: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-audience", period],
    queryFn: () => apiFetch(`/api/dashboard/audience?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const countries: any[] = data?.topCountries ?? [];

  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Globe className="w-3.5 h-3.5 text-[#666]" />
          Top Countries
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <div className="space-y-2">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-7 w-full bg-[#1a1a1a]" />)}</div>
          : countries.length === 0 ? (
            <p className="text-xs text-[#555] text-center py-6">No geography data</p>
          ) : (
            <div className="space-y-2">
              {countries.slice(0, 15).map((c: any, i: number) => (
                <div key={c.countryCode} className="flex items-center gap-3 text-xs group">
                  <span className="text-[#444] w-4 text-right shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="text-white font-medium truncate">{c.countryName || c.countryCode}</span>
                      <span className="text-[#555] ml-2 shrink-0">{fmt(c.views)}</span>
                    </div>
                    <div className="h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all"
                        style={{ width: `${c.percentage}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                    </div>
                  </div>
                  <span className="font-bold text-white w-10 text-right shrink-0">{c.percentage}%</span>
                </div>
              ))}
            </div>
          )}
      </CardContent>
    </Card>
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
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Play className="w-3.5 h-3.5 text-[#666]" />
          Top Content
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full bg-[#1a1a1a]" />)}</div>
        ) : videos.length === 0 ? (
          <p className="text-xs text-[#555] text-center py-6">No video data available</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1a1a1a]">
                  <th className="pb-2 pl-1 text-left text-[#555] font-medium w-6">#</th>
                  <th className="pb-2 text-left text-[#555] font-medium min-w-[160px]">Video</th>
                  <th className="pb-2 text-right text-[#555] font-medium">Views</th>
                  <th className="pb-2 text-right text-[#555] font-medium hidden sm:table-cell">CTR</th>
                  <th className="pb-2 text-right text-[#555] font-medium hidden sm:table-cell">AVD</th>
                  <th className="pb-2 text-right text-[#555] font-medium hidden md:table-cell">Impressions</th>
                  <th className="pb-2 pr-1"></th>
                </tr>
              </thead>
              <tbody>
                {videos.slice(0, 10).map((v: any, i: number) => (
                  <tr key={v.id} className="border-b border-[#0f0f0f] hover:bg-[#161616] transition-colors">
                    <td className="py-2.5 pl-1 text-[#444]">{i + 1}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt="" className="w-14 h-8 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                        ) : (
                          <div className="w-14 h-8 rounded bg-[#1a1a1a] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-white/90 line-clamp-2 leading-tight text-[11px]">{v.title}</p>
                          <p className="text-[#444] text-[10px]">{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : ""}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 text-right text-white font-semibold">{fmt(v.views)}</td>
                    <td className="py-2.5 text-right text-[#888] hidden sm:table-cell">
                      {v.ctr !== null ? `${v.ctr}%` : "—"}
                    </td>
                    <td className="py-2.5 text-right text-[#888] hidden sm:table-cell">
                      {v.avgViewDuration !== null ? `${v.avgViewDuration}m` : "—"}
                    </td>
                    <td className="py-2.5 text-right text-[#888] hidden md:table-cell">{fmt(v.impressions)}</td>
                    <td className="py-2.5 pr-1">
                      <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-[#444] hover:text-red-500 transition-colors">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Video Library ────────────────────────────────────────────────────────────
function VideoTable() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-videos"],
    queryFn: () => apiFetch("/api/dashboard/videos?maxResults=25"),
    staleTime: 5 * 60_000,
  });
  const videos: any[] = (data?.videos ?? []).filter((v: any) =>
    !search || v.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm font-semibold">Content Library</CardTitle>
          <input type="text" placeholder="Search videos..." value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-7 px-3 text-xs bg-[#0d0d0d] border border-[#222] rounded-md text-white placeholder:text-[#444] focus:outline-none focus:border-red-600/60" />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full bg-[#1a1a1a]" />)}</div>
        ) : videos.length === 0 ? (
          <p className="text-xs text-[#555] text-center py-8">
            {data?.dataSource === "none" ? "Connect YouTube to see your videos" : "No videos found"}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left border-b border-[#1a1a1a]">
                  <th className="pb-2 pl-1 text-[#555] font-medium w-8">#</th>
                  <th className="pb-2 text-[#555] font-medium min-w-[180px]">Video</th>
                  <th className="pb-2 text-[#555] font-medium text-right">Views</th>
                  <th className="pb-2 text-[#555] font-medium text-right hidden sm:table-cell">CTR</th>
                  <th className="pb-2 text-[#555] font-medium text-right hidden sm:table-cell">AVD</th>
                  <th className="pb-2 text-[#555] font-medium text-right hidden md:table-cell">Likes</th>
                  <th className="pb-2 text-[#555] font-medium text-right hidden md:table-cell">Duration</th>
                  <th className="pb-2 pr-1"></th>
                </tr>
              </thead>
              <tbody>
                {videos.map((v: any, i: number) => (
                  <tr key={v.id} className="border-b border-[#0f0f0f] hover:bg-[#161616] transition-colors">
                    <td className="py-2.5 pl-1 text-[#444]">{i + 1}</td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt="" className="w-16 h-9 rounded object-cover shrink-0 bg-[#1a1a1a]" />
                        ) : (
                          <div className="w-16 h-9 rounded bg-[#1a1a1a] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-white/90 line-clamp-2 leading-tight">{v.title}</p>
                          <p className="text-[#444] text-[10px]">{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : ""}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 text-right text-white font-semibold">{fmt(v.views)}</td>
                    <td className="py-2.5 text-right text-[#888] hidden sm:table-cell">{v.ctr !== null ? `${v.ctr}%` : "—"}</td>
                    <td className="py-2.5 text-right text-[#888] hidden sm:table-cell">{v.avgViewDuration !== null ? `${v.avgViewDuration}m` : "—"}</td>
                    <td className="py-2.5 text-right text-[#888] hidden md:table-cell">{fmt(v.likes)}</td>
                    <td className="py-2.5 text-right text-[#888] hidden md:table-cell">{parseDuration(v.duration)}</td>
                    <td className="py-2.5 pr-1">
                      <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-[#444] hover:text-red-500 transition-colors">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── AI Insights ──────────────────────────────────────────────────────────────
function AiInsightsCard() {
  const { data: insights } = useGetDashboardAiInsights();
  const list = Array.isArray(insights) ? insights : [];
  const TYPE_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
    tip: { color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20", label: "TIP" },
    opportunity: { color: "text-green-400", bg: "bg-green-500/10 border-green-500/20", label: "OPPORTUNITY" },
    warning: { color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20", label: "WARNING" },
    info: { color: "text-[#888]", bg: "bg-[#1a1a1a] border-[#222]", label: "INFO" },
  };
  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-red-500" />
          AI Insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {list.length === 0 ? (
          <p className="text-xs text-[#555] py-4 text-center">Connect YouTube to unlock AI insights</p>
        ) : list.map((insight: any) => {
          const cfg = TYPE_CONFIG[insight.type] ?? TYPE_CONFIG.info;
          return (
            <div key={insight.id} className={cn("p-3 rounded-lg border text-xs", cfg.bg)}>
              <p className={cn("text-[9px] font-bold mb-1 uppercase tracking-widest", cfg.color)}>{cfg.label}</p>
              <p className="text-white/80 leading-relaxed">{insight.message}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

// ─── Diagnostics ──────────────────────────────────────────────────────────────
function DiagnosticsPanel() {
  const [open, setOpen] = useState(false);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["dashboard-diagnostics"],
    queryFn: () => apiFetch("/api/dashboard/diagnostics"),
    enabled: open, staleTime: 60_000,
  });
  const StatusIcon = ({ status }: { status: string }) => {
    if (status === "ok" || status === "valid") return <CheckCircle className="w-3.5 h-3.5 text-green-500" />;
    if (status === "not_connected" || status === "not_tested") return <XCircle className="w-3.5 h-3.5 text-[#444]" />;
    return <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />;
  };
  return (
    <Card className="bg-[#111] border-[#222]">
      <CardHeader className="pb-2 cursor-pointer" onClick={() => setOpen(!open)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-medium flex items-center gap-2 text-[#555]">
            <BarChart3 className="w-3.5 h-3.5" /> Developer Diagnostics
          </CardTitle>
          <div className="flex items-center gap-2">
            {open && (
              <Button variant="ghost" size="sm" className="h-5 px-2 text-[10px] text-[#555] hover:text-white"
                onClick={e => { e.stopPropagation(); refetch(); }}>
                <RefreshCw className="w-2.5 h-2.5 mr-1" /> Refresh
              </Button>
            )}
            <ChevronDown className={cn("w-3.5 h-3.5 text-[#444] transition-transform", open && "rotate-180")} />
          </div>
        </div>
      </CardHeader>
      {open && (
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-4 w-full bg-[#1a1a1a]" />)}</div>
          ) : data ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: "OAuth", value: data.oauthStatus, status: data.oauthStatus },
                  { label: "Refresh Token", value: data.hasRefreshToken ? "stored" : "missing", status: data.hasRefreshToken ? "ok" : "not_connected" },
                  { label: "Channel", value: data.channelId || "not linked", status: data.hasChannelLinked ? "ok" : "not_connected" },
                  { label: "Data API", value: data.youtubeDataApiStatus, status: data.youtubeDataApiStatus },
                  { label: "Analytics API", value: data.youtubeAnalyticsApiStatus, status: data.youtubeAnalyticsApiStatus },
                  { label: "User", value: data.userEmail, status: "ok" },
                ].map(({ label, value, status }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <StatusIcon status={status} />
                    <span className="text-[#555]">{label}:</span>
                    <span className="text-white font-medium truncate">{value}</span>
                  </div>
                ))}
              </div>
              {data.lastApiError && (
                <div className="p-2 bg-red-950/20 border border-red-900/30 rounded-lg">
                  <p className="text-[10px] text-red-400 font-semibold mb-1">Last API Error</p>
                  <p className="text-[10px] text-red-300 break-all">{data.lastApiError}</p>
                </div>
              )}
            </div>
          ) : <p className="text-xs text-[#555]">No diagnostics available</p>}
        </CardContent>
      )}
    </Card>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [period, setPeriod] = useState("30d");

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboard-stats", period],
    queryFn: () => apiFetch(`/api/dashboard/stats?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });
  const { data: channel } = useQuery({
    queryKey: ["dashboard-channel"],
    queryFn: () => apiFetch("/api/dashboard/channel").then(d => d.channel),
    staleTime: 5 * 60_000, retry: false,
  });

  const hasYouTube = !!(me as any)?.youtubeChannelId;
  const s = stats as any;
  const periodLabel = PERIOD_OPTIONS.find(o => o.value === period)?.label ?? period;

  return (
    <div className="space-y-4 pb-8">
      <ConnectBanner channelId={(me as any)?.youtubeChannelId} />

      {hasYouTube && <ChannelHeader channel={channel} me={me} />}

      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Dashboard</h1>
          <p className="text-[#555] text-xs mt-0.5">
            {(me as any)?.youtubeChannelName ? `${(me as any).youtubeChannelName} · ` : ""}
            Showing data for <span className="text-white">{periodLabel}</span>
          </p>
        </div>
        <PeriodSelector period={period} onChange={setPeriod} />
      </div>

      {/* Main KPI cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard title="Views" value={s?.views} delta={s?.viewsDelta} icon={Eye} color="text-red-400" loading={statsLoading} />
        <StatCard title="Watch Time (hrs)" value={s?.watchTimeHours} delta={s?.watchTimeDelta} icon={Clock} color="text-blue-400" loading={statsLoading} />
        <StatCard title="Subscribers" value={s?.subscribers} delta={null} icon={Users} color="text-green-400" loading={statsLoading} />
        <StatCard title="Est. Revenue" value={s?.estimatedRevenue} delta={null} icon={DollarSign} prefix="$" color="text-amber-400" loading={statsLoading} />
      </div>

      {/* Secondary KPI cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard title="Impressions" value={s?.impressions} delta={null} icon={Target} color="text-purple-400" loading={statsLoading} />
        <StatCard title="CTR" value={s?.ctr} delta={null} icon={MousePointerClick} suffix="%" color="text-cyan-400" loading={statsLoading} />
        <StatCard title="Avg View Duration" value={s?.avgViewDuration} delta={null} icon={Activity} suffix=" min" color="text-orange-400" loading={statsLoading} />
        <StatCard title="Net Subscribers" value={s?.netSubscribers} delta={null} icon={TrendingUp} color="text-emerald-400" loading={statsLoading} />
      </div>

      {/* Engagement mini strip */}
      {s?.likes !== null && s?.likes !== undefined && (
        <div className="grid gap-3 grid-cols-3">
          {[
            { icon: ThumbsUp, label: "Likes", value: s?.likes, color: "text-blue-400" },
            { icon: MessageSquare, label: "Comments", value: s?.comments, color: "text-green-400" },
            { icon: Share2, label: "Shares", value: s?.shares, color: "text-amber-400" },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="flex items-center gap-3 p-3 bg-[#111] border border-[#222] rounded-xl">
              <Icon className={cn("w-4 h-4 shrink-0", color)} />
              <div>
                <p className="text-[10px] text-[#555] uppercase tracking-wider">{label}</p>
                <p className="text-sm font-bold text-white">{fmt(value)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Performance chart + Realtime */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PerformanceChart period={period} />
        </div>
        <RealtimeCard />
      </div>

      {/* Traffic + Audience + AI */}
      <div className="grid gap-4 lg:grid-cols-3">
        <TrafficSourcesCard period={period} />
        <AudienceCard period={period} />
        <AiInsightsCard />
      </div>

      {/* Geography full width */}
      <GeographyCard period={period} />

      {/* Top Content */}
      <TopContentCard period={period} />

      {/* Video Library */}
      <VideoTable />

      {/* Diagnostics */}
      <DiagnosticsPanel />
    </div>
  );
}
