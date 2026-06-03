import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useGetScripts, useCreateScript, getGetScriptsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, FileText, Clock, Cpu } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const statusColor: Record<string, string> = {
  draft: "bg-gray-500/20 text-gray-400",
  generating: "bg-amber-500/20 text-amber-400",
  complete: "bg-green-500/20 text-green-400",
  published: "bg-blue-500/20 text-blue-400",
};

export default function ScriptsList() {
  const { data: scripts, isLoading } = useGetScripts();
  const createScript = useCreateScript();
  const queryClient = useQueryClient();
  const [_, setLocation] = useLocation();
  const { toast } = useToast();

  const handleCreate = () => {
    createScript.mutate(
      { data: { title: "Untitled Script", aiModel: "auto" } },
      {
        onSuccess: (script) => {
          queryClient.invalidateQueries({ queryKey: getGetScriptsQueryKey() });
          setLocation(`/scripts/${script.id}`);
        },
        onError: () => toast({ title: "Failed to create script", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Scripts</h1>
          <p className="text-muted-foreground text-sm">Node-based script studio for every video</p>
        </div>
        <Button onClick={handleCreate} disabled={createScript.isPending} className="bg-primary hover:bg-primary/90" data-testid="button-create-script">
          <Plus className="w-4 h-4 mr-2" />
          New Script
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}
        </div>
      ) : scripts?.length === 0 ? (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-12 text-center">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No scripts yet</p>
            <p className="text-muted-foreground text-sm mb-4">Create your first script to get started with the node-based studio.</p>
            <Button onClick={handleCreate} className="bg-primary hover:bg-primary/90">
              <Plus className="w-4 h-4 mr-2" />Create Script
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {scripts?.map(script => (
            <Card key={script.id}
              className="bg-[#141414] border-[#2a2a2a] hover:border-primary/40 transition-colors cursor-pointer"
              onClick={() => setLocation(`/scripts/${script.id}`)}
              data-testid={`card-script-${script.id}`}
            >
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-2 bg-primary/10 rounded-lg shrink-0">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium text-white truncate">{script.title}</h3>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    {script.topic && <span>{script.topic}</span>}
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{script.wordCount} words</span>
                    <span className="flex items-center gap-1"><Cpu className="w-3 h-3" />{script.aiModel}</span>
                  </div>
                </div>
                <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium shrink-0", statusColor[script.status] || statusColor.draft)}>
                  {script.status}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
