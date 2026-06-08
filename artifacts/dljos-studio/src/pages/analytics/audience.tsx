import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsAudience } from "@workspace/api-client-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyticsAudience() {
  const { data: audience, isLoading } = useGetAnalyticsAudience({});

  const genderData = audience ? [
    { name: "Male", value: audience.genderSplit?.male || 0 },
    { name: "Female", value: audience.genderSplit?.female || 0 },
    { name: "Unspecified", value: audience.genderSplit?.other || 0 },
  ].filter(g => g.value > 0) : [];
  const genderMostlyUnspecified = (audience?.genderSplit?.other ?? 0) > 70;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Audience Demographics</h1>
        <p className="text-muted-foreground text-sm">Who watches your channel</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Returning Viewers</p>
            {isLoading ? <Skeleton className="h-8 w-20" /> : <p className="text-2xl font-bold text-white">{audience?.returningViewersPct}%</p>}
          </CardContent>
        </Card>
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">New Viewers</p>
            {isLoading ? <Skeleton className="h-8 w-20" /> : <p className="text-2xl font-bold text-white">{audience?.newViewersPct}%</p>}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Age Distribution</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-48 w-full" /> : (
              <ResponsiveContainer width="100%" height={192}>
                <BarChart data={audience?.ageGroups || []} margin={{ left: -20, right: 5, top: 5, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                  <XAxis dataKey="range" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }} />
                  <Bar dataKey="percentage" fill="#e53e3e" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Gender Split</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-48 w-full" /> : genderMostlyUnspecified ? (
              <div className="py-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Unspecified</span>
                  <span className="text-white font-medium">{audience?.genderSplit?.other ?? 0}%</span>
                </div>
                <div className="h-2 bg-[#1a1a1a] rounded-full overflow-hidden">
                  <div className="h-full bg-[#6b7280] rounded-full" style={{ width: `${audience?.genderSplit?.other ?? 0}%` }} />
                </div>
                <p className="text-[10px] text-muted-foreground mt-2">
                  YouTube reports most viewers as unspecified — viewers who haven't set a gender in their account.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="60%" height={192}>
                  <PieChart>
                    <Pie data={genderData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                      {genderData.map((_, i) => (
                        <Cell key={i} fill={["#3b82f6", "#e53e3e", "#6b7280"][i]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-3 flex-1">
                  {genderData.map((g, i) => (
                    <div key={g.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ["#3b82f6", "#e53e3e", "#6b7280"][i] }} />
                        <span className="text-muted-foreground">{g.name}</span>
                      </div>
                      <span className="text-white font-medium">{g.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Top Countries</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {audience?.topCountries?.map((c) => (
              <div key={c.countryCode} className="flex items-center gap-3 text-xs">
                <span className="text-muted-foreground w-24 shrink-0">{c.country}</span>
                <div className="flex-1 bg-[#0a0a0a] rounded-full h-1.5">
                  <div className="bg-primary h-1.5 rounded-full" style={{ width: `${c.percentage}%` }} />
                </div>
                <span className="text-white font-medium w-10 text-right">{c.percentage}%</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
