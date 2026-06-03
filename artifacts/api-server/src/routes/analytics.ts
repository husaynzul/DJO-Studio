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

router.get("/analytics/performance", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = period === "7d" ? 7 : period === "28d" ? 28 : period === "90d" ? 90 : 365;

    res.json({
      ctr: 4.8,
      ctrSeries: generateSeries(days, 4, 2),
      avgViewDuration: 6.38,
      watchTimeHours: 156700,
      impressions: 8200000,
      views: 2450000,
      rpm: 4.2,
      cpm: 8.5,
      viewsSeries: generateSeries(days, 45000, 20000),
      topVideos: [
        { id: "v1", title: "How to Grow on YouTube Fast", publishedAt: "2025-03-01", views: 82000, ctr: 6.38, avgViewDuration: 6.33, watchTimeHours: 8900, likes: 4200, comments: 380, impressions: 820000 },
        { id: "v2", title: "YouTube Paid to Explained", publishedAt: "2025-02-15", views: 82000, ctr: 6.33, avgViewDuration: 6.2, watchTimeHours: 8500, likes: 3900, comments: 290, impressions: 780000 },
        { id: "v3", title: "Best Settings for YouTube Videos", publishedAt: "2025-02-01", views: 163000, ctr: 6.20, avgViewDuration: 6.1, watchTimeHours: 16600, likes: 7800, comments: 650, impressions: 1630000 },
      ],
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsPerformance");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/analytics/audience", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    res.json({
      ageGroups: [
        { range: "13-17", percentage: 8.2 },
        { range: "18-24", percentage: 32.5 },
        { range: "25-34", percentage: 38.1 },
        { range: "35-44", percentage: 14.3 },
        { range: "45-54", percentage: 5.2 },
        { range: "55+", percentage: 1.7 },
      ],
      genderSplit: { male: 72.3, female: 26.4, other: 1.3 },
      topCountries: [
        { country: "Pakistan", countryCode: "PK", percentage: 42.1 },
        { country: "India", countryCode: "IN", percentage: 25.5 },
        { country: "Bangladesh", countryCode: "BD", percentage: 20.6 },
        { country: "Nepal", countryCode: "NP", percentage: 3.1 },
        { country: "United States", countryCode: "US", percentage: 2.1 },
        { country: "United Kingdom", countryCode: "GB", percentage: 1.5 },
      ],
      returningViewersPct: 83.4,
      newViewersPct: 16.6,
      peakActivityHours: [8, 12, 18, 20, 21, 22],
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsAudience");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/analytics/traffic-sources", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    res.json({
      sources: [
        { source: "YouTube Search", percentage: 38.2, views: 936000 },
        { source: "Browse Features", percentage: 22.4, views: 549000 },
        { source: "Suggested Videos", percentage: 18.7, views: 458000 },
        { source: "External", percentage: 10.3, views: 252000 },
        { source: "Playlists", percentage: 6.8, views: 167000 },
        { source: "Other", percentage: 3.6, views: 88000 },
      ],
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsTrafficSources");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/analytics/engagement", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = period === "7d" ? 7 : period === "28d" ? 28 : 90;

    res.json({
      likes: 98400,
      comments: 12300,
      shares: 8750,
      engagementRate: 4.1,
      likesSeries: generateSeries(days, 3500, 1500),
      aiExplanation: "Your engagement rate of 4.1% is strong for your niche. Most of your engagement happens in the first 2 hours after upload, suggesting your subscriber base is highly active. Comments spike on videos about monetization and growth strategies — consider making more of those.",
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsEngagement");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/analytics/monetization", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = period === "7d" ? 7 : period === "28d" ? 28 : 90;

    res.json({
      isMonetized: true,
      estimatedRevenue: 3456.21,
      rpm: 4.2,
      cpm: 8.5,
      revenueSeries: generateSeries(days, 120, 60),
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsMonetization");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/analytics/videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    res.json([
      { id: "v1", title: "How to Grow on YouTube Fast", publishedAt: "2025-03-01", views: 82000, ctr: 6.38, avgViewDuration: 6.33, watchTimeHours: 8900, likes: 4200, comments: 380, impressions: 820000 },
      { id: "v2", title: "YouTube Paid to Explained", publishedAt: "2025-02-15", views: 82000, ctr: 6.33, avgViewDuration: 6.2, watchTimeHours: 8500, likes: 3900, comments: 290, impressions: 780000 },
      { id: "v3", title: "Best Settings for YouTube Videos", publishedAt: "2025-02-01", views: 163000, ctr: 6.20, avgViewDuration: 6.1, watchTimeHours: 16600, likes: 7800, comments: 650, impressions: 1630000 },
      { id: "v4", title: "How to Rank Your Videos", publishedAt: "2025-01-15", views: 169000, ctr: 6.30, avgViewDuration: 6.0, watchTimeHours: 16900, likes: 8100, comments: 720, impressions: 1690000 },
      { id: "v5", title: "Increase CTR on YouTube", publishedAt: "2025-01-01", views: 182000, ctr: 6.30, avgViewDuration: 5.9, watchTimeHours: 17900, likes: 9200, comments: 810, impressions: 1820000 },
      { id: "v6", title: "YouTube Algorithm Secrets 2025", publishedAt: "2024-12-15", views: 245000, ctr: 7.1, avgViewDuration: 7.2, watchTimeHours: 29400, likes: 14300, comments: 1200, impressions: 2450000 },
    ]);
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsVideos");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
