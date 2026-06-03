import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsPerformance, useGetAnalyticsVideos } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyticsPerformance() {
  const [period, setPeriod] = useState<"7d" | "28d" | "90d" | "365d">("28d");
  const { data: perf, isLoading } = useGetAnalyticsPerformance({ period });
  const { data: videos } = useGetAnalyticsVideos({ limit: 10, offset: 0 });

  const chartData = perf?.viewsSeries?.map((p: any) => ({
    date: p.date.slice(5),
    views: p.value,
  })) || [];

  const metrics = [
    { label: "Click-Through Rate", value: perf?.ctr, suffix: "%" },
    { label: "Avg View Duration", value: perf?.avgViewDuration, suffix: " min" },
    { label: "Total Views", value: perf?.views, large: true },
    { label: "Watch Time (hrs)", value: perf?.watchTimeHours, large: true },
    { label: "Impressions", value: perf?.impressions, large: true },
    { label: "RPM", value: perf?.rpm, prefix: "$" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Performance Analytics</h1>
          <p className="text-muted-foreground text-sm">Channel-level performance metrics</p>
        </div>
        <Select value={period} onValueChange={(v: any) => setPeriod(v)}>
          <SelectTrigger className="w-32 bg-[#1e1e1e] border-[#2a2a2a]" data-testid="select-period">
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

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {metrics.map(m => (
          <Card key={m.label} className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{m.label}</p>
              {isLoading ? <Skeleton className="h-7 w-24" /> : (
                <p className="text-xl font-bold text-white">
                  {m.prefix}{m.large && m.value && (m.value as number) > 999
                    ? (m.value as number) >= 1000000 ? `${((m.value as number) / 1000000).toFixed(2)}M` : `${((m.value as number) / 1000).toFixed(1)}K`
                    : m.value}
                  {m.suffix}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Views Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? <Skeleton className="h-56 w-full" /> : (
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
                <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false}
                  tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)} />
                <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px" }}
                  labelStyle={{ color: "#fff", fontSize: 11 }} itemStyle={{ color: "#3b82f6", fontSize: 11 }} />
                <Area type="monotone" dataKey="views" stroke="#3b82f6" strokeWidth={2} fill="url(#perfGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Top Performing Content</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-[#2a2a2a]">
                  <th className="text-left pb-2 font-medium">#</th>
                  <th className="text-left pb-2 font-medium">Title</th>
                  <th className="text-right pb-2 font-medium">Views</th>
                  <th className="text-right pb-2 font-medium">CTR</th>
                  <th className="text-right pb-2 font-medium">AVD</th>
                  <th className="text-right pb-2 font-medium">Likes</th>
                  <th className="text-right pb-2 font-medium">Comments</th>
                </tr>
              </thead>
              <tbody>
                {videos?.map((video, i) => (
                  <tr key={video.id} className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a] transition-colors">
                    <td className="py-2.5 text-muted-foreground">{i + 1}</td>
                    <td className="py-2.5 pr-4 text-white max-w-xs truncate">{video.title}</td>
                    <td className="text-right py-2.5 text-white">{(video.views || 0).toLocaleString()}</td>
                    <td className="text-right py-2.5 text-white">{video.ctr}%</td>
                    <td className="text-right py-2.5 text-white">{video.avgViewDuration} min</td>
                    <td className="text-right py-2.5 text-green-400">{(video.likes || 0).toLocaleString()}</td>
                    <td className="text-right py-2.5 text-muted-foreground">{(video.comments || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
