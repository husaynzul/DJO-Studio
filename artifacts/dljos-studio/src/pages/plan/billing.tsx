import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetBillingHistory } from "@workspace/api-client-react";
import { Receipt } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Billing() {
  const { data: records, isLoading } = useGetBillingHistory();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Billing History</h1>
        <p className="text-muted-foreground text-sm">Your payment history and receipts</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : records?.length === 0 ? (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-10 text-center">
            <Receipt className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No billing history</p>
            <p className="text-muted-foreground text-sm">Payments will appear here after your first subscription.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-0">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-[#2a2a2a] bg-[#0a0a0a]">
                  <th className="text-left px-4 py-2.5 font-medium">Date</th>
                  <th className="text-left px-4 py-2.5 font-medium">Plan</th>
                  <th className="text-right px-4 py-2.5 font-medium">Amount</th>
                  <th className="text-center px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {records?.map(r => (
                  <tr key={r.id} className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a]">
                    <td className="px-4 py-3 text-muted-foreground">{r.date}</td>
                    <td className="px-4 py-3 text-white capitalize">{r.plan}</td>
                    <td className="px-4 py-3 text-right text-white font-medium">${r.amount}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.status === "paid" ? "bg-green-500/20 text-green-400" : "bg-amber-500/20 text-amber-400"}`}>
                        {r.status}
                      </span>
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
