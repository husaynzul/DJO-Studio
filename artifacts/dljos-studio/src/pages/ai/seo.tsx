import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useSeoOptimize } from "@workspace/api-client-react";
import { Search, Copy, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";

type FormData = { title: string; description: string; };

export default function AiSeo() {
  const [result, setResult] = useState<any>(null);
  const seoOptimize = useSeoOptimize();
  const { register, handleSubmit } = useForm<FormData>();
  const { toast } = useToast();

  const onSubmit = (data: FormData) => {
    seoOptimize.mutate(
      { data: { title: data.title, description: data.description } },
      {
        onSuccess: (res) => setResult(res),
        onError: () => toast({ title: "Optimization failed", variant: "destructive" }),
      }
    );
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard` });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">SEO Assistant</h1>
        <p className="text-muted-foreground text-sm">AI-optimized titles, descriptions, and tags for maximum reach</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Optimize Video SEO</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Video Title</Label>
                <Input {...register("title", { required: true })}
                  placeholder="Enter your video title..."
                  className="bg-[#0a0a0a] border-[#2a2a2a] text-white"
                  data-testid="input-seo-title"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Description (optional)</Label>
                <Textarea {...register("description")}
                  placeholder="Enter your current description or leave blank..."
                  className="bg-[#0a0a0a] border-[#2a2a2a] text-white min-h-32 resize-none text-sm"
                  data-testid="textarea-seo-description"
                />
              </div>
              <Button type="submit" disabled={seoOptimize.isPending} className="w-full bg-primary hover:bg-primary/90" data-testid="button-seo-optimize">
                <Search className="w-4 h-4 mr-2" />
                {seoOptimize.isPending ? "Optimizing..." : "Optimize SEO"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {result ? (
            <>
              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-1">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Optimized Title</CardTitle>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => copyToClipboard(result.optimizedTitle, "Title")}>
                      <Copy className="w-3 h-3 mr-1" />Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-sm text-white font-medium">{result.optimizedTitle}</p>
                </CardContent>
              </Card>

              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-1">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Optimized Description</CardTitle>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => copyToClipboard(result.optimizedDescription, "Description")}>
                      <Copy className="w-3 h-3 mr-1" />Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <pre className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">{result.optimizedDescription}</pre>
                </CardContent>
              </Card>

              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-1">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tags ({result.tags?.length})</CardTitle>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => copyToClipboard(result.tags?.join(", "), "Tags")}>
                      <Copy className="w-3 h-3 mr-1" />Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex flex-wrap gap-1.5">
                    {result.tags?.map((tag: string) => (
                      <span key={tag} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">{tag}</span>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-[#141414] border-[#2a2a2a]">
                <CardHeader className="pb-1"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5"><TrendingUp className="w-3 h-3 text-green-400" />Ranking Opportunities</CardTitle></CardHeader>
                <CardContent className="pt-0 space-y-1.5">
                  {result.rankingOpportunities?.map((opp: string, i: number) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 mt-1.5 shrink-0" />
                      <p className="text-muted-foreground">{opp}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardContent className="p-10 text-center">
                <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-white font-medium mb-1">Optimization results appear here</p>
                <p className="text-muted-foreground text-sm">Fill in your title and click Optimize SEO.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
