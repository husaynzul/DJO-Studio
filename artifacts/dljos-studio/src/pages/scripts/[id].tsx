import { useState, useRef, useEffect } from "react";
import { useGetScript, useUpdateScript, getGetScriptQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Play, Settings, Copy, Download, Share, Plus,
  Search, BrainCircuit, FileText, Image as ImageIcon,
  Mic, MonitorPlay, Save
} from "lucide-react";
import { cn } from "@/lib/utils";

type NodeData = {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  status?: "idle" | "active" | "complete";
  color: string;
  icon: any;
};

type EdgeData = {
  id: string;
  from: string;
  to: string;
};

const PALETTE_CATEGORIES = [
  { name: "Research Nodes", icon: Search, color: "text-blue-500", border: "border-blue-500" },
  { name: "AI Nodes", icon: BrainCircuit, color: "text-purple-500", border: "border-purple-500" },
  { name: "Script Nodes", icon: FileText, color: "text-green-500", border: "border-green-500" },
  { name: "Video Nodes", icon: MonitorPlay, color: "text-orange-500", border: "border-orange-500" },
  { name: "Thumbnail Nodes", icon: ImageIcon, color: "text-pink-500", border: "border-pink-500" },
  { name: "Voice Nodes", icon: Mic, color: "text-yellow-500", border: "border-yellow-500" },
];

const INITIAL_NODES: NodeData[] = [
  { id: "1", type: "Topic Node", label: "Topic: AI Productivity", x: 100, y: 100, status: "complete", color: "bg-blue-500", icon: Search },
  { id: "2", type: "Claude AI Node", label: "Claude 3 Opus", x: 400, y: 100, status: "active", color: "bg-purple-500", icon: BrainCircuit },
  { id: "3", type: "Hook Generator", label: "Generate 5 Hooks", x: 400, y: 300, status: "idle", color: "bg-purple-500", icon: BrainCircuit },
  { id: "4", type: "Story Builder", label: "3-Act Structure", x: 700, y: 200, status: "idle", color: "bg-green-500", icon: FileText },
];

const INITIAL_EDGES: EdgeData[] = [
  { id: "e1-2", from: "1", to: "2" },
  { id: "e1-3", from: "1", to: "3" },
  { id: "e2-4", from: "2", to: "4" },
  { id: "e3-4", from: "3", to: "4" },
];

