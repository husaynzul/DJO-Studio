import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsEngagement } from "@workspace/api-client-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { ThumbsUp, MessageCircle, Share2, Zap } from "lucide-react";

export default function AnalyticsEngagement() {
  const { data: eng, isLoading } = useGetAnalyticsEngagement({});

  const chartData = eng?.likesSeries?.map((p: any) => ({ date: p.date.slice(5), likes: p.value })) || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Engagement Analytics</h1>
        <p className="text-muted-foreground text-sm">How your audience interacts with your content</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Likes", value: eng?.likes, icon: ThumbsUp, color: "text-green-400" },
          { label: "Comments", value: eng?.comments, icon: MessageCircle, color: "text-blue-400" },
          { label: "Shares", value: eng?.shares, icon: Share2, color: "text-purple-400" },
          { label: "Engagement Rate", value: eng?.engagementRate, icon: Zap, color: "text-primary", suffix: "%" },
        ].map(m => (
          <Card key={m.label} className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</p>
                <m.icon className={`w-3.5 h-3.5 ${m.color}`} />
              </div>
              {isLoading ? <Skeleton className="h-7 w-20" /> : (
                <p className={`text-xl font-bold ${m.color}`}>
                  {m.value?.toLocaleString()}{m.suffix}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Likes Over Time</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <Skeleton className="h-48 w-full" /> : (
            <ResponsiveContainer width="100%" height={192}>
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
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
          )}
        </CardContent>
      </Card>

      {eng?.aiExplanation && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><Zap className="w-3.5 h-3.5 text-primary" />AI Analysis</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed">{eng.aiExplanation}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
