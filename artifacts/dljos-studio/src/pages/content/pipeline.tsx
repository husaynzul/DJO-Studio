import { useState } from "react";
import { useGetPipelineCards, useUpdatePipelineCard } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, MoreHorizontal, Clock, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

const STAGES = [
  "ideas", "research", "script", "thumbnail", "video", "seo", "upload", "published"
];

const STAGE_LABELS: Record<string, string> = {
  ideas: "IDEAS",
  research: "RESEARCH",
  script: "SCRIPTING",
  thumbnail: "THUMBNAILS",
  video: "VIDEO EDITING",
  seo: "SEO & METADATA",
  upload: "UPLOAD",
  published: "PUBLISHED"
};

export default function ContentPipeline() {
  const { data: cards, isLoading } = useGetPipelineCards();
  const updateCard = useUpdatePipelineCard();

  // Quick fallback if no data
  const pipelineData = cards || [
    { id: 1, title: "Next Gen AI Video Generators", stage: "ideas", tags: ["AI", "Review"] },
    { id: 2, title: "I Tried Kling for 30 Days", stage: "research", tags: ["Experiment"] },
    { id: 3, title: "Why Notion is Dead", stage: "script", tags: ["Productivity"] },
    { id: 4, title: "My $10k YouTube Studio Setup", stage: "thumbnail", tags: ["Tech", "Setup"] },
  ];

  return (
    <div className="h-full flex flex-col space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Content Pipeline</h1>
          <p className="text-muted-foreground">Manage your content production workflow.</p>
        </div>
        <Button className="bg-primary hover:bg-primary/90">
          <Plus className="w-4 h-4 mr-2" /> New Project
        </Button>
      </div>

      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max h-full">
          {STAGES.map((stage) => {
            const stageCards = pipelineData.filter(c => c.stage === stage);
            
            return (
              <div key={stage} className="w-80 flex flex-col h-full bg-card/30 border border-border rounded-xl">
                <div className="p-3 border-b border-border flex justify-between items-center bg-card/80 rounded-t-xl">
                  <h3 className="font-semibold text-sm">{STAGE_LABELS[stage]}</h3>
                  <Badge variant="secondary" className="bg-background">
                    {stageCards.length}
                  </Badge>
                </div>
                
                <div className="flex-1 p-2 space-y-3 overflow-y-auto custom-scrollbar">
                  {stageCards.map(card => (
                    <Card key={card.id} className="bg-card border-border cursor-grab active:cursor-grabbing hover:border-primary/50 transition-colors">
                      <CardContent className="p-3 space-y-3">
                        <div className="flex justify-between items-start">
                          <div className="flex flex-wrap gap-1 mb-2">
                            {card.tags?.map((tag: string) => (
                              <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-primary/30 text-primary">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                          <Button variant="ghost" size="icon" className="h-5 w-5 -mr-1 -mt-1 text-muted-foreground">
                            <MoreHorizontal className="w-3 h-3" />
                          </Button>
                        </div>
                        <h4 className="text-sm font-medium leading-tight">{card.title}</h4>
                        
                        <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
                          <div className="flex items-center">
                            <Clock className="w-3 h-3 mr-1" />
                            <span>2d ago</span>
                          </div>
                          <GripVertical className="w-3 h-3 text-border" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  
                  <Button variant="ghost" className="w-full text-xs text-muted-foreground border border-dashed border-border hover:border-primary/50 hover:text-primary">
                    <Plus className="w-3 h-3 mr-1" /> Add Card
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
