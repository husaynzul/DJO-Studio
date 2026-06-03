import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useGenerateThumbnail, ThumbnailGeneratorInputStyle } from "@workspace/api-client-react";
import { Image as ImageIcon, Zap } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";

type FormData = { title: string; style: string; };

type Thumbnail = {
  id: number;
  imageUrl: string;
  ctrPrediction: number;
  score: number;
  feedback: string | null;
  createdAt: string;
};

export default function AiThumbnails() {
  const [thumbnails, setThumbnails] = useState<Thumbnail[]>([]);
  const generateThumbnail = useGenerateThumbnail();
  const { register, handleSubmit, watch } = useForm<FormData>({ defaultValues: { title: "", style: "bold" } });
  const { toast } = useToast();

  const onSubmit = (data: FormData) => {
    generateThumbnail.mutate(
      { data: { title: data.title, style: data.style as ThumbnailGeneratorInputStyle } },
      {
        onSuccess: (thumb) => {
          setThumbnails(prev => [thumb as Thumbnail, ...prev]);
        },
        onError: () => toast({ title: "Generation failed", variant: "destructive" }),
      }
    );
  };

  const scoreColor = (s: number) => s >= 85 ? "text-green-400" : s >= 70 ? "text-amber-400" : "text-red-400";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Thumbnail Generation</h1>
        <p className="text-muted-foreground text-sm">AI-generated thumbnails with CTR prediction scores</p>
      </div>

      <Card className="bg-[#141414] border-[#2a2a2a]">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Generate Thumbnail</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Video Title</Label>
              <Input {...register("title", { required: true })}
                placeholder="Enter your video title..."
                className="bg-[#0a0a0a] border-[#2a2a2a] text-white"
                data-testid="input-thumbnail-title"
              />
            </div>
            <div className="flex items-end gap-3">
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs text-muted-foreground">Style</Label>
                <select {...register("style")}
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2a] text-white rounded-md px-3 py-2 text-sm"
                  data-testid="select-style">
                  <option value="bold">Bold & Contrasting</option>
                  <option value="minimal">Minimal & Clean</option>
                  <option value="cinematic">Cinematic</option>
                  <option value="text-heavy">Text Heavy</option>
                  <option value="face-forward">Face Forward</option>
                </select>
              </div>
              <Button type="submit" disabled={generateThumbnail.isPending} className="bg-primary hover:bg-primary/90" data-testid="button-generate-thumbnail">
                <ImageIcon className="w-4 h-4 mr-2" />
                {generateThumbnail.isPending ? "Generating..." : "Generate"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {thumbnails.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Generated Thumbnails</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {thumbnails.map(thumb => (
              <Card key={thumb.id} className="bg-[#141414] border-[#2a2a2a] overflow-hidden" data-testid={`card-thumbnail-${thumb.id}`}>
                <div className="aspect-video bg-[#0a0a0a] relative">
                  <img src={thumb.imageUrl} alt="Generated thumbnail"
                    className="w-full h-full object-cover"
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                  <div className="absolute top-2 right-2 bg-black/80 rounded px-2 py-0.5 text-xs font-bold text-white">
                    <span className="flex items-center gap-1">
                      <Zap className="w-3 h-3 text-primary" />
                      {thumb.ctrPrediction}% CTR
                    </span>
                  </div>
                </div>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-muted-foreground">AI Score</span>
                    <span className={`text-sm font-bold ${scoreColor(thumb.score)}`}>{thumb.score}/100</span>
                  </div>
                  {thumb.feedback && (
                    <p className="text-xs text-muted-foreground leading-relaxed">{thumb.feedback}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {thumbnails.length === 0 && !generateThumbnail.isPending && (
        <Card className="bg-[#141414] border-[#2a2a2a]">
          <CardContent className="p-10 text-center">
            <ImageIcon className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No thumbnails yet</p>
            <p className="text-muted-foreground text-sm">Fill in your video title and click Generate.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
