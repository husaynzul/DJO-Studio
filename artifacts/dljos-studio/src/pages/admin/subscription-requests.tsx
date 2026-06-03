import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  useGetAdminSubscriptionRequests,
  useReviewSubscriptionRequest,
  getGetAdminSubscriptionRequestsQueryKey,
  GetAdminSubscriptionRequestsStatus,
  SubscriptionReviewInputStatus,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle, XCircle, Clock, CreditCard, ExternalLink } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const STATUS_FILTERS: Array<{ label: string; value: GetAdminSubscriptionRequestsStatus | "" }> = [
  { label: "All", value: "" },
  { label: "Pending", value: GetAdminSubscriptionRequestsStatus.pending },
  { label: "Approved", value: GetAdminSubscriptionRequestsStatus.approved },
  { label: "Rejected", value: GetAdminSubscriptionRequestsStatus.rejected },
  { label: "Held", value: GetAdminSubscriptionRequestsStatus.held },
];

const statusColor: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  approved: "bg-green-500/20 text-green-400",
  rejected: "bg-red-500/20 text-red-400",
  held: "bg-blue-500/20 text-blue-400",
};

export default function AdminSubscriptionRequests() {
  const [statusFilter, setStatusFilter] = useState<GetAdminSubscriptionRequestsStatus | "">("");
  const params = statusFilter ? { status: statusFilter } : {};
  const { data: requests, isLoading } = useGetAdminSubscriptionRequests(
    params,
    { query: { queryKey: getGetAdminSubscriptionRequestsQueryKey(params) } }
  );
  const reviewRequest = useReviewSubscriptionRequest();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  const handleReview = (id: number, status: SubscriptionReviewInputStatus) => {
    reviewRequest.mutate(
      { id, data: { status, reviewNote: reviewNotes[id] || undefined, expiryDays: status === SubscriptionReviewInputStatus.approved ? 30 : undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAdminSubscriptionRequestsQueryKey() });
          toast({ title: `Request ${status}` });
        },
        onError: () => toast({ title: "Action failed", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Subscription Requests</h1>
          <p className="text-muted-foreground text-sm">Review and approve creator upgrade requests</p>
        </div>
        <div className="flex gap-1.5">
          {STATUS_FILTERS.map(f => (
            <button key={f.label} onClick={() => setStatusFilter(f.value)}
              className={cn("text-xs px-3 py-1.5 rounded font-medium transition-colors",
                statusFilter === f.value ? "bg-primary text-white" : "bg-[#1e1e1e] text-muted-foreground hover:text-white"
              )}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-36 w-full" />)}</div>
      ) : requests?.length === 0 ? (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-10 text-center">
            <CreditCard className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No {statusFilter || ""} requests</p>
            <p className="text-muted-foreground text-sm">Subscription requests will appear here when creators submit upgrade requests.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests?.map(req => (
            <Card key={req.id} className="bg-[#141414] border-[#2a2a2a]" data-testid={`card-request-${req.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-white">{req.userName || req.userEmail}</span>
                      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize", statusColor[req.status] || "bg-[#2a2a2a] text-muted-foreground")}>
                        {req.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{req.userEmail}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>Plan: <span className="text-white font-medium capitalize">{req.planId}</span></span>
                      <span>Submitted: {new Date(req.createdAt).toLocaleDateString()}</span>
                    </div>
                    {req.notes && <p className="text-xs text-muted-foreground mt-1">Note: {req.notes}</p>}
                  </div>
                  {req.screenshotUrl && (
                    <a href={req.screenshotUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-primary hover:underline shrink-0">
                      <ExternalLink className="w-3 h-3" />View Screenshot
                    </a>
                  )}
                </div>

                {req.status === "pending" && (
                  <div className="space-y-2 border-t border-[#2a2a2a] pt-3">
                    <Textarea
                      value={reviewNotes[req.id] || ""}
                      onChange={e => setReviewNotes(prev => ({ ...prev, [req.id]: e.target.value }))}
                      placeholder="Review note (optional)..."
                      className="bg-[#0a0a0a] border-[#2a2a2a] text-white text-xs min-h-14 resize-none"
                      data-testid={`textarea-review-note-${req.id}`}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white"
                        disabled={reviewRequest.isPending}
                        onClick={() => handleReview(req.id, SubscriptionReviewInputStatus.approved)}
                        data-testid={`button-approve-${req.id}`}>
                        <CheckCircle className="w-3.5 h-3.5 mr-1.5" />Approve
                      </Button>
                      <Button size="sm" variant="outline" className="border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                        disabled={reviewRequest.isPending}
                        onClick={() => handleReview(req.id, SubscriptionReviewInputStatus.held)}
                        data-testid={`button-hold-${req.id}`}>
                        <Clock className="w-3.5 h-3.5 mr-1.5" />Hold
                      </Button>
                      <Button size="sm" variant="outline" className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                        disabled={reviewRequest.isPending}
                        onClick={() => handleReview(req.id, SubscriptionReviewInputStatus.rejected)}
                        data-testid={`button-reject-${req.id}`}>
                        <XCircle className="w-3.5 h-3.5 mr-1.5" />Reject
                      </Button>
                    </div>
                  </div>
                )}

                {req.reviewNote && req.status !== "pending" && (
                  <div className="mt-2 pt-2 border-t border-[#2a2a2a] text-xs text-muted-foreground">
                    Admin note: {req.reviewNote}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
