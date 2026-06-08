import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsPerformance, useGetAnalyticsVideos } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useLocation } from "wouter";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, Cell
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  TrendingUp, Clock, Eye, MousePointerClick, Activity, DollarSign,
  ExternalLink, Info, BarChart3, ChevronRight
} from "lucide-react";

function fmt(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

function fmtVal(val: number | null | undefined, prefix = "", suffix = ""): string {
  if (val === null || val === undefined) return "—";
  return `${prefix}${val}${suffix}`;
}

function parseDuration(iso?: string | null): string {
  if (!iso) return "—";
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "—";
  const h = parseInt(m[1] || "0");
  const min = parseInt(m[2] || "0");
  const sec = parseInt(m[3] || "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

const COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#f97316", "#64748b"];

type SortKey = "views" | "ctr" | "avgViewDuration" | "likes" | "comments" | "impressions";

export default function AnalyticsPerformance() {
  const [, setLocation] = useLocation();
  const [period, setPeriod] = useState<"7d" | "28d" | "90d" | "365d">("28d");
  const [sortBy, setSortBy] = useState<SortKey>("views");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [search, setSearch] = useState("");

  const { data: perf, isLoading: perfLoading } = useGetAnalyticsPerformance({ period });
  const { data: rawVideos, isLoading: videosLoading } = useGetAnalyticsVideos({ limit: 25, offset: 0 });

  const chartData = (perf?.viewsSeries ?? []).map((p: any) => ({
    date: typeof p.date === "string" ? p.date.slice(5) : String(p.date ?? ""),
    views: p.value ?? 0,
  }));

  // Sort and filter videos
  const videos: any[] = [...(rawVideos ?? [])]
    .filter((v: any) => !search || v.title?.toLowerCase().includes(search.toLowerCase()))
    .sort((a: any, b: any) => {
      const av = a[sortBy] ?? -Infinity;
      const bv = b[sortBy] ?? -Infinity;
      return sortDir === "desc" ? bv - av : av - bv;
    });

  function handleSort(key: SortKey) {
    if (sortBy === key) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortBy(key); setSortDir("desc"); }
  }

  const SortTh = ({ label, k }: { label: string; k: SortKey }) => (
    <th
      className="text-right pb-2 font-medium cursor-pointer select-none hover:text-white transition-colors whitespace-nowrap"
      onClick={() => handleSort(k)}
    >
      {label}
      {sortBy === k && <span className="ml-1 text-primary">{sortDir === "desc" ? "↓" : "↑"}</span>}
    </th>
  );

  const connected = perf?.dataSource === "youtube";
  const statCards = [
    {
      label: "Click-Through Rate", icon: MousePointerClick,
      value: connected ? `${perf?.ctr ?? 0}%` : "—",
      note: "Impressions → Clicks", color: "text-purple-400",
    },
    {
      label: "Avg View Duration", icon: Activity,
      value: connected ? `${perf?.avgViewDuration ?? 0} min` : "—",
      note: "Per video view", color: "text-orange-400",
    },
    {
      label: "Total Views", icon: Eye,
      value: connected ? fmt(perf?.views ?? 0) : "—",
      note: `Last ${period}`, color: "text-red-400",
    },
    {
      label: "Watch Time", icon: Clock,
      value: connected ? `${fmt(perf?.watchTimeHours ?? 0)} hrs` : "—",
      note: `Last ${period}`, color: "text-blue-400",
    },
    {
      label: "Impressions", icon: BarChart3,
      value: connected ? fmt(perf?.impressions ?? 0) : "—",
      note: `Last ${period}`, color: "text-cyan-400",
    },
    {
      label: "RPM", icon: DollarSign,
      value: perf?.rpm != null ? `$${perf.rpm}` : "—",
      note: "Requires monetization", color: "text-amber-400",
    },
  ];

  // Bar chart data for top videos
  const topViewsData = (rawVideos ?? [])
    .slice(0, 10)
    .map((v: any) => ({ name: v.title?.slice(0, 20) + "…", views: v.views ?? 0 }));

  const hasAnalyticsData = (rawVideos ?? []).some((v: any) => v.ctr !== null || v.avgViewDuration !== null);
  const analyticsDataSource = perf?.dataSource;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Performance Analytics
          </h1>
          <p className="text-muted-foreground text-sm">
            {analyticsDataSource === "youtube" ? "Live data from YouTube Analytics API" : "Connect YouTube to see real data"}
          </p>
        </div>
        <Select value={period} onValueChange={(v: any) => setPeriod(v)}>
          <SelectTrigger className="w-36 bg-[#1e1e1e] border-[#2a2a2a]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e1e1e] border-[#2a2a2a]">
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="28d">Last 28 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="365d">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {statCards.map(card => (
          <Card key={card.label} className="bg-[#141414] border-[#2a2a2a] hover:border-[#3a3a3a] transition-colors">
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{card.label}</p>
                <card.icon className={cn("w-3.5 h-3.5 shrink-0", card.color)} />
              </div>
              {perfLoading ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                <p className={cn("text-xl font-bold", card.value === "—" ? "text-muted-foreground" : "text-white")}>
                  {card.value}
                </p>
              )}
              <p className="text-[10px] text-muted-foreground mt-1">{card.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Views Over Time Chart */}
      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Views Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          {perfLoading ? <Skeleton className="h-56 w-full" /> : chartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">
              {analyticsDataSource === "none"
                ? "Connect your YouTube channel to see performance data"
                : "No view data for this period"}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={224}>
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis
                  tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                  labelStyle={{ color: "#fff", fontSize: 11 }}
                  itemStyle={{ color: "#3b82f6", fontSize: 11 }}
                  formatter={(v: any) => [fmt(v), "Views"]}
                />
                <Area type="monotone" dataKey="views" stroke="#3b82f6" strokeWidth={2} fill="url(#perfGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Top Videos Bar Chart */}
      {topViewsData.length > 0 && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Top Videos by Views</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={topViewsData} layout="vertical" margin={{ left: 0, right: 20, top: 0, bottom: 0 }}>
                <XAxis type="number" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v: number) => fmt(v)} />
                <YAxis type="category" dataKey="name" tick={{ fill: "#9ca3af", fontSize: 10 }} width={120} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }}
                  formatter={(v: any) => [fmt(v), "Views"]}
                />
                <Bar dataKey="views" radius={[0, 4, 4, 0]}>
                  {topViewsData.map((_: any, i: number) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Per-Video Analytics Notice */}
      {!hasAnalyticsData && (rawVideos ?? []).length > 0 && (
        <div className="flex items-start gap-3 p-4 bg-amber-950/20 border border-amber-800/40 rounded-lg">
          <Info className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm text-amber-300 font-medium">CTR & AVD data requires re-authorization</p>
            <p className="text-xs text-amber-400/80 mt-1">
              Per-video CTR and Average View Duration need the <code className="bg-amber-900/40 px-1 rounded">yt-analytics.readonly</code> scope
              with the <code className="bg-amber-900/40 px-1 rounded">video</code> dimension. If you see "N/A" for CTR/AVD,
              please <a href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/auth/google`} className="underline text-amber-300 hover:text-white">reconnect your account</a> to grant updated permissions.
            </p>
          </div>
        </div>
      )}

      {/* Video Table */}
      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-sm font-semibold">
              Content Performance
              {videos.length > 0 && (
                <span className="ml-2 text-xs text-muted-foreground font-normal">
                  {videos.length} video{videos.length !== 1 ? "s" : ""}
                </span>
              )}
            </CardTitle>
            <input
              type="text"
              placeholder="Search videos..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-7 px-3 text-xs bg-[#0d0d0d] border border-[#2a2a2a] rounded-md text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary w-48"
            />
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {videosLoading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : videos.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <BarChart3 className="w-8 h-8 mx-auto mb-3 opacity-40" />
              <p className="text-sm">
                {search ? "No videos match your search" : "Connect your YouTube channel to see video performance"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground border-b border-[#2a2a2a]">
                    <th className="text-left pb-2 pl-1 font-medium w-6">#</th>
                    <th className="text-left pb-2 font-medium min-w-[200px]">Video</th>
                    <SortTh label="Views" k="views" />
                    <SortTh label="CTR" k="ctr" />
                    <SortTh label="AVD (min)" k="avgViewDuration" />
                    <SortTh label="Impressions" k="impressions" />
                    <SortTh label="Likes" k="likes" />
                    <SortTh label="Comments" k="comments" />
                    <th className="pb-2 w-6"></th>
                  </tr>
                </thead>
                <tbody>
                  {videos.map((video: any, i: number) => {
                    const ctr = video.ctr;
                    const avd = video.avgViewDuration;
                    const ctrColor =
                      ctr === null ? "text-muted-foreground" :
                      ctr >= 6 ? "text-green-400" :
                      ctr >= 3 ? "text-white" : "text-red-400";
                    const avdColor =
                      avd === null ? "text-muted-foreground" :
                      avd >= 5 ? "text-green-400" :
                      avd >= 2 ? "text-white" : "text-amber-400";

                    return (
                      <tr
                        key={video.id}
                        className="border-b border-[#1a1a1a] hover:bg-[#1e1e1e] transition-colors cursor-pointer group"
                        onClick={() => setLocation(`/analytics/video/${video.id}`)}
                      >
                        <td className="py-2.5 pl-1 text-muted-foreground">{i + 1}</td>
                        <td className="py-2.5 pr-4">
                          <div className="flex items-center gap-2.5">
                            {video.thumbnail ? (
                              <img
                                src={video.thumbnail}
                                alt=""
                                className="w-16 h-9 rounded object-cover shrink-0 bg-[#2a2a2a]"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-16 h-9 rounded bg-[#2a2a2a] shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-white line-clamp-2 leading-tight max-w-[220px] group-hover:text-primary transition-colors">{video.title}</p>
                              {video.publishedAt && (
                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                  {new Date(video.publishedAt).toLocaleDateString()}
                                  {video.duration && ` · ${parseDuration(video.duration)}`}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="text-right py-2.5 text-white font-medium">{fmt(video.views)}</td>
                        <td className={cn("text-right py-2.5 font-medium", ctrColor)}>
                          {ctr !== null && ctr !== undefined ? `${ctr}%` : "—"}
                        </td>
                        <td className={cn("text-right py-2.5 font-medium", avdColor)}>
                          {avd !== null && avd !== undefined ? `${avd}` : "—"}
                        </td>
                        <td className="text-right py-2.5 text-muted-foreground">{fmt(video.impressions)}</td>
                        <td className="text-right py-2.5 text-green-400 font-medium">{fmt(video.likes)}</td>
                        <td className="text-right py-2.5 text-muted-foreground">{fmt(video.comments)}</td>
                        <td className="py-2.5 pr-1">
                          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CTR Legend */}
      {videos.length > 0 && (
        <div className="flex items-center gap-6 text-[10px] text-muted-foreground px-1">
          <span className="font-semibold uppercase tracking-wider">CTR Guide:</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />{"< 3% — Below average"}</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-white inline-block" />3–6% — Average</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />{"> 6% — Excellent"}</span>
        </div>
      )}
    </div>
  );
}
