import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetDashboardStats, useGetDashboardRealtime, useGetDashboardTopVideos, useGetDashboardAiInsights } from "@workspace/api-client-react";
import { TrendingUp, Users, Clock, DollarSign, ArrowUpRight, ArrowDownRight, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Legend
} from "recharts";

function StatCard({
  title, value, delta, icon: Icon, prefix = "", suffix = ""
}: {
  title: string; value?: number | null; delta?: number | null; icon: any; prefix?: string; suffix?: string
}) {
  const isPositive = (delta || 0) >= 0;
  return (
    <Card className="bg-[#141414] border-[#2a2a2a] overflow-hidden">
      <CardContent className="p-5">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            <div className="flex items-baseline gap-1">
              {value === undefined ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <h3 className="text-2xl font-bold tracking-tight text-white">
                  {prefix}{typeof value === "number" && value > 999
                    ? value >= 1000000 ? `${(value / 1000000).toFixed(2)}M` : `${(value / 1000).toFixed(1)}K`
                    : value?.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  {suffix}
                </h3>
              )}
            </div>
          </div>
          <div className="p-2 bg-primary/10 rounded-lg">
            <Icon className="w-4 h-4 text-primary" />
          </div>
        </div>
        <div className="mt-3 flex items-center text-xs">
          {delta === undefined ? (
            <Skeleton className="h-4 w-20" />
          ) : (
            <span className={cn("flex items-center font-medium", isPositive ? "text-green-500" : "text-red-400")}>
              {isPositive ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
              {Math.abs(delta || 0)}%
              <span className="text-muted-foreground ml-1 font-normal">vs last 28d</span>
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

const TRAFFIC_COLORS = ["#e53e3e", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#6b7280"];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: realtime } = useGetDashboardRealtime();
  const { data: topVideos } = useGetDashboardTopVideos();
  const { data: insights } = useGetDashboardAiInsights();

  const trafficData = [
    { name: "Search", value: 38.2 },
    { name: "Browse", value: 22.4 },
    { name: "Suggested", value: 18.7 },
    { name: "External", value: 10.3 },
    { name: "Playlists", value: 6.8 },
    { name: "Other", value: 3.6 },
  ];

  const chartData = stats?.channelPerformanceSeries?.slice(-28).map((p: any) => ({
    date: p.date.slice(5),
    views: p.value,
  })) || [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Dashboard Overview</h1>
          <p className="text-muted-foreground text-sm">Welcome back. Here's how your channel is performing.</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          Live
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Views" value={stats?.views} delta={stats?.viewsDelta} icon={TrendingUp} />
        <StatCard title="Watch Time (hrs)" value={stats?.watchTimeHours} delta={stats?.watchTimeDelta} icon={Clock} />
        <StatCard title="Subscribers" value={stats?.subscribers} delta={stats?.subscribersDelta} icon={Users} prefix="+0 /" />
        <StatCard title="Est. Revenue" value={stats?.estimatedRevenue} delta={stats?.revenueDelta} icon={DollarSign} prefix="$" />
      </div>

      {/* Performance Chart + Realtime */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-white">Channel Performance</CardTitle>
              <div className="flex gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-primary inline-block" /> Views</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {statsLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={224}>
                <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e53e3e" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#e53e3e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                  <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} />
                  <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                    labelStyle={{ color: "#fff", fontSize: 11 }} itemStyle={{ color: "#e53e3e", fontSize: 11 }} />
                  <Area type="monotone" dataKey="views" stroke="#e53e3e" strokeWidth={2} fill="url(#viewsGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              Realtime Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#0a0a0a] rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Views Now</p>
                <h3 className="text-lg font-bold text-white">{realtime?.viewsNow?.toLocaleString() || "—"}</h3>
              </div>
              <div className="bg-[#0a0a0a] rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Last 60 min</p>
                <h3 className="text-lg font-bold text-white">{realtime?.viewsLast60min?.toLocaleString() || "—"}</h3>
              </div>
              <div className="bg-[#0a0a0a] rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Last 48h</p>
                <h3 className="text-lg font-bold text-white">{realtime?.viewsLast48h?.toLocaleString() || "—"}</h3>
              </div>
              <div className="bg-[#0a0a0a] rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Last 10 min</p>
                <h3 className="text-lg font-bold text-white">{realtime?.viewsLast10min?.toLocaleString() || "—"}</h3>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold mb-2 text-muted-foreground uppercase tracking-wider">Top Videos (48h)</h4>
              <div className="space-y-2">
                {realtime?.topRealtimeVideos?.slice(0, 3).map((video, i) => (
                  <div key={video.id} className="flex justify-between items-center text-xs py-1.5 border-b border-[#1e1e1e] last:border-0">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="text-muted-foreground shrink-0 w-4">{i + 1}</span>
                      <span className="truncate text-white/90">{video.title}</span>
                    </div>
                    <span className="font-medium text-primary shrink-0 ml-2">{video.views.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Traffic + Top Videos + AI Insights */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Traffic Sources</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={trafficData} cx="50%" cy="50%" innerRadius={50} outerRadius={75}
                  dataKey="value" paddingAngle={2}>
                  {trafficData.map((_, index) => (
                    <Cell key={index} fill={TRAFFIC_COLORS[index % TRAFFIC_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-1.5 mt-2">
              {trafficData.map((item, i) => (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: TRAFFIC_COLORS[i] }} />
                    <span className="text-muted-foreground">{item.name}</span>
                  </div>
                  <span className="font-medium text-white">{item.value}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Top Content</CardTitle>
          </CardHeader>
          <CardContent className="space-y-0">
            {topVideos?.slice(0, 5).map((video, i) => (
              <div key={video.id} className="flex items-center gap-3 py-2 border-b border-[#1e1e1e] last:border-0">
                <span className="text-xs text-muted-foreground w-4 shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white truncate">{video.title}</p>
                  <p className="text-xs text-muted-foreground">{video.views.toLocaleString()} views · {video.ctr}% CTR</p>
                </div>
                <span className={cn("text-xs font-medium shrink-0", (video.viewsDelta || 0) >= 0 ? "text-green-500" : "text-red-400")}>
                  {(video.viewsDelta || 0) >= 0 ? "+" : ""}{video.viewsDelta}%
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-primary" />
              AI Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {insights?.slice(0, 5).map((insight) => (
              <div key={insight.id} className="flex gap-2 text-xs">
                <span className={cn("w-1.5 h-1.5 rounded-full mt-1.5 shrink-0",
                  insight.type === "tip" ? "bg-blue-500" :
                  insight.type === "opportunity" ? "bg-green-500" :
                  insight.type === "warning" ? "bg-amber-500" : "bg-primary"
                )} />
                <p className="text-muted-foreground leading-relaxed">{insight.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
