import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGetTrendingTopics } from "@workspace/api-client-react";
import { TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function ResearchTrending() {
  const { data: topics, isLoading } = useGetTrendingTopics({});

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Trending Topics</h1>
        <p className="text-muted-foreground text-sm">Topics gaining momentum in your niche this week</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : (
        <div className="space-y-2">
          {topics?.map((topic, i) => (
            <Card key={topic.id} className="bg-[#141414] border-[#2a2a2a] hover:border-primary/30 transition-colors"
              data-testid={`card-topic-${topic.id}`}>
              <CardContent className="p-4 flex items-center gap-4">
                <span className="text-2xl font-bold text-muted-foreground/40 w-8 shrink-0">#{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-semibold text-white">{topic.topic}</h3>
                    <span className="text-xs bg-[#2a2a2a] text-muted-foreground px-2 py-0.5 rounded">{topic.category}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>{topic.views?.toLocaleString()} total views</span>
                    <span className="text-green-400 flex items-center gap-0.5">
                      <TrendingUp className="w-3 h-3" />+{topic.growth}% growth
                    </span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-lg font-bold text-primary">{topic.score}</div>
                  <div className="text-xs text-muted-foreground">score</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
