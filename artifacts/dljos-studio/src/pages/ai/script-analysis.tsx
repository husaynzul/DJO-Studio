import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAnalyzeScript } from "@workspace/api-client-react";
import { CheckSquare, ArrowUpRight, Zap } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

function ScoreBar({ label, score }: { label: string; score: number }) {
  const color = score >= 80 ? "bg-green-500" : score >= 60 ? "bg-amber-500" : "bg-red-500";
  const textColor = score >= 80 ? "text-green-400" : score >= 60 ? "text-amber-400" : "text-red-400";
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-bold ${textColor}`}>{score}/100</span>
      </div>
      <div className="h-1.5 bg-[#0a0a0a] rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

export default function AiScriptAnalysis() {
  const [content, setContent] = useState("");
  const [result, setResult] = useState<any>(null);
  const analyzeScript = useAnalyzeScript();
  const { toast } = useToast();

  const handleAnalyze = () => {
    if (!content.trim() || content.trim().split(/\s+/).length < 20) {
      toast({ title: "Paste at least 20 words of script content", variant: "destructive" });
      return;
    }
    analyzeScript.mutate(
      { data: { content } },
      {
        onSuccess: (data) => setResult(data),
        onError: () => toast({ title: "Analysis failed", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Script Analyzer</h1>
        <p className="text-muted-foreground text-sm">AI-powered hook, retention, and story flow analysis</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Paste Your Script</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder="Paste your video script here... (minimum 20 words)"
                className="bg-[#0a0a0a] border-[#2a2a2a] text-white min-h-64 text-sm resize-none"
                data-testid="textarea-script"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{content.trim().split(/\s+/).filter(Boolean).length} words</span>
                <Button onClick={handleAnalyze} disabled={analyzeScript.isPending} className="bg-primary hover:bg-primary/90" data-testid="button-analyze-script">
                  <CheckSquare className="w-4 h-4 mr-2" />
                  {analyzeScript.isPending ? "Analyzing..." : "Analyze Script"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3">
          {result ? (
            <>
              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Scores</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center py-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Overall Score</p>
                    <p className={cn("text-4xl font-bold",
                      result.overallScore >= 80 ? "text-green-400" : result.overallScore >= 60 ? "text-amber-400" : "text-red-400"
                    )}>{result.overallScore}</p>
                  </div>
                  <ScoreBar label="Hook Strength" score={result.hookScore} />
                  <ScoreBar label="Retention Potential" score={result.retentionScore} />
                  <ScoreBar label="Story Flow" score={result.storyFlowScore} />
                </CardContent>
              </Card>

              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold flex items-center gap-2"><Zap className="w-3.5 h-3.5 text-primary" />Improvements</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {result.improvements?.map((item: string, i: number) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <ArrowUpRight className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <p className="text-muted-foreground">{item}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold text-green-400">Strengths</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {result.strengths?.map((item: string, i: number) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 mt-1.5 shrink-0" />
                      <p className="text-muted-foreground">{item}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-10 text-center">
                <CheckSquare className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-white font-medium mb-1">Analysis results will appear here</p>
                <p className="text-muted-foreground text-sm">Paste your script on the left and click Analyze.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
