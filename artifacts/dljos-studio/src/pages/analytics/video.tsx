import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, BarChart, Bar, LabelList, ReferenceLine,
} from "recharts";
import {
  ArrowLeft, Eye, Clock, ThumbsUp, MessageSquare, Share2,
  UserPlus, MousePointerClick, Activity, BarChart3, Smartphone,
  Globe, Users, ExternalLink, TrendingUp, Play,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string) {
  const r = await fetch(`${BASE}/api${path}`, { credentials: "include" });
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }));
    throw new Error(err.error ?? r.statusText);
  }
  return r.json();
}

function fmtN(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

function fmtSecs(s: number | null | undefined): string {
  if (s === null || s === undefined) return "—";
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function parseDuration(iso?: string | null): string {
  if (!iso) return "";
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] || "0");
  const min = parseInt(m[2] || "0");
  const sec = parseInt(m[3] || "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

const TABS = ["Overview", "Reach", "Engagement", "Audience"] as const;
type Tab = typeof TABS[number];

const CHART_COLORS = ["#3b82f6", "#a855f7", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#f97316", "#64748b"];
const GENDER_COLORS = { male: "#3b82f6", female: "#ec4899", userSpecified: "#6b7280" };

function StatCard({
  label, value, icon: Icon, color = "text-white", note,
}: { label: string; value: string | number | null | undefined; icon: any; color?: string; note?: string }) {
  return (
    <Card className="bg-[#141414] border-[#2a2a2a]">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-1.5">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider leading-tight">{label}</p>
          <Icon className={cn("w-3.5 h-3.5 shrink-0 mt-0.5", color)} />
        </div>
        <p className={cn("text-xl font-bold", value === null || value === undefined || value === "—" ? "text-muted-foreground" : "text-white")}>
          {value === null || value === undefined ? "—" : String(value)}
        </p>
        {note && <p className="text-[10px] text-muted-foreground mt-0.5">{note}</p>}
      </CardContent>
    </Card>
  );
}

function ProgressBar({ label, percent, color = "#3b82f6", extra }: {
  label: string; percent: number; color?: string; extra?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-xs">
        <span className="text-white">{label}</span>
        <span className="text-muted-foreground">{extra ?? `${percent}%`}</span>
      </div>
      <div className="h-2 bg-[#1a1a1a] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${Math.min(100, percent)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export default function VideoAnalytics() {
  const params = useParams<{ videoId: string }>();
  const videoId = params.videoId;
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<Tab>("Overview");

  const { data, isLoading, error } = useQuery({
    queryKey: ["video-analytics", videoId],
    queryFn: () => apiFetch(`/analytics/video/${videoId}`),
    enabled: !!videoId,
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
        <BarChart3 className="w-10 h-10 text-muted-foreground opacity-40" />
        <div>
          <p className="text-white font-medium">Failed to load video analytics</p>
          <p className="text-muted-foreground text-sm mt-1">{(error as Error)?.message ?? "Unknown error"}</p>
        </div>
        <button
          onClick={() => setLocation("/analytics/performance")}
          className="flex items-center gap-2 text-sm text-primary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Performance
        </button>
      </div>
    );
  }

  const { metadata, overview, viewsSeries, trafficSources, deviceTypes, topCountries, demographics, retentionCurve, topDropPoints } = data;

  const chartData = (viewsSeries ?? []).map((d: any) => ({
    date: typeof d.date === "string" ? d.date.slice(5) : d.date,
    views: d.views ?? 0,
    watchMinutes: d.watchMinutes ?? 0,
  }));

  const retentionPct = overview?.avgViewPercentage ?? null;
  const avgViewSecs = overview?.avgViewDurationSecs ?? null;
  const hasRetentionCurve = Array.isArray(retentionCurve) && retentionCurve.length > 5;

  return (
    <div className="space-y-5 pb-10">
      {/* Back + Header */}
      <div>
        <button
          onClick={() => setLocation("/analytics/performance")}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-white text-sm transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Performance
        </button>

        {/* Video Hero */}
        <div className="flex gap-4 items-start bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
          {metadata?.thumbnail ? (
            <img
              src={metadata.thumbnail}
              alt={metadata.title}
              className="w-32 h-20 rounded-lg object-cover shrink-0 bg-[#2a2a2a]"
            />
          ) : (
            <div className="w-32 h-20 rounded-lg bg-[#2a2a2a] shrink-0 flex items-center justify-center">
              <Play className="w-6 h-6 text-muted-foreground" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-white font-bold text-base leading-snug line-clamp-2">{metadata?.title ?? videoId}</h1>
            <div className="flex items-center gap-3 mt-1.5 text-[11px] text-muted-foreground flex-wrap">
              {metadata?.publishedAt && (
                <span>Published {new Date(metadata.publishedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</span>
              )}
              {metadata?.duration && <span>· {parseDuration(metadata.duration)}</span>}
              {metadata?.views != null && <span>· {fmtN(metadata.views)} lifetime views</span>}
            </div>
          </div>
          {metadata?.url && (
            <a
              href={metadata.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-white transition-colors shrink-0"
              title="Open on YouTube"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-[#2a2a2a]">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px",
              activeTab === tab
                ? "text-white border-primary"
                : "text-muted-foreground border-transparent hover:text-white"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === "Overview" && (
        <div className="space-y-5">
          {/* Key metrics grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Views" value={fmtN(overview?.views)} icon={Eye} color="text-red-400" note="Lifetime total" />
            <StatCard label="Watch Time (hrs)" value={overview?.watchHours != null ? `${overview.watchHours}` : null} icon={Clock} color="text-blue-400" note="Lifetime total" />
            <StatCard label="Avg % Viewed" value={retentionPct != null ? `${retentionPct}%` : null} icon={Activity} color="text-orange-400" note="Audience retention" />
            <StatCard label="Avg View Duration" value={avgViewSecs != null ? fmtSecs(avgViewSecs) : null} icon={TrendingUp} color="text-purple-400" note={avgViewSecs != null ? `${overview.avgViewDuration} min` : undefined} />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Likes" value={fmtN(overview?.likes ?? metadata?.likes)} icon={ThumbsUp} color="text-green-400" />
            <StatCard label="Comments" value={fmtN(overview?.comments ?? metadata?.comments)} icon={MessageSquare} color="text-cyan-400" />
            <StatCard label="Shares" value={fmtN(overview?.shares)} icon={Share2} color="text-amber-400" />
            <StatCard label="Subscribers Gained" value={fmtN(overview?.subscribersGained)} icon={UserPlus} color="text-indigo-400" />
          </div>

          {/* Audience Retention */}
          {(hasRetentionCurve || retentionPct !== null) && (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-white font-semibold">Audience Retention</p>
                    <p className="text-muted-foreground text-xs mt-0.5">Watch curve · Since published</p>
                  </div>
                  <div className="text-right">
                    <span className="text-white font-bold text-xl">
                      {avgViewSecs != null ? fmtSecs(avgViewSecs) : "—"}
                    </span>
                    {retentionPct != null && (
                      <span className="text-muted-foreground text-sm ml-2">({retentionPct}%)</span>
                    )}
                  </div>
                </div>

                {hasRetentionCurve ? (
                  <>
                    <ResponsiveContainer width="100%" height={180}>
                      <AreaChart data={retentionCurve} margin={{ top: 5, right: 5, left: -24, bottom: 0 }}>
                        <defs>
                          <linearGradient id="retGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ec4899" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#ec4899" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                        <XAxis
                          dataKey="position"
                          tick={{ fill: "#6b7280", fontSize: 10 }}
                          tickLine={false} axisLine={false}
                          tickFormatter={(v: number) => `${v}%`}
                          interval="preserveStartEnd"
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: "#6b7280", fontSize: 10 }}
                          tickLine={false} axisLine={false}
                          tickFormatter={(v: number) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                          labelStyle={{ color: "#9ca3af", fontSize: 10 }}
                          labelFormatter={(v: any) => `Position: ${v}% into video`}
                          formatter={(v: any) => [`${v}%`, "Viewers still watching"]}
                        />
                        {(topDropPoints ?? []).map((dp: any) => (
                          <ReferenceLine
                            key={dp.position}
                            x={dp.position}
                            stroke="#ef4444"
                            strokeDasharray="3 3"
                            strokeWidth={1.5}
                            label={{ value: `−${dp.drop}%`, position: "top", fill: "#ef4444", fontSize: 9 }}
                          />
                        ))}
                        <Area
                          type="monotone"
                          dataKey="retentionPct"
                          stroke="#ec4899"
                          strokeWidth={2}
                          fill="url(#retGrad)"
                          dot={false}
                          name="viewers"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                    <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                      <span>Start</span>
                      {topDropPoints?.length > 0 && (
                        <span className="text-red-400">
                          {topDropPoints.length} major drop-off{topDropPoints.length > 1 ? "s" : ""} detected
                        </span>
                      )}
                      <span>End</span>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="h-3 bg-[#1a1a1a] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-500 to-pink-400 transition-all duration-1000"
                        style={{ width: `${retentionPct ?? 0}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>0:00</span>
                      <span>{retentionPct}% avg viewed</span>
                      <span>{metadata?.duration ? parseDuration(metadata.duration) : "end"}</span>
                    </div>
                  </div>
                )}

                {retentionPct != null && retentionPct >= 50 && (
                  <p className="text-xs text-green-400 mt-3 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Above average retention — YouTube boosts this video in recommendations
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Views over time */}
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Views Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                  No time-series data available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={192}>
                  <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="vGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                    <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                      tickFormatter={(v: number) => fmtN(v)} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                      labelStyle={{ color: "#fff", fontSize: 11 }}
                      formatter={(v: any, name: string) => [fmtN(v), name === "views" ? "Views" : "Watch min"]}
                    />
                    <Area type="monotone" dataKey="views" stroke="#3b82f6" strokeWidth={2} fill="url(#vGrad)" dot={false} name="views" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── REACH TAB ── */}
      {activeTab === "Reach" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Impressions" value={fmtN(overview?.impressions)} icon={BarChart3} color="text-blue-400" note="Lifetime" />
            <StatCard label="Click-Through Rate" value={overview?.ctr != null ? `${overview.ctr}%` : null} icon={MousePointerClick} color="text-purple-400" note="Impressions → clicks" />
          </div>

          {/* Traffic sources */}
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">How viewers find this video</CardTitle>
              <p className="text-muted-foreground text-xs">Views · Since published</p>
            </CardHeader>
            <CardContent>
              {trafficSources.length === 0 ? (
                <div className="h-32 flex items-center justify-center text-muted-foreground text-sm">
                  No traffic source data available
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Stacked bar */}
                  <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
                    {trafficSources.map((s: any, i: number) => (
                      <div
                        key={s.rawSource}
                        className="h-full transition-all"
                        style={{ width: `${s.percent}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                        title={`${s.source}: ${s.percent}%`}
                      />
                    ))}
                  </div>
                  {/* Legend list */}
                  <div className="space-y-2.5">
                    {trafficSources.map((s: any, i: number) => (
                      <div key={s.rawSource} className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="text-white text-xs flex-1">{s.source}</span>
                        <span className="text-muted-foreground text-xs w-12 text-right">{fmtN(s.views)}</span>
                        <span className="text-muted-foreground text-xs w-12 text-right">{s.percent}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top countries in reach */}
          {topCountries?.length > 0 && (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-muted-foreground" /> Top Geographies
                </CardTitle>
                <p className="text-muted-foreground text-xs">Views · Since published</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {topCountries.map((c: any, i: number) => (
                  <ProgressBar
                    key={c.country}
                    label={c.country}
                    percent={c.percent}
                    color={CHART_COLORS[i % CHART_COLORS.length]}
                    extra={`${c.percent}%`}
                  />
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── ENGAGEMENT TAB ── */}
      {activeTab === "Engagement" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Views" value={fmtN(overview?.views)} icon={Eye} color="text-red-400" note="Lifetime" />
            <StatCard label="Watch Time (hrs)" value={overview?.watchHours != null ? `${overview.watchHours}` : null} icon={Clock} color="text-blue-400" note="Lifetime" />
            <StatCard label="Likes" value={fmtN(overview?.likes ?? metadata?.likes)} icon={ThumbsUp} color="text-green-400" />
            <StatCard label="Comments" value={fmtN(overview?.comments ?? metadata?.comments)} icon={MessageSquare} color="text-cyan-400" />
          </div>

          {/* Audience retention card */}
          {(hasRetentionCurve || retentionPct !== null) && (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-5">
                <p className="text-white font-semibold mb-1">Audience Retention</p>
                <p className="text-muted-foreground text-xs mb-4">Watch curve · Lifetime</p>
                <div className="flex items-end gap-6 mb-4">
                  <div>
                    <p className="text-white text-3xl font-bold">
                      {avgViewSecs != null ? fmtSecs(avgViewSecs) : "—"}
                    </p>
                    <p className="text-muted-foreground text-xs mt-0.5">Avg view duration</p>
                  </div>
                  {retentionPct != null && (
                    <div>
                      <p className="text-pink-400 text-3xl font-bold">{retentionPct}%</p>
                      <p className="text-muted-foreground text-xs mt-0.5">Avg % viewed</p>
                    </div>
                  )}
                  {topDropPoints?.length > 0 && (
                    <div className="ml-auto text-right">
                      <p className="text-red-400 text-xl font-bold">{topDropPoints.length}</p>
                      <p className="text-muted-foreground text-xs mt-0.5">Drop-off points</p>
                    </div>
                  )}
                </div>

                {hasRetentionCurve ? (
                  <>
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={retentionCurve} margin={{ top: 10, right: 5, left: -24, bottom: 0 }}>
                        <defs>
                          <linearGradient id="retGrad2" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ec4899" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#ec4899" stopOpacity={0.03} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                        <XAxis
                          dataKey="position"
                          tick={{ fill: "#6b7280", fontSize: 10 }}
                          tickLine={false} axisLine={false}
                          tickFormatter={(v: number) => `${v}%`}
                          interval="preserveStartEnd"
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: "#6b7280", fontSize: 10 }}
                          tickLine={false} axisLine={false}
                          tickFormatter={(v: number) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                          labelStyle={{ color: "#9ca3af", fontSize: 10 }}
                          labelFormatter={(v: any) => `${v}% into video`}
                          formatter={(v: any, name: string) => [
                            `${v}%`,
                            name === "retentionPct" ? "Viewers still watching" : "vs. similar videos",
                          ]}
                        />
                        {(topDropPoints ?? []).map((dp: any) => (
                          <ReferenceLine
                            key={dp.position}
                            x={dp.position}
                            stroke="#ef4444"
                            strokeDasharray="4 3"
                            strokeWidth={1.5}
                            label={{ value: `−${dp.drop}%`, position: "insideTopRight", fill: "#ef4444", fontSize: 9 }}
                          />
                        ))}
                        <Area
                          type="monotone"
                          dataKey="retentionPct"
                          stroke="#ec4899"
                          strokeWidth={2.5}
                          fill="url(#retGrad2)"
                          dot={false}
                          name="retentionPct"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                      <div className="bg-[#1a1a1a] rounded-lg p-2.5">
                        <p className="text-white text-sm font-semibold">
                          {retentionCurve[0]?.retentionPct ?? "—"}%
                        </p>
                        <p className="text-muted-foreground text-[10px] mt-0.5">At start (0%)</p>
                      </div>
                      <div className="bg-[#1a1a1a] rounded-lg p-2.5">
                        <p className="text-pink-400 text-sm font-semibold">
                          {retentionCurve[Math.floor(retentionCurve.length / 2)]?.retentionPct ?? "—"}%
                        </p>
                        <p className="text-muted-foreground text-[10px] mt-0.5">At midpoint (50%)</p>
                      </div>
                      <div className="bg-[#1a1a1a] rounded-lg p-2.5">
                        <p className="text-white text-sm font-semibold">
                          {retentionCurve[retentionCurve.length - 1]?.retentionPct ?? "—"}%
                        </p>
                        <p className="text-muted-foreground text-[10px] mt-0.5">Watched to end</p>
                      </div>
                    </div>
                    {topDropPoints?.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <p className="text-[11px] text-muted-foreground font-medium">Biggest drop-off points</p>
                        {topDropPoints.map((dp: any) => (
                          <div key={dp.position} className="flex items-center justify-between text-xs bg-red-950/30 border border-red-900/30 rounded-lg px-3 py-2">
                            <span className="text-red-300">At {dp.position}% into video</span>
                            <span className="text-red-400 font-semibold">−{dp.drop}% viewers left</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="h-3 bg-[#1a1a1a] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-600 to-pink-400"
                        style={{ width: `${retentionPct ?? 0}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground mt-1.5">
                      <span>0:00</span>
                      <span>{metadata?.duration ? parseDuration(metadata.duration) : "end"}</span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Watch time series */}
          {chartData.length > 0 && (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Watch Time Over Time</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                    <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                      tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                      labelStyle={{ color: "#fff", fontSize: 11 }}
                      formatter={(v: any) => [`${fmtN(v)} min`, "Watch time"]}
                    />
                    <Area type="monotone" dataKey="watchMinutes" stroke="#a855f7" strokeWidth={2} fill="url(#wGrad)" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Shares and subs */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Shares" value={fmtN(overview?.shares)} icon={Share2} color="text-amber-400" />
            <StatCard label="Subscribers Gained" value={fmtN(overview?.subscribersGained)} icon={UserPlus} color="text-indigo-400" />
          </div>
        </div>
      )}

      {/* ── AUDIENCE TAB ── */}
      {activeTab === "Audience" && (
        <div className="space-y-5">
          {/* Device types */}
          {deviceTypes?.length > 0 ? (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-muted-foreground" /> Device Type
                </CardTitle>
                <p className="text-muted-foreground text-xs">Watch time (hours) · Since published</p>
              </CardHeader>
              <CardContent>
                <div className="flex gap-6">
                  {/* Pie */}
                  <div className="shrink-0">
                    <ResponsiveContainer width={110} height={110}>
                      <PieChart>
                        <Pie
                          data={deviceTypes.map((d: any, i: number) => ({
                            name: d.device, value: d.views,
                          }))}
                          cx={50} cy={50} innerRadius={28} outerRadius={50}
                          dataKey="value" strokeWidth={0}
                        >
                          {deviceTypes.map((_: any, i: number) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-2.5 pt-2">
                    {deviceTypes.map((d: any, i: number) => (
                      <div key={d.device} className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="text-white text-xs flex-1">{d.device}</span>
                        <span className="text-muted-foreground text-xs">{d.percent}%</span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Device bars */}
                <div className="mt-4 space-y-2.5">
                  {deviceTypes.map((d: any, i: number) => (
                    <ProgressBar
                      key={d.device}
                      label={d.device}
                      percent={d.percent}
                      color={CHART_COLORS[i % CHART_COLORS.length]}
                      extra={`${d.percent}%`}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-8 text-center text-muted-foreground text-sm">
                Device type data not available for this video
              </CardContent>
            </Card>
          )}

          {/* Age + Gender */}
          {demographics?.ageGroups?.length > 0 ? (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4 text-muted-foreground" /> Age & Gender
                </CardTitle>
                <p className="text-muted-foreground text-xs">Since published · Views</p>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Gender split */}
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Gender</p>
                  <div className="space-y-2">
                    <ProgressBar label="Male" percent={demographics.gender.male} color="#3b82f6" extra={`${demographics.gender.male}%`} />
                    <ProgressBar label="Female" percent={demographics.gender.female} color="#ec4899" extra={`${demographics.gender.female}%`} />
                    {demographics.gender.userSpecified > 0 && (
                      <ProgressBar label="User-specified" percent={demographics.gender.userSpecified} color="#6b7280" extra={`${demographics.gender.userSpecified}%`} />
                    )}
                  </div>
                </div>

                {/* Age bar chart */}
                <div>
                  <p className="text-xs text-muted-foreground mb-3">Age (% of viewers)</p>
                  <div className="space-y-2.5">
                    {demographics.ageGroups.map((ag: any) => (
                      <div key={ag.age}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-white">{ag.age} yrs</span>
                          <span className="text-muted-foreground">{ag.total}%</span>
                        </div>
                        {/* Stacked male/female/unspecified bar */}
                        <div className="h-2 bg-[#1a1a1a] rounded-full overflow-hidden flex">
                          <div className="h-full bg-blue-500" style={{ width: `${ag.male}%` }} />
                          <div className="h-full bg-pink-500" style={{ width: `${ag.female}%` }} />
                          <div className="h-full bg-gray-500" style={{ width: `${ag.userSpec ?? 0}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-4 mt-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />Male</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-pink-500 inline-block" />Female</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-500 inline-block" />Unspecified</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-8 text-center text-muted-foreground text-sm">
                Age & gender data not available — not enough data to show this report
              </CardContent>
            </Card>
          )}

          {/* Top Geographies */}
          {topCountries?.length > 0 && (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-muted-foreground" /> Top Geographies
                </CardTitle>
                <p className="text-muted-foreground text-xs">Views · Since published</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {topCountries.map((c: any, i: number) => (
                  <ProgressBar
                    key={c.country}
                    label={c.country}
                    percent={c.percent}
                    color={CHART_COLORS[i % CHART_COLORS.length]}
                    extra={`${c.percent}%`}
                  />
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
