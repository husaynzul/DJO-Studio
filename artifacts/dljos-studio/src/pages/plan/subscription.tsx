import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetSubscriptionPlans, useGetCurrentSubscription, useSubmitSubscriptionRequest, getGetCurrentSubscriptionQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Star, Upload } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function Subscription() {
  const { data: plans, isLoading } = useGetSubscriptionPlans();
  const { data: current } = useGetCurrentSubscription();
  const submitRequest = useSubmitSubscriptionRequest();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [screenshotUrl, setScreenshotUrl] = useState("");

  const handleUpgrade = (planId: string) => {
    setSelectedPlan(planId);
  };

  const handleSubmitRequest = () => {
    if (!selectedPlan) return;
    submitRequest.mutate(
      { data: { planId: selectedPlan!, screenshotUrl } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCurrentSubscriptionQueryKey() });
          setSelectedPlan(null);
          setScreenshotUrl("");
          toast({ title: "Upgrade request submitted! An admin will review it shortly." });
        },
        onError: () => toast({ title: "Failed to submit request", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Subscription Plans</h1>
        <p className="text-muted-foreground text-sm">Choose the plan that matches your creator ambitions</p>
      </div>

      {current && (
        <div className={cn("flex items-center gap-2 text-xs rounded-lg px-3 py-2 border",
          current.status === "active" ? "text-green-400 bg-green-500/10 border-green-500/20" : "text-muted-foreground bg-[#1e1e1e] border-[#2a2a2a]"
        )}>
          <Check className="w-3.5 h-3.5" />
          Current plan: <span className="font-bold capitalize">{current.plan}</span>
          {current.pendingRequest && " — Upgrade request pending admin review"}
        </div>
      )}

      {isLoading ? (
        <div className="grid lg:grid-cols-4 gap-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-80 w-full" />)}</div>
      ) : (
        <div className="grid lg:grid-cols-4 gap-3">
          {plans?.map(plan => {
            const isCurrent = current?.plan === plan.id;
            const isSelected = selectedPlan === plan.id;
            return (
              <Card key={plan.id} className={cn("bg-[#141414] border-[#2a2a2a] relative transition-colors",
                plan.isPopular && "border-primary/50",
                isCurrent && "border-green-500/30",
                isSelected && "border-primary"
              )} data-testid={`card-plan-${plan.id}`}>
                {plan.isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-white text-xs font-bold px-3 py-0.5 rounded-full flex items-center gap-1">
                    <Star className="w-3 h-3" />Most Popular
                  </div>
                )}
                <CardHeader className="pb-2 pt-6">
                  <CardTitle className="text-sm font-bold text-white">{plan.name}</CardTitle>
                  <div className="mt-1">
                    <span className="text-3xl font-bold text-white">${plan.price}</span>
                    <span className="text-xs text-muted-foreground">/mo</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2">
                    {plan.features?.map((feature: string) => (
                      <li key={feature} className="flex items-start gap-2 text-xs">
                        <Check className="w-3.5 h-3.5 text-green-400 mt-0.5 shrink-0" />
                        <span className="text-muted-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {isCurrent ? (
                    <Button disabled className="w-full" variant="outline" size="sm">Current Plan</Button>
                  ) : (
                    <Button
                      className={cn("w-full", plan.isPopular ? "bg-primary hover:bg-primary/90" : "bg-[#2a2a2a] hover:bg-[#333]")}
                      size="sm"
                      onClick={() => handleUpgrade(plan.id)}
                      data-testid={`button-select-plan-${plan.id}`}
                    >
                      {isSelected ? "Selected" : "Select Plan"}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {selectedPlan && (
        <Card className="bg-[#141414] border-primary/30">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Request Upgrade to {plans?.find(p => p.id === selectedPlan)?.name}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">To upgrade, submit a payment screenshot for admin verification. Your account will be upgraded within 24 hours.</p>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Payment Screenshot URL (optional)</label>
              <Input value={screenshotUrl} onChange={e => setScreenshotUrl(e.target.value)}
                placeholder="https://..."
                className="bg-[#0a0a0a] border-[#2a2a2a] text-white"
                data-testid="input-screenshot-url"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSubmitRequest} disabled={submitRequest.isPending}
                className="bg-primary hover:bg-primary/90" data-testid="button-submit-upgrade">
                <Upload className="w-4 h-4 mr-2" />
                {submitRequest.isPending ? "Submitting..." : "Submit Upgrade Request"}
              </Button>
              <Button variant="outline" onClick={() => setSelectedPlan(null)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
