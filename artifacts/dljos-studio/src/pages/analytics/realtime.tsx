import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetDashboardRealtime } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyticsRealtime() {
  const { data: realtime, isLoading } = useGetDashboardRealtime();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Real-time Analytics</h1>
        <p className="text-muted-foreground text-sm">Live channel activity — refreshes every 60 seconds</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Views Right Now", value: realtime?.viewsNow },
          { label: "Last 10 Minutes", value: realtime?.viewsLast10min },
          { label: "Last 60 Minutes", value: realtime?.viewsLast60min },
          { label: "Last 48 Hours", value: realtime?.viewsLast48h },
        ].map(m => (
          <Card key={m.label} className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{m.label}</p>
              {isLoading ? <Skeleton className="h-8 w-20" /> : (
                <p className="text-2xl font-bold text-white">{m.value?.toLocaleString() ?? "—"}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Top Videos Right Now (48h)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-[#2a2a2a]">
                <th className="text-left pb-2 font-medium">#</th>
                <th className="text-left pb-2 font-medium">Title</th>
                <th className="text-right pb-2 font-medium">Views</th>
                <th className="text-right pb-2 font-medium">CTR</th>
                <th className="text-right pb-2 font-medium">AVD (min)</th>
                <th className="text-right pb-2 font-medium">Delta</th>
              </tr>
            </thead>
            <tbody>
              {realtime?.topRealtimeVideos?.map((v, i) => (
                <tr key={v.id} className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a]">
                  <td className="py-3 text-muted-foreground">{i + 1}</td>
                  <td className="py-3 pr-4 text-white max-w-xs">{v.title}</td>
                  <td className="text-right py-3 text-white">{v.views.toLocaleString()}</td>
                  <td className="text-right py-3 text-white">{v.ctr}%</td>
                  <td className="text-right py-3 text-white">{v.avgViewDuration}</td>
                  <td className="text-right py-3 text-green-400">+{v.viewsDelta}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
