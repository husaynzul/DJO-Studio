import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetCompetitors, useAddCompetitor, getGetCompetitorsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Users, Plus } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function ResearchCompetitors() {
  const { data: competitors, isLoading } = useGetCompetitors();
  const addCompetitor = useAddCompetitor();
  const queryClient = useQueryClient();
  const [channelId, setChannelId] = useState("");
  const { toast } = useToast();

  const handleAdd = () => {
    if (!channelId.trim()) { toast({ title: "Enter a channel ID or URL", variant: "destructive" }); return; }
    addCompetitor.mutate(
      { data: { channelId: channelId.trim() } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetCompetitorsQueryKey() });
          setChannelId("");
          toast({ title: "Competitor added" });
        },
        onError: () => toast({ title: "Failed to add competitor", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Competitor Analysis</h1>
        <p className="text-muted-foreground text-sm">Track competitor channels and upload patterns</p>
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Input
              value={channelId}
              onChange={e => setChannelId(e.target.value)}
              placeholder="YouTube channel ID or URL (e.g. @MrBeast)"
              className="bg-[#0a0a0a] border-[#2a2a2a] text-white flex-1"
              onKeyDown={e => e.key === "Enter" && handleAdd()}
              data-testid="input-competitor-channel"
            />
            <Button onClick={handleAdd} disabled={addCompetitor.isPending} className="bg-primary hover:bg-primary/90 shrink-0" data-testid="button-add-competitor">
              <Plus className="w-4 h-4 mr-2" />
              {addCompetitor.isPending ? "Adding..." : "Track Channel"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : competitors?.length === 0 ? (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-10 text-center">
            <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No competitors tracked yet</p>
            <p className="text-muted-foreground text-sm">Add YouTube channels to track their upload patterns and performance.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {competitors?.map(comp => (
            <Card key={comp.id} className="bg-[#141414] border-[#2a2a2a]" data-testid={`card-competitor-${comp.id}`}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                  {comp.channelThumbnail ? (
                    <img src={comp.channelThumbnail} className="w-10 h-10 rounded-full object-cover" alt={comp.channelName} />
                  ) : (
                    <span className="text-primary font-bold text-sm">{comp.channelName[0]}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-white">{comp.channelName}</h3>
                  <div className="flex gap-4 mt-0.5 text-xs text-muted-foreground">
                    <span>{comp.subscriberCount?.toLocaleString()} subs</span>
                    {comp.uploadFrequency && <span>{comp.uploadFrequency}</span>}
                    {comp.topTopic && <span>Top: {comp.topTopic}</span>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