export default function ScriptStudio() {
  const params = useParams();
  const id = params.id ? parseInt(params.id, 10) : 0;
  
  const { data: script } = useGetScript(id, { query: { enabled: !!id, queryKey: getGetScriptQueryKey(id) } });
  
  const [nodes, setNodes] = useState<NodeData[]>(INITIAL_NODES);
  const [edges, setEdges] = useState<EdgeData[]>(INITIAL_EDGES);
  
  const canvasRef = useRef<HTMLDivElement>(null);
  const [draggingNode, setDraggingNode] = useState<string | null>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingNode || !canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - 100; // rough offset for center of node
    const y = e.clientY - rect.top - 40;
    
    setNodes(nodes.map(n => 
      n.id === draggingNode ? { ...n, x, y } : n
    ));
  };

  const handleMouseUp = () => {
    setDraggingNode(null);
  };

  // Render SVG lines for edges
  const renderEdges = () => {
    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
        {edges.map(edge => {
          const fromNode = nodes.find(n => n.id === edge.from);
          const toNode = nodes.find(n => n.id === edge.to);
          if (!fromNode || !toNode) return null;
          
          // Calculate start and end points
          const startX = fromNode.x + 250; // Width of node is approx 250
          const startY = fromNode.y + 40;  // Height offset
          const endX = toNode.x;
          const endY = toNode.y + 40;
          
          // Bezier curve control points
          const cp1x = startX + (endX - startX) / 2;
          const cp1y = startY;
          const cp2x = startX + (endX - startX) / 2;
          const cp2y = endY;
          
          const isActive = fromNode.status === "active" || fromNode.status === "complete";
          const color = isActive ? "#dc2626" : "#4b5563"; // Red if active/complete, gray otherwise
          
          return (
            <path
              key={edge.id}
              d={`M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`}
              fill="none"
              stroke={color}
              strokeWidth="3"
              className={isActive ? "animate-pulse" : ""}
            />
          );
        })}
      </svg>
    );
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] -m-4 md:-m-6 bg-black overflow-hidden">
      {/* LEFT PANEL: Node Palette */}
      <div className="w-64 bg-sidebar border-r border-border flex flex-col shrink-0 z-10">
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold text-sm tracking-wider uppercase text-muted-foreground">Node Library</h3>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-6">
          {PALETTE_CATEGORIES.map((cat, i) => (
            <div key={i} className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground uppercase">{cat.name}</h4>
              <div className="space-y-2">
                <div className={cn("p-3 rounded bg-card border-l-4 cursor-pointer hover:bg-accent transition-colors flex items-center gap-3", cat.border)}>
                  <cat.icon className={cn("w-4 h-4", cat.color)} />
                  <span className="text-sm font-medium">Topic Node</span>
                </div>
                <div className={cn("p-3 rounded bg-card border-l-4 cursor-pointer hover:bg-accent transition-colors flex items-center gap-3", cat.border)}>
                  <cat.icon className={cn("w-4 h-4", cat.color)} />
                  <span className="text-sm font-medium">Research Node</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CENTER: Canvas */}
      <div 
        ref={canvasRef}
        className="flex-1 relative overflow-hidden"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #333 1px, transparent 0)',
          backgroundSize: '40px 40px',
        }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div className="absolute top-4 left-4 z-20 flex gap-2">
          <Badge variant="outline" className="bg-background/80 backdrop-blur">
            {script?.title || "Untitled Script"}
          </Badge>
          <Badge variant="outline" className="bg-primary/20 text-primary border-primary/50 backdrop-blur">
            Auto-saving...
          </Badge>
        </div>

        {renderEdges()}

        {nodes.map(node => (
          <div
            key={node.id}
            className="absolute w-[250px] bg-card border border-border rounded-lg shadow-xl cursor-grab active:cursor-grabbing z-10 select-none overflow-hidden"
            style={{ left: node.x, top: node.y }}
            onMouseDown={() => setDraggingNode(node.id)}
          >
            <div className={cn("h-1 w-full", node.color)} />
            <div className="p-3 border-b border-border flex justify-between items-center bg-card">
              <div className="flex items-center gap-2">
                <node.icon className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-semibold">{node.type}</span>
              </div>
              {node.status === "active" && (
                <Badge className="bg-green-500/20 text-green-500 border-green-500/50 hover:bg-green-500/30 text-[10px] px-1 py-0 h-4">
                  ACTIVE
                </Badge>
              )}
            </div>
            <div className="p-4 text-sm font-medium">
              {node.label}
            </div>
            {/* Connection Ports */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-border border-2 border-card" />
            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3 h-3 rounded-full bg-border border-2 border-card" />
          </div>
        ))}
      </div>

      {/* RIGHT PANEL: Script Output */}
      <div className="w-80 bg-sidebar border-l border-border flex flex-col shrink-0 z-10">
        <div className="p-4 border-b border-border flex justify-between items-center bg-card/50">
          <h3 className="font-bold text-sm tracking-wider uppercase">Project Script Overview</h3>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <Settings className="w-4 h-4" />
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">Title Ideas</h4>
            <div className="p-3 bg-card border border-border rounded-md text-sm space-y-2">
              <p className="flex items-start gap-2"><span className="text-primary mt-1">•</span> I tried the ultimate creator OS</p>
              <p className="flex items-start gap-2"><span className="text-primary mt-1">•</span> Why YouTube Studio is dead</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">Hook (0:00 - 0:45)</h4>
            <div className="p-3 bg-card border border-border rounded-md text-sm text-muted-foreground leading-relaxed">
              Have you ever wondered why managing a YouTube channel feels like a full-time job of just organizing tabs? I'm going to show you how I completely replaced my entire workflow with one tool...
            </div>
          </div>
          
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">Intro</h4>
            <div className="p-3 bg-card border border-border rounded-md text-sm text-muted-foreground leading-relaxed">
              Welcome back to the channel. Today we are looking at DLJOS Studio.
            </div>
          </div>
          
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-primary uppercase tracking-wider">Body Section 1</h4>
            <div className="p-3 bg-card border border-border rounded-md text-sm text-muted-foreground leading-relaxed min-h-[100px]">
              [Generating content...]
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border bg-card space-y-2">
          <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
            <Copy className="w-4 h-4 mr-2" /> Copy Full Script
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="w-full">
              <Download className="w-4 h-4 mr-2" /> Export
            </Button>
            <Button variant="outline" className="w-full">
              <Share className="w-4 h-4 mr-2" /> Send to Pipeline
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
