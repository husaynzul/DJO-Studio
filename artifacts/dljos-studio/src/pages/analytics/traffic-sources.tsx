import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsTrafficSources } from "@workspace/api-client-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

const COLORS = ["#e53e3e", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#6b7280"];

export default function AnalyticsTrafficSources() {
  const { data: traffic, isLoading } = useGetAnalyticsTrafficSources({});

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Traffic Sources</h1>
        <p className="text-muted-foreground text-sm">Where your viewers come from</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Source Breakdown</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-56 w-full" /> : (
              <ResponsiveContainer width="100%" height={224}>
                <PieChart>
                  <Pie data={traffic?.sources || []} cx="50%" cy="50%" innerRadius={65} outerRadius={95}
                    dataKey="percentage" nameKey="source" paddingAngle={2}>
                    {traffic?.sources?.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Source Details</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-[#2a2a2a]">
                  <th className="text-left pb-2 font-medium">Source</th>
                  <th className="text-right pb-2 font-medium">Views</th>
                  <th className="text-right pb-2 font-medium">Share</th>
                </tr>
              </thead>
              <tbody>
                {traffic?.sources?.map((s, i) => (
                  <tr key={s.source} className="border-b border-[#1a1a1a]">
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <span className="text-white">{s.source}</span>
                      </div>
                    </td>
                    <td className="text-right py-2.5 text-white">{(s.views || 0).toLocaleString()}</td>
                    <td className="text-right py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 bg-[#0a0a0a] rounded-full h-1">
                          <div className="h-1 rounded-full" style={{ width: `${s.percentage}%`, backgroundColor: COLORS[i % COLORS.length] }} />
                        </div>
                        <span className="text-white font-medium w-10 text-right">{s.percentage}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
