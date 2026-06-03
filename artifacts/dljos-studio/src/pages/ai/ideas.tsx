import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGenerateIdeas, useGetSavedIdeas, getGetSavedIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Lightbulb, TrendingUp, Bookmark } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const diffColor: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400",
  medium: "bg-amber-500/20 text-amber-400",
  hard: "bg-red-500/20 text-red-400",
};

export default function AiIdeas() {
  const [topic, setTopic] = useState("");
  const [ideas, setIdeas] = useState<any[]>([]);
  const generateIdeas = useGenerateIdeas();
  const { data: savedIdeas } = useGetSavedIdeas();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleGenerate = () => {
    if (!topic.trim()) { toast({ title: "Enter a topic first", variant: "destructive" }); return; }
    generateIdeas.mutate(
      { data: { topic, count: 10 } },
      {
        onSuccess: (data) => {
          setIdeas(data);
          queryClient.invalidateQueries({ queryKey: getGetSavedIdeasQueryKey() });
        },
        onError: () => toast({ title: "Generation failed", variant: "destructive" }),
      }
    );
  };

  const displayedIdeas = ideas.length ? ideas : (savedIdeas || []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Ideas Generator</h1>
        <p className="text-muted-foreground text-sm">AI-powered video ideas tailored to your niche</p>
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Input
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="Enter your niche or topic (e.g. YouTube growth, AI tools, cooking)"
              className="bg-[#0a0a0a] border-[#2a2a2a] text-white flex-1"
              onKeyDown={e => e.key === "Enter" && handleGenerate()}
              data-testid="input-topic"
            />
            <Button onClick={handleGenerate} disabled={generateIdeas.isPending} className="bg-primary hover:bg-primary/90 shrink-0" data-testid="button-generate-ideas">
              <Lightbulb className="w-4 h-4 mr-2" />
              {generateIdeas.isPending ? "Generating..." : "Generate Ideas"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {generateIdeas.isPending && (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}
        </div>
      )}

      {displayedIdeas.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {ideas.length ? `${ideas.length} Generated Ideas` : "Saved Ideas"}
          </h2>
          {displayedIdeas.map((idea, i) => (
            <Card key={idea.id || i} className="bg-[#141414] border-[#2a2a2a] hover:border-primary/30 transition-colors"
              data-testid={`card-idea-${i}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="text-xs text-muted-foreground w-5 shrink-0">#{i + 1}</span>
                      <h3 className="text-sm font-semibold text-white">{idea.title}</h3>
                    </div>
                    <p className="text-xs text-primary/90 italic mb-2 pl-7">Hook: "{idea.hook}"</p>
                    {idea.rationale && (
                      <p className="text-xs text-muted-foreground pl-7">{idea.rationale}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", diffColor[idea.difficulty] || diffColor.medium)}>
                      {idea.difficulty}
                    </span>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <TrendingUp className="w-3 h-3" />
                      ~{(idea.estimatedViews || 0).toLocaleString()} views
                    </div>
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
