import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAnalyticsMonetization } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, CheckCircle, XCircle, TrendingUp, Users, Clock, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

function fmt(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

function ProgressBar({ value, max, color = "bg-primary" }: { value: number; max: number; color?: string }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return (
    <div className="w-full h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
      <div
        className={cn("h-full rounded-full transition-all", color)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default function AnalyticsMonetization() {
  const { data: mon, isLoading } = useGetAnalyticsMonetization({});

  const connected = mon?.dataSource === "youtube";
  const isMonetized = mon?.isMonetized ?? false;
  const eligibilityMet = mon?.eligibilityMet ?? false;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-amber-400" />
          Monetization
        </h1>
        <p className="text-muted-foreground text-sm">
          {connected ? "Live data from YouTube Analytics API" : "Connect your YouTube channel to see monetization data"}
        </p>
      </div>

      {/* Monetization Status Banner */}
      {isLoading ? (
        <Skeleton className="h-12 w-full" />
      ) : connected ? (
        <div className={cn(
          "flex items-center gap-3 px-4 py-3 rounded-lg border",
          isMonetized
            ? "bg-green-500/10 border-green-500/30 text-green-400"
            : "bg-red-500/10 border-red-500/30 text-red-400"
        )}>
          {isMonetized
            ? <CheckCircle className="w-5 h-5 shrink-0" />
            : <XCircle className="w-5 h-5 shrink-0" />
          }
          <div>
            <p className="font-semibold text-sm">
              Monetized: {isMonetized ? "YES" : "NO"}
            </p>
            <p className="text-xs opacity-80">
              {isMonetized
                ? "Your channel is enrolled in the YouTube Partner Program"
                : eligibilityMet
                ? "You meet requirements — apply in YouTube Studio"
                : "You have not yet met YouTube monetization requirements"}
            </p>
          </div>
        </div>
      ) : null}

      {/* Revenue Cards — only if monetized */}
      {connected && isMonetized && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Est. Revenue", value: mon?.estimatedRevenue != null ? `$${mon.estimatedRevenue.toFixed(2)}` : "—", icon: DollarSign, color: "text-amber-400" },
            { label: "Est. Ad Revenue", value: mon?.estimatedAdRevenue != null ? `$${mon.estimatedAdRevenue.toFixed(2)}` : "—", icon: TrendingUp, color: "text-green-400" },
            { label: "CPM", value: mon?.cpm != null ? `$${mon.cpm.toFixed(2)}` : "—", icon: DollarSign, color: "text-blue-400" },
          ].map(m => (
            <Card key={m.label} className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</p>
                  <m.icon className={cn("w-3.5 h-3.5 shrink-0", m.color)} />
                </div>
                {isLoading ? <Skeleton className="h-7 w-20" /> : (
                  <p className="text-xl font-bold text-white">{m.value}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* YPP Requirements Section */}
      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            YouTube Partner Program Requirements
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-xs text-muted-foreground">
            To join the YouTube Partner Program (YPP), your channel must meet one of these paths:
          </p>

          {/* Path 1: Standard YPP */}
          <div className="p-4 rounded-lg bg-[#0d0d0d] border border-[#2a2a2a] space-y-4">
            <p className="text-xs font-semibold text-white uppercase tracking-wider">Standard YPP Path</p>

            {/* Subscribers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-white font-medium">Subscribers</span>
                </div>
                <div className="flex items-center gap-2">
                  {isLoading ? <Skeleton className="h-4 w-20" /> : (
                    <span className={cn(
                      "font-bold",
                      connected && (mon?.subscribers ?? 0) >= 1000 ? "text-green-400" : "text-white"
                    )}>
                      {connected ? fmt(mon?.subscribers) : "—"} / 1,000
                    </span>
                  )}
                  {connected && !isLoading && (mon?.subscribers ?? 0) >= 1000 && (
                    <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                  )}
                </div>
              </div>
              {connected && !isLoading && (
                <>
                  <ProgressBar
                    value={mon?.subscribers ?? 0}
                    max={1000}
                    color={(mon?.subscribers ?? 0) >= 1000 ? "bg-green-500" : "bg-blue-500"}
                  />
                  {(mon?.subscribersNeeded ?? 0) > 0 && (
                    <p className="text-[10px] text-muted-foreground">
                      {fmt(mon?.subscribersNeeded)} more subscribers needed
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Watch Hours */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-purple-400" />
                  <span className="text-white font-medium">Watch Hours (last 12 months)</span>
                </div>
                <div className="flex items-center gap-2">
                  {isLoading ? <Skeleton className="h-4 w-24" /> : (
                    <span className={cn(
                      "font-bold",
                      connected && (mon?.watchHours365 ?? 0) >= 4000 ? "text-green-400" : "text-white"
                    )}>
                      {connected ? fmt(mon?.watchHours365) : "—"} / 4,000
                    </span>
                  )}
                  {connected && !isLoading && (mon?.watchHours365 ?? 0) >= 4000 && (
                    <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                  )}
                </div>
              </div>
              {connected && !isLoading && (
                <>
                  <ProgressBar
                    value={mon?.watchHours365 ?? 0}
                    max={4000}
                    color={(mon?.watchHours365 ?? 0) >= 4000 ? "bg-green-500" : "bg-purple-500"}
                  />
                  {(mon?.watchHoursNeeded ?? 0) > 0 && (
                    <p className="text-[10px] text-muted-foreground">
                      {fmt(mon?.watchHoursNeeded)} more watch hours needed
                    </p>
                  )}
                  {mon?.watchHoursNote && (
                    <p className="text-[10px] text-purple-400/70">{mon.watchHoursNote}</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Path 2: Shorts */}
          <div className="p-4 rounded-lg bg-[#0d0d0d] border border-[#2a2a2a]">
            <p className="text-xs font-semibold text-white uppercase tracking-wider mb-2">Alternative: Shorts Path</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>1,000 subscribers</span>
              <span className="text-[#3a3a3a]">+</span>
              <span>10,000,000 Shorts views (last 90 days)</span>
            </div>
          </div>

          {/* Loading state */}
          {!connected && !isLoading && (
            <p className="text-xs text-muted-foreground text-center py-2">
              Connect your YouTube channel to see your progress
            </p>
          )}
        </CardContent>
      </Card>

      {/* Summary quick stats */}
      {connected && !isLoading && (
        <div className="grid grid-cols-2 gap-3">
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Subscriber Progress</p>
              <p className="text-2xl font-bold text-white">{mon?.subscriberProgress ?? 0}%</p>
              <ProgressBar
                value={mon?.subscriberProgress ?? 0}
                max={100}
                color={(mon?.subscriberProgress ?? 0) >= 100 ? "bg-green-500" : "bg-blue-500"}
              />
            </CardContent>
          </Card>
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Watch Hours Progress</p>
              <p className="text-2xl font-bold text-white">{mon?.watchHoursProgress ?? 0}%</p>
              <ProgressBar
                value={mon?.watchHoursProgress ?? 0}
                max={100}
                color={(mon?.watchHoursProgress ?? 0) >= 100 ? "bg-green-500" : "bg-purple-500"}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
