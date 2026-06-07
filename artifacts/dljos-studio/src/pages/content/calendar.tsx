import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import {
  ChevronLeft, ChevronRight, Calendar, Video, Plus, ExternalLink,
  TrendingUp, Eye, Clock
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function apiFetch(path: string) {
  const r = await fetch(`${BASE}${path}`, { credentials: "include" });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function parseDuration(iso?: string | null): string {
  if (!iso) return "";
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] || "0");
  const min = parseInt(m[2] || "0");
  const sec = parseInt(m[3] || "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

function fmt(n?: number | null): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

type VideoItem = {
  id: string;
  title: string;
  publishedAt: string | null;
  views: number;
  likes: number;
  comments: number;
  thumbnail?: string;
  duration?: string | null;
  url?: string;
};

type DayData = {
  date: Date;
  videos: VideoItem[];
  totalViews: number;
};

function getViewTier(views: number): "none" | "low" | "medium" | "high" | "viral" {
  if (views === 0) return "none";
  if (views < 500) return "low";
  if (views < 5000) return "medium";
  if (views < 50000) return "high";
  return "viral";
}

const TIER_STYLES: Record<string, string> = {
  none: "bg-[#1e1e1e] border-[#2a2a2a] text-muted-foreground",
  low: "bg-emerald-950/40 border-emerald-800/50 text-emerald-300",
  medium: "bg-green-900/50 border-green-700/60 text-green-200",
  high: "bg-green-800/60 border-green-600/70 text-green-100",
  viral: "bg-green-700/70 border-green-500 text-white",
};

function CalendarDayCell({
  day, isCurrentMonth, isToday, videos, totalViews, onClick, selected
}: {
  day: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  videos: VideoItem[];
  totalViews: number;
  onClick: () => void;
  selected: boolean;
}) {
  const tier = videos.length > 0 ? getViewTier(totalViews) : "none";
  const hasContent = videos.length > 0;

  return (
    <div
      onClick={onClick}
      className={cn(
        "relative border rounded-lg p-2 cursor-pointer transition-all min-h-[80px] flex flex-col",
        isCurrentMonth ? "" : "opacity-30",
        TIER_STYLES[tier],
        selected && "ring-2 ring-primary ring-offset-1 ring-offset-[#0a0a0a]",
        !hasContent && "hover:border-[#3a3a3a]",
        hasContent && "hover:brightness-110"
      )}
    >
      <div className="flex items-center justify-between mb-1">
        <span className={cn(
          "text-xs font-bold",
          isToday ? "text-primary" : ""
        )}>
          {isToday ? (
            <span className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center text-[10px] font-bold">
              {day.getDate()}
            </span>
          ) : (
            day.getDate()
          )}
        </span>
        {hasContent && (
          <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 border-current text-current bg-transparent">
            {videos.length}
          </Badge>
        )}
      </div>

      {hasContent && (
        <div className="flex-1 flex flex-col justify-end gap-0.5">
          <div className="text-[11px] font-bold">{fmt(totalViews)}</div>
          <div className="text-[9px] opacity-70 uppercase tracking-wider">
            {videos.length === 1 ? "1 video" : `${videos.length} videos`}
          </div>
          {videos.length === 1 && videos[0].thumbnail && (
            <img
              src={videos[0].thumbnail}
              alt=""
              className="w-full h-8 rounded object-cover mt-1 opacity-70"
            />
          )}
        </div>
      )}
    </div>
  );
}

function VideoDetail({ video }: { video: VideoItem }) {
  return (
    <div className="flex gap-3 p-3 bg-[#0d0d0d] rounded-lg hover:bg-[#1a1a1a] transition-colors">
      {video.thumbnail ? (
        <img src={video.thumbnail} alt="" className="w-20 h-12 rounded object-cover shrink-0 bg-[#2a2a2a]" />
      ) : (
        <div className="w-20 h-12 rounded bg-[#2a2a2a] shrink-0 flex items-center justify-center">
          <Video className="w-4 h-4 text-muted-foreground" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white font-medium line-clamp-2 leading-tight mb-1">{video.title}</p>
        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{fmt(video.views)}</span>
          <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3" />{fmt(video.likes)} likes</span>
          {video.duration && (
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{parseDuration(video.duration)}</span>
          )}
        </div>
      </div>
      {video.url && (
        <a href={video.url} target="_blank" rel="noopener noreferrer"
          className="text-muted-foreground hover:text-primary transition-colors shrink-0 self-start mt-1">
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}

export default function ContentCalendar() {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey(), retry: false } });
  const hasYouTube = !!(me as any)?.youtubeChannelId;

  const { data: videosData, isLoading } = useQuery({
    queryKey: ["dashboard-videos-calendar"],
    queryFn: () => apiFetch("/api/dashboard/videos?maxResults=50"),
    staleTime: 5 * 60_000,
    enabled: hasYouTube,
  });

  const videos: VideoItem[] = videosData?.videos ?? [];

  // Build a map: "YYYY-MM-DD" → VideoItem[]
  const videosByDate = useMemo(() => {
    const map: Record<string, VideoItem[]> = {};
    for (const v of videos) {
      if (!v.publishedAt) continue;
      const dateKey = v.publishedAt.split("T")[0];
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(v);
    }
    return map;
  }, [videos]);

  // Build calendar grid
  const firstDay = new Date(viewYear, viewMonth, 1);
  const lastDay = new Date(viewYear, viewMonth + 1, 0);
  const startOffset = firstDay.getDay();
  const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;

  const calendarDays: Date[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(firstDay);
    d.setDate(1 - startOffset + i);
    calendarDays.push(d);
  }

  function dateKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const isToday = (d: Date) => dateKey(d) === dateKey(now);
  const isCurrentMonth = (d: Date) => d.getMonth() === viewMonth && d.getFullYear() === viewYear;

  const selectedDayVideos = selectedDay ? (videosByDate[selectedDay] ?? []) : [];
  const selectedDayDate = selectedDay ? new Date(selectedDay + "T12:00:00") : null;

  // Stats for current month
  const monthVideos = calendarDays
    .filter(d => isCurrentMonth(d))
    .flatMap(d => videosByDate[dateKey(d)] ?? []);
  const monthTotalViews = monthVideos.reduce((s, v) => s + v.views, 0);
  const uploadDays = new Set(monthVideos.map(v => v.publishedAt?.split("T")[0])).size;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Content Calendar
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Your upload history and video performance at a glance
          </p>
        </div>
      </div>

      {!hasYouTube && (
        <div className="flex items-center justify-between p-4 bg-primary/10 border border-primary/30 rounded-lg">
          <div>
            <p className="text-sm font-semibold text-white">Connect YouTube to see your content calendar</p>
            <p className="text-xs text-muted-foreground">See which days you uploaded and how each video performed</p>
          </div>
          <Button size="sm" onClick={() => { window.location.href = `${BASE}/api/auth/google`; }}>
            Connect YouTube
          </Button>
        </div>
      )}

      {/* Month Stats */}
      {hasYouTube && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Videos This Month</p>
              <p className="text-2xl font-bold text-white">{monthVideos.length}</p>
            </CardContent>
          </Card>
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Upload Days</p>
              <p className="text-2xl font-bold text-white">{uploadDays}</p>
            </CardContent>
          </Card>
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Month Total Views</p>
              <p className="text-2xl font-bold text-white">{fmt(monthTotalViews)}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">
                  {MONTHS[viewMonth]} {viewYear}
                </CardTitle>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0"
                    onClick={() => {
                      if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
                      else setViewMonth(m => m - 1);
                    }}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-6 px-2 text-xs"
                    onClick={() => { setViewMonth(now.getMonth()); setViewYear(now.getFullYear()); }}
                  >
                    Today
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="h-7 w-7 p-0"
                    onClick={() => {
                      if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
                      else setViewMonth(m => m + 1);
                    }}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {/* Day headers */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {DAYS.map(d => (
                  <div key={d} className="text-center text-[10px] text-muted-foreground font-semibold py-1 uppercase tracking-wider">
                    {d}
                  </div>
                ))}
              </div>

              {/* Calendar grid */}
              {isLoading ? (
                <div className="grid grid-cols-7 gap-1">
                  {[...Array(35)].map((_, i) => (
                    <div key={i} className="h-[80px] bg-[#1a1a1a] rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((day, i) => {
                    const key = dateKey(day);
                    const dayVideos = videosByDate[key] ?? [];
                    const totalViews = dayVideos.reduce((s, v) => s + v.views, 0);
                    return (
                      <CalendarDayCell
                        key={i}
                        day={day}
                        isCurrentMonth={isCurrentMonth(day)}
                        isToday={isToday(day)}
                        videos={dayVideos}
                        totalViews={totalViews}
                        selected={selectedDay === key}
                        onClick={() => setSelectedDay(selectedDay === key ? null : key)}
                      />
                    );
                  })}
                </div>
              )}

              {/* Legend */}
              <div className="flex items-center gap-4 mt-4 pt-3 border-t border-[#2a2a2a] flex-wrap">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Performance:</span>
                {[
                  { tier: "none", label: "No upload" },
                  { tier: "low", label: "< 500 views" },
                  { tier: "medium", label: "500–5K" },
                  { tier: "high", label: "5K–50K" },
                  { tier: "viral", label: "50K+" },
                ].map(({ tier, label }) => (
                  <div key={tier} className="flex items-center gap-1.5">
                    <div className={cn("w-3 h-3 rounded border", TIER_STYLES[tier])} />
                    <span className="text-[10px] text-muted-foreground">{label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right panel */}
        <div className="space-y-4">
          {/* Selected day detail */}
          {selectedDay && selectedDayDate && (
            <Card className="bg-[#141414] border-[#2a2a2a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">
                  {selectedDayDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {selectedDayVideos.length === 0 ? (
                  <div className="text-center py-6">
                    <Video className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No videos uploaded</p>
                    <p className="text-xs text-muted-foreground mt-1">Select a green day to see video details</p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground pb-2 border-b border-[#2a2a2a]">
                      <span><span className="text-white font-bold">{selectedDayVideos.length}</span> video{selectedDayVideos.length !== 1 ? "s" : ""}</span>
                      <span><Eye className="w-3 h-3 inline mr-1" /><span className="text-white font-bold">{fmt(selectedDayVideos.reduce((s, v) => s + v.views, 0))}</span> views</span>
                    </div>
                    <div className="space-y-2">
                      {selectedDayVideos.map(v => <VideoDetail key={v.id} video={v} />)}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* All uploaded videos list */}
          <Card className="bg-[#141414] border-[#2a2a2a]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Recent Uploads</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-[#1a1a1a] rounded animate-pulse" />)}
                </div>
              ) : videos.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  {hasYouTube ? "No videos found" : "Connect YouTube to see uploads"}
                </p>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {videos.slice(0, 20).map(v => (
                    <div
                      key={v.id}
                      onClick={() => {
                        if (v.publishedAt) {
                          const key = v.publishedAt.split("T")[0];
                          setSelectedDay(key);
                          const d = new Date(key);
                          setViewMonth(d.getMonth());
                          setViewYear(d.getFullYear());
                        }
                      }}
                      className="flex items-center gap-2 p-2 hover:bg-[#1e1e1e] rounded-lg transition-colors cursor-pointer"
                    >
                      {v.thumbnail ? (
                        <img src={v.thumbnail} alt="" className="w-12 h-7 rounded object-cover shrink-0 bg-[#2a2a2a]" />
                      ) : (
                        <div className="w-12 h-7 rounded bg-[#2a2a2a] shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-white truncate">{v.title}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : "—"} · {fmt(v.views)} views
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
