import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsAudience } from "@workspace/api-client-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Globe, BarChart3 } from "lucide-react";

const GENDER_COLORS = { Male: "#3b82f6", Female: "#e53e3e", "User-specified": "#6b7280" };

export default function AnalyticsAudience() {
  const { data: audience, isLoading } = useGetAnalyticsAudience({});

  const male = audience?.genderSplit?.male ?? 0;
  const female = audience?.genderSplit?.female ?? 0;
  const unspecified = audience?.genderSplit?.other ?? 0;

  const genderBars = [
    { name: "Male", value: male, color: "#3b82f6" },
    { name: "Female", value: female, color: "#e53e3e" },
    { name: "User-specified", value: unspecified, color: "#6b7280" },
  ];

  const genderPieData = genderBars.filter(g => g.value > 0);

  // Age groups always show all 7 standard ranges (backend pre-populates zeros)
  const ageGroups: { range: string; percentage: number }[] = audience?.ageGroups ?? [];

  const topCountries: any[] = audience?.topCountries ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          Audience Demographics
        </h1>
        <p className="text-muted-foreground text-sm">Who watches your channel — last 365 days</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Age Distribution */}
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-muted-foreground" />
              Age Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-48 w-full" /> : ageGroups.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No age data available</div>
            ) : (
              <ResponsiveContainer width="100%" height={192}>
                <BarChart data={ageGroups} margin={{ left: -20, right: 5, top: 5, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                  <XAxis dataKey="range" tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }}
                    formatter={(v: any) => [`${v}%`, "Viewers"]}
                  />
                  <Bar dataKey="percentage" fill="#e53e3e" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Gender Split */}
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Gender Split</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-48 w-full" /> : (
              <div className="space-y-4">
                {/* Bar chart for all genders */}
                <div className="space-y-2.5">
                  {genderBars.map(g => (
                    <div key={g.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                          <span className="text-muted-foreground">{g.name}</span>
                        </div>
                        <span className="text-white font-semibold">{g.value.toFixed(1)}%</span>
                      </div>
                      <div className="h-2 bg-[#1a1a1a] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${g.value}%`, backgroundColor: g.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {unspecified > 70 && (
                  <p className="text-[10px] text-muted-foreground">
                    Most viewers haven't disclosed gender in their YouTube account settings.
                  </p>
                )}
                {/* Pie chart (only if non-trivial data) */}
                {genderPieData.length > 1 && male + female > 5 && (
                  <ResponsiveContainer width="100%" height={120}>
                    <PieChart>
                      <Pie data={genderPieData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value" paddingAngle={3}>
                        {genderPieData.map((g, i) => <Cell key={i} fill={g.color} />)}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: "6px", fontSize: 11 }} formatter={(v: any) => [`${(v as number).toFixed(1)}%`]} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Countries */}
      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-muted-foreground" />
            Top Countries
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}</div>
          ) : topCountries.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">No geography data available</p>
          ) : (
            <div className="space-y-2">
              {topCountries.slice(0, 20).map((c: any, i: number) => (
                <div key={c.countryCode} className="flex items-center gap-3 text-xs">
                  <span className="text-muted-foreground w-28 shrink-0 truncate">
                    {c.countryName ?? c.countryCode}
                  </span>
                  <div className="flex-1 bg-[#0a0a0a] rounded-full h-1.5">
                    <div
                      className="bg-primary h-1.5 rounded-full transition-all"
                      style={{ width: `${c.percentage ?? 0}%` }}
                    />
                  </div>
                  <span className="text-white font-medium w-10 text-right">{c.percentage ?? 0}%</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
