import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetAdminUsers } from "@workspace/api-client-react";
import { Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const planColor: Record<string, string> = {
  free: "bg-gray-500/20 text-gray-400",
  basic: "bg-blue-500/20 text-blue-400",
  silver: "bg-slate-500/20 text-slate-300",
  gold: "bg-amber-500/20 text-amber-400",
  premium: "bg-purple-500/20 text-purple-400",
};

export default function AdminUsers() {
  const { data: users, isLoading } = useGetAdminUsers({ limit: 100, offset: 0 });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Manage Users</h1>
        <p className="text-muted-foreground text-sm">All registered creators on the platform</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : users?.length === 0 ? (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-10 text-center">
            <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium">No users yet</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">{users?.length} Users</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-[#2a2a2a] bg-[#0a0a0a]">
                  <th className="text-left px-4 py-2.5 font-medium">User</th>
                  <th className="text-left px-4 py-2.5 font-medium">Email</th>
                  <th className="text-left px-4 py-2.5 font-medium">Channel</th>
                  <th className="text-center px-4 py-2.5 font-medium">Plan</th>
                  <th className="text-center px-4 py-2.5 font-medium">Role</th>
                  <th className="text-right px-4 py-2.5 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {users?.map(user => (
                  <tr key={user.id} className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a]" data-testid={`row-user-${user.id}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                          <span className="text-primary text-xs font-bold">{(user.name || user.email)[0].toUpperCase()}</span>
                        </div>
                        <span className="text-white">{user.name || "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                    <td className="px-4 py-3 text-muted-foreground">{user.youtubeChannelName || "—"}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn("px-2 py-0.5 rounded-full font-medium capitalize", planColor[user.subscriptionPlan] || planColor.free)}>
                        {user.subscriptionPlan}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn("px-2 py-0.5 rounded-full font-medium", user.role === "admin" ? "bg-red-500/20 text-red-400" : "bg-[#2a2a2a] text-muted-foreground")}>
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
