import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAdminStats } from "@workspace/api-client-react";
import { Users, CreditCard, Clock, DollarSign, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetAdminStats();

  const metrics = [
    { label: "Total Users", value: stats?.totalUsers, icon: Users },
    { label: "Active Subscriptions", value: stats?.activeSubscriptions, icon: CreditCard },
    { label: "Pending Requests", value: stats?.pendingRequests, icon: Clock, highlight: true },
    { label: "New Users Today", value: stats?.newUsersToday, icon: Users },
    { label: "AI Requests Today", value: stats?.aiRequestsToday, icon: Zap },
    { label: "Total Revenue", value: stats?.totalRevenue, icon: DollarSign, prefix: "$" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
        <p className="text-muted-foreground text-sm">Platform-wide metrics and health</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {metrics.map(m => (
          <Card key={m.label} className={`bg-[#141414] border-[#2a2a2a] ${m.highlight && (stats?.pendingRequests ?? 0) > 0 ? "border-amber-500/40" : ""}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{m.label}</p>
                <m.icon className={`w-3.5 h-3.5 ${m.highlight && (stats?.pendingRequests ?? 0) > 0 ? "text-amber-400" : "text-muted-foreground"}`} />
              </div>
              {isLoading ? <Skeleton className="h-7 w-16" /> : (
                <p className={`text-2xl font-bold ${m.highlight && (stats?.pendingRequests ?? 0) > 0 ? "text-amber-400" : "text-white"}`}>
                  {m.prefix}{m.value?.toLocaleString() ?? "—"}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        <Card className="bg-[#141414] border-[#2a2a2a] col-span-3">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Quick Actions</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Review Pending Requests", href: "/admin/subscription-requests", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
                { label: "Manage Users", href: "/admin/users", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
                { label: "System Health", href: "/admin/system-health", color: "bg-green-500/10 text-green-400 border-green-500/20" },
              ].map(action => (
                <a key={action.href} href={action.href}
                  className={`flex items-center justify-center p-4 rounded-lg border text-sm font-medium transition-opacity hover:opacity-80 ${action.color}`}>
                  {action.label}
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
