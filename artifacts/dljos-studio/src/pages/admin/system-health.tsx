import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetSystemHealth } from "@workspace/api-client-react";
import { CheckCircle, XCircle, AlertTriangle, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSystemHealthQueryKey } from "@workspace/api-client-react";

type ServiceStatus = "up" | "down" | "not_configured" | "degraded" | "healthy";

function StatusIndicator({ status }: { status: ServiceStatus }) {
  if (status === "up" || status === "healthy") return <CheckCircle className="w-4 h-4 text-green-400" />;
  if (status === "down" || status === "degraded") return <XCircle className="w-4 h-4 text-red-400" />;
  return <AlertTriangle className="w-4 h-4 text-amber-400" />;
}

function statusLabel(status: ServiceStatus) {
  if (status === "up" || status === "healthy") return { text: "Operational", color: "text-green-400" };
  if (status === "down" || status === "degraded") return { text: "Down", color: "text-red-400" };
  return { text: "Not Configured", color: "text-amber-400" };
}

export default function AdminSystemHealth() {
  const { data: health, isLoading } = useGetSystemHealth();
  const queryClient = useQueryClient();

  const services = health ? [
    { name: "PostgreSQL Database", status: health.database as ServiceStatus, description: "Primary data store" },
    { name: "YouTube API", status: health.youtubeApi as ServiceStatus, description: "Analytics and channel data" },
    { name: "OpenAI API", status: health.openaiApi as ServiceStatus, description: "AI script and idea generation" },
    { name: "Email Service", status: health.emailService as ServiceStatus, description: "Notification delivery" },
  ] : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">System Health</h1>
          <p className="text-muted-foreground text-sm">Platform service status and uptime</p>
        </div>
        <Button variant="outline" size="sm" className="border-[#2a2a2a]"
          onClick={() => queryClient.invalidateQueries({ queryKey: getGetSystemHealthQueryKey() })}>
          <RefreshCw className="w-3.5 h-3.5 mr-2" />Refresh
        </Button>
      </div>

      {health && (
        <div className={`flex items-center gap-2 text-xs rounded-lg px-3 py-2 border ${
          health.overall === "healthy" ? "text-green-400 bg-green-500/10 border-green-500/20" :
          "text-red-400 bg-red-500/10 border-red-500/20"
        }`}>
          <StatusIndicator status={health.overall as ServiceStatus} />
          Overall: {health.overall} — Server uptime {Math.floor((health.uptime || 0) / 60)} min
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-3">
          {services.map(service => {
            const label = statusLabel(service.status);
            return (
              <Card key={service.name} className="bg-[#141414] border-[#2a2a2a]" data-testid={`card-service-${service.name.toLowerCase().replace(/\s+/g, "-")}`}>
                <CardContent className="p-4 flex items-center gap-4">
                  <StatusIndicator status={service.status} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-white">{service.name}</p>
                    <p className="text-xs text-muted-foreground">{service.description}</p>
                  </div>
                  <span className={`text-xs font-medium ${label.color}`}>{label.text}</span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
