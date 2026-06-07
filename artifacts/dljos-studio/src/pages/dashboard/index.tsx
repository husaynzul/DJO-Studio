import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Globe, BarChart3, ChevronDown, Activity, Target
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Legend, BarChart, Bar, LineChart, Line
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

const CHART_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#64748b"];

function StatCard({ title, value, delta, icon: Icon, prefix = "", suffix = "", color = "text-primary" }: {
  title: string; value?: number | null; delta?: number | null;
  icon: any; prefix?: string; suffix?: string; color?: string;
}) {
  const isPositive = (delta ?? 0) >= 0;
  return (
    <Card className="bg-[#141414] border-[#2a2a2a] overflow-hidden hover:border-[#3a3a3a] transition-colors">
      <CardContent className="p-5">
        <div className="flex justify-between items-start">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            <div className="flex items-baseline gap-1">
              {value === undefined ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <h3 className="text-2xl font-bold tracking-tight text-white">
                  {prefix}{fmt(value)}{suffix}
                </h3>
              )}
            </div>
          </div>
          <div className={cn("p-2.5 rounded-lg bg-opacity-10", color.replace("text-", "bg-"))}>
            <Icon className={cn("w-4 h-4", color)} />
          </div>
        </div>
        <div className="mt-3 flex items-center text-xs">
          {delta === undefined ? (
            <Skeleton className="h-4 w-20" />
          ) : delta === null ? (
            <span className="text-muted-foreground">vs last 28d</span>
          ) : (
            <span className={cn("flex items-center font-medium", isPositive ? "text-green-500" : "text-red-400")}>
              {isPositive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
              {Math.abs(delta)}%
              <span className="text-muted-foreground ml-1 font-normal">vs last 28d</span>
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ConnectBanner({ channelId }: { channelId?: string | null }) {
  if (channelId) return null;
  return (
    <div className="flex items-center justify-between p-4 bg-primary/10 border border-primary/30 rounded-lg">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center">
          <Activity className="w-4 h-4 text-primary" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Connect your YouTube channel</p>
          <p className="text-xs text-muted-foreground">Sign in with Google to see your real analytics data</p>
        </div>
      </div>
      <Button size="sm" onClick={() => { window.location.href = `${BASE}/api/auth/google`; }}>
        Connect YouTube
      </Button>
    </div>
  );
}

function ChannelHeader({ channel, me }: { channel: any; me: any }) {
  const name = channel?.title ?? me?.youtubeChannelName ?? me?.name ?? "Your Channel";
  const thumb = channel?.thumbnail ?? me?.youtubeChannelThumbnail ?? me?.avatarUrl;
  const customUrl = channel?.customUrl;
  const subs = channel?.subscriberCount ?? null;
  const videos = channel?.videoCount ?? null;
  const totalViews = channel?.viewCount ?? null;
  const country = channel?.country;

  return (
    <div className="relative rounded-xl overflow-hidden bg-[#141414] border border-[#2a2a2a]">
      {channel?.banner && (
        <div className="h-28 bg-gradient-to-r from-[#1a1a2e] to-[#16213e] overflow-hidden">
          <img src={channel.banner} alt="Channel banner" className="w-full h-full object-cover opacity-60" />
        </div>
      )}
      {!channel?.banner && (
        <div className="h-20 bg-gradient-to-r from-primary/20 via-[#1a1a2e] to-[#16213e]" />
      )}
      <div className="px-5 pb-4">
        <div className="flex items-end justify-between -mt-8">
          <div className="flex items-end gap-4">
            {thumb ? (
              <img src={thumb} alt={name} className="w-16 h-16 rounded-full border-4 border-[#141414] object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-full border-4 border-[#141414] bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary">
                {name[0]}
              </div>
            )}
            <div className="mb-1">
              <h2 className="text-lg font-bold text-white">{name}</h2>
              {customUrl && <p className="text-xs text-muted-foreground">@{customUrl.replace("@", "")}</p>}
              {country && <p className="text-xs text-muted-foreground">{country}</p>}
            </div>
          </div>
          {customUrl && (
            <a
              href={`https://youtube.com/${customUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              View Channel
            </a>
          )}
        </div>
        <div className="flex gap-6 mt-3 pt-3 border-t border-[#2a2a2a]">
          <div>
            <p className="text-xs text-muted-foreground">Subscribers</p>
            <p className="text-sm font-bold text-white">{fmt(subs)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Videos</p>
            <p className="text-sm font-bold text-white">{fmt(videos)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Views</p>
            <p className="text-sm font-bold text-white">{fmt(totalViews)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function DiagnosticsPanel() {
  const [open, setOpen] = useState(false);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["dashboard-diagnostics"],
    queryFn: () => apiFetch("/api/dashboard/diagnostics"),
    enabled: open,
    staleTime: 60_000,
  });

  const StatusIcon = ({ status }: { status: string }) => {
    if (status === "ok" || status === "valid") return <CheckCircle className="w-3.5 h-3.5 text-green-500" />;
    if (status === "not_connected" || status === "not_tested") return <XCircle className="w-3.5 h-3.5 text-muted-foreground" />;
    return <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />;
  };

  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-2 cursor-pointer" onClick={() => setOpen(!open)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5 text-muted-foreground" />
            Developer Diagnostics
          </CardTitle>
          <div className="flex items-center gap-2">
            {open && (
              <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={(e) => { e.stopPropagation(); refetch(); }}>
                <RefreshCw className="w-3 h-3 mr-1" /> Refresh
              </Button>
            )}
            <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", open && "rotate-180")} />
          </div>
        </div>
      </CardHeader>
      {open && (
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}
            </div>
          ) : data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <StatusIcon status={data.oauthStatus} />
                  <span className="text-muted-foreground">OAuth:</span>
                  <span className="text-white font-medium">{data.oauthStatus}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusIcon status={data.hasRefreshToken ? "ok" : "not_connected"} />
                  <span className="text-muted-foreground">Refresh Token:</span>
                  <span className="text-white font-medium">{data.hasRefreshToken ? "stored" : "missing"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusIcon status={data.hasChannelLinked ? "ok" : "not_connected"} />
                  <span className="text-muted-foreground">Channel:</span>
                  <span className="text-white font-medium truncate">{data.channelId || "not linked"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusIcon status={data.youtubeDataApiStatus} />
                  <span className="text-muted-foreground">Data API:</span>
                  <span className="text-white font-medium">{data.youtubeDataApiStatus}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusIcon status={data.youtubeAnalyticsApiStatus} />
                  <span className="text-muted-foreground">Analytics API:</span>
                  <span className="text-white font-medium">{data.youtubeAnalyticsApiStatus}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">User:</span>
                  <span className="text-white font-medium truncate">{data.userEmail}</span>
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2 font-semibold">Granted Scopes</p>
                <div className="space-y-1">
                  {data.requiredScopes?.map((scope: string) => {
                    const granted = data.grantedScopes?.includes(scope);
                    return (
                      <div key={scope} className="flex items-center gap-2 text-xs">
                        {granted ? <CheckCircle className="w-3 h-3 text-green-500 shrink-0" /> : <XCircle className="w-3 h-3 text-red-500 shrink-0" />}
                        <span className={granted ? "text-white" : "text-red-400"}>{scope.split("/").pop()}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {data.lastApiError && (
                <div className="p-3 bg-red-950/30 border border-red-900/50 rounded-lg">
                  <p className="text-xs text-red-400 font-semibold mb-1">Last API Error</p>
                  <p className="text-xs text-red-300 break-all">{data.lastApiError}</p>
                </div>
              )}

              <p className="text-[10px] text-muted-foreground">Checked at {data.checkedAt ? new Date(data.checkedAt).toLocaleTimeString() : "—"}</p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No diagnostics available</p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function TrafficSourcesCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-traffic"],
    queryFn: () => apiFetch("/api/dashboard/traffic-sources"),
    staleTime: 5 * 60_000,
  });

  const SOURCE_LABELS: Record<string, string> = {
    YT_SEARCH: "YouTube Search",
    SUBSCRIBER: "Subscribers",
    EXT_URL: "External",
    PLAYLIST: "Playlists",
    BROWSE: "Browse",
    SUGGESTED: "Suggested Videos",
    NOTIFICATION: "Notifications",
    CHANNEL: "Channel Pages",
    SHORTS: "YouTube Shorts",
    ADVERTISING: "Advertising",
    DIRECT_OR_UNKNOWN: "Direct / Unknown",
    NO_LINK_EMBEDDED: "Embedded Player",
    NO_LINK_OTHER: "Other",
  };

  const sources: any[] = data?.sources ?? [];
  const total = sources.reduce((s: number, r: any) => s + r.views, 0);

  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Globe className="w-3.5 h-3.5 text-muted-foreground" />
          Traffic Sources
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-40 w-full" /> : sources.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">{data?.message || "No traffic data available"}</p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={sources.slice(0, 8)} cx="50%" cy="50%" innerRadius={45} outerRadius={70}
                  dataKey="views" paddingAngle={2}>
                  {sources.slice(0, 8).map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }}
                  formatter={(value: any, name: any, props: any) => [fmt(value) + " views", SOURCE_LABELS[props?.payload?.source] || props?.payload?.source]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 mt-1">
              {sources.slice(0, 6).map((s: any, i: number) => (
                <div key={s.source} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="text-muted-foreground truncate">{SOURCE_LABELS[s.source] || s.source}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="font-medium text-white">{s.percentage}%</span>
                    <span className="text-muted-foreground">{fmt(s.views)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function AudienceCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-audience"],
    queryFn: () => apiFetch("/api/dashboard/audience"),
    staleTime: 5 * 60_000,
  });

  const countries: any[] = data?.topCountries ?? [];
  const devices: any[] = data?.deviceTypes ?? [];

  const COUNTRY_NAMES: Record<string, string> = {
    US: "United States", IN: "India", GB: "United Kingdom", PK: "Pakistan",
    BD: "Bangladesh", NP: "Nepal", CA: "Canada", AU: "Australia", DE: "Germany", FR: "France",
  };

  const totalCountryViews = countries.reduce((s: number, c: any) => s + c.views, 0);
  const totalDeviceViews = devices.reduce((s: number, d: any) => s + d.views, 0);

  const DEVICE_ICONS: Record<string, any> = {
    MOBILE: Smartphone, DESKTOP: Monitor, TABLET: Monitor, GAME_CONSOLE: Monitor, TV: Monitor,
  };

  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-muted-foreground" />
          Audience
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? <Skeleton className="h-40 w-full" /> : (
          <>
            {countries.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-2">Top Countries</p>
                <div className="space-y-2">
                  {countries.slice(0, 5).map((c: any, i: number) => (
                    <div key={c.country} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-white">{COUNTRY_NAMES[c.country] || c.country}</span>
                        <span className="text-muted-foreground">{totalCountryViews > 0 ? ((c.views / totalCountryViews) * 100).toFixed(1) : 0}%</span>
                      </div>
                      <div className="h-1.5 bg-[#2a2a2a] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${totalCountryViews > 0 ? (c.views / totalCountryViews) * 100 : 0}%`,
                            backgroundColor: CHART_COLORS[i % CHART_COLORS.length]
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {devices.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-2">Device Types</p>
                <div className="grid grid-cols-2 gap-2">
                  {devices.slice(0, 4).map((d: any) => {
                    const DevIcon = DEVICE_ICONS[d.device] || Monitor;
                    const pct = totalDeviceViews > 0 ? ((d.views / totalDeviceViews) * 100).toFixed(0) : 0;
                    return (
                      <div key={d.device} className="flex items-center gap-2 p-2 bg-[#0d0d0d] rounded-lg">
                        <DevIcon className="w-3 h-3 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs text-white font-medium">{pct}%</p>
                          <p className="text-[10px] text-muted-foreground capitalize">{d.device.toLowerCase()}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {countries.length === 0 && devices.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">{data?.message || "No audience data available"}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function PerformanceChart({ stats }: { stats: any }) {
  const [metric, setMetric] = useState<"views" | "watchTime" | "subscribers" | "impressions" | "ctr">("views");
  const [period, setPeriod] = useState<"7d" | "28d" | "90d">("28d");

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
    views: { label: "Views", color: "#ef4444", format: (v: number) => fmt(v) },
    watchTime: { label: "Watch Time (min)", color: "#3b82f6", format: (v: number) => fmt(v) },
    subscribers: { label: "Subscribers", color: "#22c55e", format: (v: number) => fmt(v) },
    impressions: { label: "Impressions", color: "#f59e0b", format: (v: number) => fmt(v) },
    ctr: { label: "CTR (%)", color: "#a855f7", format: (v: number) => `${(v * 100).toFixed(1)}%` },
  };

  const cfg = METRIC_CONFIG[metric];

  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold text-white">Channel Performance</CardTitle>
          <div className="flex items-center gap-2">
            <div className="flex bg-[#0d0d0d] rounded-md p-0.5">
              {(["7d", "28d", "90d"] as const).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={cn(
                    "px-2.5 py-1 text-xs rounded transition-colors",
                    period === p ? "bg-primary text-white" : "text-muted-foreground hover:text-white"
                  )}
                >{p}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-1 flex-wrap mt-1">
          {(Object.keys(METRIC_CONFIG) as Array<keyof typeof METRIC_CONFIG>).map(m => (
            <button
              key={m}
              onClick={() => setMetric(m)}
              className={cn(
                "px-2.5 py-0.5 text-xs rounded-full border transition-colors",
                metric === m
                  ? "border-transparent text-white"
                  : "border-[#2a2a2a] text-muted-foreground hover:text-white hover:border-[#3a3a3a]"
              )}
              style={metric === m ? { backgroundColor: METRIC_CONFIG[m].color + "33", borderColor: METRIC_CONFIG[m].color } : {}}
            >
              {METRIC_CONFIG[m].label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <Skeleton className="h-52 w-full" />
        ) : chartData.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">
            No data available. Connect your YouTube channel first.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={cfg.color} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={cfg.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
              <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                tickFormatter={v => metric === "ctr" ? `${(v * 100).toFixed(0)}%` : fmt(v)} />
              <Tooltip
                contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                labelStyle={{ color: "#fff", fontSize: 11 }}
                itemStyle={{ color: cfg.color, fontSize: 11 }}
                formatter={(v: any) => [metric === "ctr" ? `${(v * 100).toFixed(2)}%` : fmt(v), cfg.label]}
              />
              <Area type="monotone" dataKey="value" stroke={cfg.color} strokeWidth={2} fill="url(#perfGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

function RealtimeCard() {
  const { data } = useGetDashboardRealtime();
  const topVideos = (data as any)?.topRealtimeVideos ?? [];

  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Realtime Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[#0d0d0d] rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground mb-1">Today's Views</p>
            <h3 className="text-lg font-bold text-white">{fmt((data as any)?.viewsToday)}</h3>
          </div>
          <div className="bg-[#0d0d0d] rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground mb-1">Watch Time (min)</p>
            <h3 className="text-lg font-bold text-white">{fmt((data as any)?.watchMinutesToday)}</h3>
          </div>
        </div>
        {topVideos.length > 0 && (
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">Latest Videos</p>
            <div className="space-y-2">
              {topVideos.slice(0, 4).map((v: any, i: number) => (
                <div key={v.id} className="flex items-center gap-2 text-xs">
                  {v.thumbnail ? (
                    <img src={v.thumbnail} alt="" className="w-10 h-7 rounded object-cover shrink-0 bg-[#2a2a2a]" />
                  ) : (
                    <div className="w-10 h-7 rounded bg-[#2a2a2a] shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white/90 truncate leading-tight">{v.title}</p>
                    <p className="text-muted-foreground">{fmt(v.views)} views</p>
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

function VideoTable() {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-videos"],
    queryFn: () => apiFetch("/api/dashboard/videos?maxResults=20"),
    staleTime: 5 * 60_000,
  });

  const videos: any[] = (data?.videos ?? []).filter((v: any) =>
    !search || v.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm font-semibold">Content Library</CardTitle>
          <input
            type="text"
            placeholder="Search videos..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-7 px-3 text-xs bg-[#0d0d0d] border border-[#2a2a2a] rounded-md text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : videos.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">
            {data?.dataSource === "none" ? "Connect YouTube to see your videos" : "No videos found"}
          </p>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left border-b border-[#2a2a2a]">
                  <th className="pb-2 pl-1 text-muted-foreground font-medium w-8">#</th>
                  <th className="pb-2 text-muted-foreground font-medium min-w-[180px]">Video</th>
                  <th className="pb-2 text-muted-foreground font-medium text-right">Views</th>
                  <th className="pb-2 text-muted-foreground font-medium text-right">Likes</th>
                  <th className="pb-2 text-muted-foreground font-medium text-right">Comments</th>
                  <th className="pb-2 text-muted-foreground font-medium text-right hidden sm:table-cell">Published</th>
                  <th className="pb-2 text-muted-foreground font-medium text-right hidden sm:table-cell">Duration</th>
                  <th className="pb-2 pr-1"></th>
                </tr>
              </thead>
              <tbody>
                {videos.map((v: any, i: number) => (
                  <tr key={v.id} className="border-b border-[#1a1a1a] hover:bg-[#1e1e1e] transition-colors">
                    <td className="py-2.5 pl-1 text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt="" className="w-16 h-9 rounded object-cover shrink-0 bg-[#2a2a2a]" />
                        ) : (
                          <div className="w-16 h-9 rounded bg-[#2a2a2a] shrink-0" />
                        )}
                        <span className="text-white line-clamp-2 leading-tight max-w-[200px]">{v.title}</span>
                      </div>
                    </td>
                    <td className="py-2.5 text-right text-white font-medium">{fmt(v.views)}</td>
                    <td className="py-2.5 text-right text-muted-foreground">{fmt(v.likes)}</td>
                    <td className="py-2.5 text-right text-muted-foreground">{fmt(v.comments)}</td>
                    <td className="py-2.5 text-right text-muted-foreground hidden sm:table-cell">
                      {v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-2.5 text-right text-muted-foreground hidden sm:table-cell">
                      {parseDuration(v.duration)}
                    </td>
                    <td className="py-2.5 pr-1">
                      <a href={v.url} target="_blank" rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors">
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

function AiInsightsCard() {
  const { data: insights } = useGetDashboardAiInsights();
  const list = Array.isArray(insights) ? insights : [];
  const TYPE_CONFIG: Record<string, { color: string; label: string }> = {
    tip: { color: "bg-blue-500", label: "TIP" },
    opportunity: { color: "bg-green-500", label: "OPPORTUNITY" },
    warning: { color: "bg-amber-500", label: "WARNING" },
    info: { color: "bg-muted-foreground", label: "INFO" },
  };
  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-primary" />
          AI Insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {list.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">Connect YouTube to unlock AI insights</p>
        ) : list.map((insight: any) => {
          const cfg = TYPE_CONFIG[insight.type] ?? TYPE_CONFIG.info;
          return (
            <div key={insight.id} className="flex gap-3 p-3 bg-[#0d0d0d] rounded-lg">
              <span className={cn("w-1 rounded-full shrink-0 self-stretch min-h-[16px]", cfg.color)} />
              <div>
                <p className="text-[9px] font-bold text-muted-foreground mb-0.5 uppercase tracking-widest">{cfg.label}</p>
                <p className="text-xs text-white/85 leading-relaxed">{insight.message}</p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });
  const { data: topVideos } = useGetDashboardTopVideos();

  const { data: channel, isLoading: channelLoading } = useQuery({
    queryKey: ["dashboard-channel"],
    queryFn: () => apiFetch("/api/dashboard/channel").then(d => d.channel),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const hasYouTube = !!(me as any)?.youtubeChannelId;
  const s = stats as any;

  return (
    <div className="space-y-5">
      <ConnectBanner channelId={(me as any)?.youtubeChannelId} />

      {/* Channel Header */}
      {hasYouTube && (
        <ChannelHeader channel={channel} me={me} />
      )}

      {/* Page Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            {(me as any)?.youtubeChannelName ? `${(me as any).youtubeChannelName} · ` : ""}
            Welcome back. Here's what's happening with your channel.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            Live
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard title="Views (28d)" value={s?.views} delta={s?.viewsDelta} icon={Eye} color="text-red-400" />
        <StatCard title="Watch Time (hrs)" value={s?.watchTimeHours} delta={s?.watchTimeDelta} icon={Clock} color="text-blue-400" />
        <StatCard title="Subscribers" value={s?.subscribers} delta={s?.subscribersDelta} icon={Users} color="text-green-400" />
        <StatCard title="Est. Revenue (28d)" value={s?.estimatedRevenue} delta={s?.revenueDelta} icon={DollarSign} prefix="$" color="text-amber-400" />
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard title="Impressions" value={s?.impressions} delta={null} icon={Target} color="text-purple-400" />
        <StatCard title="CTR" value={s?.ctr} delta={null} icon={MousePointerClick} suffix="%" color="text-cyan-400" />
        <StatCard title="Avg View Duration" value={s?.avgViewDuration} delta={null} icon={Activity} suffix=" min" color="text-orange-400" />
        <StatCard title="Net Subscribers (28d)" value={s?.netSubscribers} delta={null} icon={TrendingUp} color="text-emerald-400" />
      </div>

      {/* Engagement Row */}
      {(s?.likes !== null && s?.likes !== undefined) && (
        <div className="grid gap-3 grid-cols-3">
          <div className="flex items-center gap-3 p-3 bg-[#141414] border border-[#2a2a2a] rounded-lg">
            <ThumbsUp className="w-4 h-4 text-blue-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Likes (28d)</p>
              <p className="text-sm font-bold text-white">{fmt(s?.likes)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-[#141414] border border-[#2a2a2a] rounded-lg">
            <MessageSquare className="w-4 h-4 text-green-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Comments (28d)</p>
              <p className="text-sm font-bold text-white">{fmt(s?.comments)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-[#141414] border border-[#2a2a2a] rounded-lg">
            <Share2 className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Shares (28d)</p>
              <p className="text-sm font-bold text-white">{fmt(s?.shares)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Performance Chart + Realtime */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PerformanceChart stats={stats} />
        </div>
        <RealtimeCard />
      </div>

      {/* Traffic + Audience + AI */}
      <div className="grid gap-4 lg:grid-cols-3">
        <TrafficSourcesCard />
        <AudienceCard />
        <AiInsightsCard />
      </div>

      {/* Top Content Table */}
      {topVideos && Array.isArray(topVideos) && topVideos.length > 0 && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Top Content (Last 28 Days)</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1">
              {(topVideos as any[]).slice(0, 8).map((video: any, i: number) => (
                <div key={video.id} className="flex items-center gap-3 py-2.5 border-b border-[#1a1a1a] last:border-0 hover:bg-[#1e1e1e] rounded px-1 transition-colors">
                  <span className="text-xs text-muted-foreground w-5 shrink-0 text-center">{i + 1}</span>
                  {video.thumbnail ? (
                    <img src={video.thumbnail} alt="" className="w-14 h-8 rounded object-cover shrink-0 bg-[#2a2a2a]" />
                  ) : (
                    <div className="w-14 h-8 rounded bg-[#2a2a2a] shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white truncate">{video.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmt(video.views)} views · {fmt(video.likes)} likes
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-3">
                    {video.url && (
                      <a href={video.url} target="_blank" rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Videos Library Table */}
      <VideoTable />

      {/* Diagnostics Panel */}
      <DiagnosticsPanel />
    </div>
  );
}
