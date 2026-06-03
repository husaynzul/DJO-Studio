import { Router, type IRouter } from "express";
import { getUserFromRequest } from "./auth";

const router: IRouter = Router();

function generateSeries(days: number, base: number, variance: number) {
  const series = [];
  const now = new Date();
  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    series.push({
      date: date.toISOString().split("T")[0],
      value: Math.max(0, base + Math.floor((Math.random() - 0.4) * variance)),
    });
  }
  return series;
}

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    // Return realistic demo data — in production this comes from YouTube Analytics API
    const stats = {
      subscribers: 124500,
      subscribersDelta: 12.5,
      views: 2450000,
      viewsDelta: 8.3,
      watchTimeHours: 156700,
      watchTimeDelta: 15.6,
      estimatedRevenue: 3456.21,
      revenueDelta: 22.1,
      ctr: 4.8,
      ctrDelta: 0.3,
      avgViewDuration: 6.38,
      impressions: 8200000,
      uploadStreak: 14,
      channelPerformanceSeries: generateSeries(60, 45000, 20000),
    };

    res.json(stats);
  } catch (err) {
    req.log.error({ err }, "Error in getDashboardStats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/realtime", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    res.json({
      viewsNow: 12540,
      viewsLast10min: 1200,
      viewsLast60min: 8900,
      viewsLast48h: 245000,
      topRealtimeVideos: [
        { id: "v1", title: "How to Grow on YouTube Fast", views: 8200, ctr: 6.38, avgViewDuration: 6.33, viewsDelta: 13.25 },
        { id: "v2", title: "YouTube Paid to Explained", views: 8200, ctr: 6.33, avgViewDuration: 6.2, viewsDelta: 16.2 },
        { id: "v3", title: "Best Settings for YouTube Videos", views: 16300, ctr: 6.20, avgViewDuration: 6.1, viewsDelta: 16.3 },
      ],
    });
  } catch (err) {
    req.log.error({ err }, "Error in getDashboardRealtime");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/top-videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    res.json([
      { id: "v1", title: "How to Grow on YouTube Fast", views: 82000, ctr: 6.38, avgViewDuration: 6.33, viewsDelta: 13.25, publishedAt: "2025-03-01" },
      { id: "v2", title: "YouTube Paid to Explained", views: 82000, ctr: 6.33, avgViewDuration: 6.2, viewsDelta: 16.2, publishedAt: "2025-02-15" },
      { id: "v3", title: "Best Settings for YouTube Videos", views: 163000, ctr: 6.20, avgViewDuration: 6.1, viewsDelta: 16.3, publishedAt: "2025-02-01" },
      { id: "v4", title: "How to Rank Your Videos", views: 169000, ctr: 6.30, avgViewDuration: 6.0, viewsDelta: 7.7, publishedAt: "2025-01-15" },
      { id: "v5", title: "Increase CTR on YouTube Views", views: 182000, ctr: 6.30, avgViewDuration: 5.9, viewsDelta: 47.2, publishedAt: "2025-01-01" },
    ]);
  } catch (err) {
    req.log.error({ err }, "Error in getDashboardTopVideos");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/ai-insights", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    res.json([
      { id: 1, type: "tip", message: "Shorten hook to improve CTR. Your hooks average 45s — industry best is under 30s." },
      { id: 2, type: "opportunity", message: "Trending topic detected: AI tools for creators. 3 competitor channels posting this week." },
      { id: 3, type: "warning", message: "Retention drops sharply at 2:30 across your last 5 videos. Consider restructuring mid-point content." },
      { id: 4, type: "tip", message: "Your upload streak is 14 days. Consistency drives 23% more subscriber growth on average." },
      { id: 5, type: "praise", message: "Your CTR of 4.8% is above average for your niche. Keep testing thumbnail variations." },
    ]);
  } catch (err) {
    req.log.error({ err }, "Error in getDashboardAiInsights");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
