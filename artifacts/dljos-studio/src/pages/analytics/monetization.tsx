import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsMonetization } from "@workspace/api-client-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, TrendingUp, CheckCircle } from "lucide-react";

export default function AnalyticsMonetization() {
  const { data: mon, isLoading } = useGetAnalyticsMonetization({});

  const chartData = mon?.revenueSeries?.map((p: any) => ({ date: p.date.slice(5), revenue: p.value })) || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Monetization</h1>
        <p className="text-muted-foreground text-sm">Revenue and earnings data</p>
      </div>

      {mon?.isMonetized && (
        <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2">
          <CheckCircle className="w-3.5 h-3.5" />
          Channel is monetized
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Est. Revenue", value: `$${mon?.estimatedRevenue?.toFixed(2)}`, icon: DollarSign },
          { label: "RPM", value: `$${mon?.rpm}`, icon: TrendingUp },
          { label: "CPM", value: `$${mon?.cpm}`, icon: DollarSign },
        ].map(m => (
          <Card key={m.label} className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{m.label}</p>
              {isLoading ? <Skeleton className="h-7 w-20" /> : (
                <p className="text-xl font-bold text-white">{m.value}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Revenue Over Time</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <Skeleton className="h-48 w-full" /> : (
            <ResponsiveContainer width="100%" height={192}>
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `$${v}`} />
                <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }}
                  formatter={(v: any) => [`$${v}`, "Revenue"]} />
                <Area type="monotone" dataKey="revenue" stroke="#f59e0b" strokeWidth={2} fill="url(#revGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
