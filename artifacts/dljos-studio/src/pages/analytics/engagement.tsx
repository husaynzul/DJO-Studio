import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { ThumbsUp, MessageCircle, Share2, Zap, Eye, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string) {
  const r = await fetch(`${BASE}${path}`, { credentials: "include" });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}

function fmt(n?: number | null): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function AnalyticsEngagement() {
  const [period, setPeriod] = useState<"7d" | "28d" | "90d" | "365d">("28d");

  const { data: eng, isLoading } = useQuery({
    queryKey: ["analytics-engagement", period],
    queryFn: () => apiFetch(`/api/analytics/engagement?period=${period}`),
    staleTime: 5 * 60_000,
  });

  const connected = eng?.dataSource === "youtube";

  const metrics = [
    { label: "Views", value: eng?.views, icon: Eye, color: "text-red-400" },
    { label: "Likes", value: eng?.likes, icon: ThumbsUp, color: "text-green-400" },
    { label: "Comments", value: eng?.comments, icon: MessageCircle, color: "text-blue-400" },
    { label: "Shares", value: eng?.shares, icon: Share2, color: "text-purple-400" },
    { label: "Subs Gained", value: eng?.subsGained, icon: Zap, color: "text-primary" },
    { label: "Watch Hours", value: eng?.watchHours, icon: Clock, color: "text-orange-400", suffix: " hrs" },
  ];

  const engagementRate = eng?.engagementRate;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary" />
            Engagement Analytics
          </h1>
          <p className="text-muted-foreground text-sm">
            {connected ? "Live data from YouTube Analytics" : "Connect YouTube to see engagement data"}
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

      {/* Engagement Rate Banner */}
      {connected && engagementRate !== null && engagementRate !== undefined && (
        <div className="flex items-center gap-3 p-4 bg-[#141414] border border-[#2a2a2a] rounded-xl">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Engagement Rate</p>
            <p className="text-2xl font-bold text-white">{engagementRate}%</p>
          </div>
          <p className="text-xs text-muted-foreground ml-auto text-right">
            (Likes + Comments + Shares) ÷ Views
          </p>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {metrics.map(m => (
          <Card key={m.label} className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</p>
                <m.icon className={`w-3.5 h-3.5 ${m.color}`} />
              </div>
              {isLoading ? (
                <Skeleton className="h-7 w-20" />
              ) : (
                <p className={`text-xl font-bold ${connected && (m.value ?? 0) > 0 ? m.color : "text-muted-foreground"}`}>
                  {connected ? `${fmt(m.value)}${m.suffix ?? ""}` : "—"}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Likes over time — placeholder for when likesSeries is populated */}
      {connected && eng?.likesSeries?.length > 0 && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Likes Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={192}>
              <AreaChart data={eng.likesSeries.map((p: any) => ({ date: p.date?.slice(5), likes: p.value }))} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="likeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }} />
                <Area type="monotone" dataKey="likes" stroke="#22c55e" strokeWidth={2} fill="url(#likeGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* No data state */}
      {!isLoading && !connected && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="py-12 text-center">
            <Zap className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p className="text-sm text-muted-foreground">{eng?.message ?? "Connect your YouTube channel to see engagement data"}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
