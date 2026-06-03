import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAnalyzeChannel } from "@workspace/api-client-react";
import { Wand2, TrendingUp, AlertTriangle, CheckCircle, Lightbulb, Target } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export default function AiAnalysis() {
  const analyze = useAnalyzeChannel();
  const [result, setResult] = useState<any>(null);

  const handleAnalyze = () => {
    analyze.mutate(undefined, {
      onSuccess: (data) => setResult(data),
    });
  };

  const scoreColor = (s: number) => s >= 80 ? "text-green-400" : s >= 60 ? "text-amber-400" : "text-red-400";
  const scoreBg = (s: number) => s >= 80 ? "bg-green-500/10 border-green-500/20" : s >= 60 ? "bg-amber-500/10 border-amber-500/20" : "bg-red-500/10 border-red-500/20";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">AI Channel Analysis</h1>
          <p className="text-muted-foreground text-sm">Deep analysis of your channel's strengths and opportunities</p>
        </div>
        <Button onClick={handleAnalyze} disabled={analyze.isPending} className="bg-primary hover:bg-primary/90" data-testid="button-analyze">
          <Wand2 className="w-4 h-4 mr-2" />
          {analyze.isPending ? "Analyzing..." : "Analyze Channel"}
        </Button>
      </div>

      {!result && !analyze.isPending && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-12 text-center">
            <Wand2 className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">Ready to analyze your channel</p>
            <p className="text-muted-foreground text-sm mb-4">Get AI-powered insights on hooks, retention, thumbnails, and growth opportunities.</p>
            <Button onClick={handleAnalyze} className="bg-primary hover:bg-primary/90">Run Analysis</Button>
          </CardContent>
        </Card>
      )}

      {analyze.isPending && (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full rounded-lg" />)}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {/* Score */}
          <Card className={`border ${scoreBg(result.overallScore)}`}>
            <CardContent className="p-5 flex items-center gap-5">
              <div className={`text-5xl font-bold ${scoreColor(result.overallScore)}`}>{result.overallScore}</div>
              <div>
                <p className="text-white font-semibold text-lg">Channel Health Score</p>
                <p className="text-muted-foreground text-sm">{result.summary}</p>
              </div>
            </CardContent>
          </Card>

          {/* Best/Worst */}
          <div className="grid lg:grid-cols-2 gap-3">
            <Card className="bg-[#141414] border-green-500/20">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4 text-green-400" />
                  <p className="text-xs font-semibold text-green-400 uppercase tracking-wider">Best Video</p>
                </div>
                <p className="text-white font-medium text-sm">{result.bestVideo?.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{result.bestVideo?.views?.toLocaleString()} views · {result.bestVideo?.ctr}% CTR · {result.bestVideo?.avgViewDuration} min AVD</p>
              </CardContent>
            </Card>
            <Card className="bg-[#141414] border-red-500/20">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  <p className="text-xs font-semibold text-red-400 uppercase tracking-wider">Needs Improvement</p>
                </div>
                <p className="text-white font-medium text-sm">{result.worstVideo?.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{result.worstVideo?.views?.toLocaleString()} views · {result.worstVideo?.ctr}% CTR</p>
              </CardContent>
            </Card>
          </div>

          {/* Detailed sections */}
          <div className="grid lg:grid-cols-2 gap-4">
            {[
              { title: "Hook Weaknesses", items: result.weakHooks, icon: AlertTriangle, color: "text-amber-400" },
              { title: "Retention Issues", items: result.retentionDrops, icon: Target, color: "text-red-400" },
              { title: "Thumbnail Issues", items: result.thumbnailWeaknesses, icon: AlertTriangle, color: "text-orange-400" },
              { title: "Growth Opportunities", items: result.opportunities, icon: Lightbulb, color: "text-green-400" },
            ].map(section => (
              <Card key={section.title} className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <section.icon className={`w-3.5 h-3.5 ${section.color}`} />
                    {section.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {section.items?.map((item: string, i: number) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${section.color.replace("text-", "bg-")}`} />
                      <p className="text-muted-foreground leading-relaxed">{item}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
