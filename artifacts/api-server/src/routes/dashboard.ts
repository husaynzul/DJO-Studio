import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import { AuthController, decryptToken } from "../controllers/auth.controller";

const router: IRouter = Router();

// ─── Date helpers ─────────────────────────────────────────────────────────────

function today(): string {
  return new Date().toISOString().split("T")[0];
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}

const MONTH_ABBR: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function periodToDateRange(period: string): { startDate: string; endDate: string } {
  const todayStr = today();
  const now = new Date();

  // Standard relative periods
  switch (period) {
    case "7d":  return { startDate: daysAgo(7),   endDate: todayStr };
    case "28d": return { startDate: daysAgo(28),  endDate: todayStr };
    case "30d": return { startDate: daysAgo(30),  endDate: todayStr };
    case "60d": return { startDate: daysAgo(60),  endDate: todayStr };
    case "90d": return { startDate: daysAgo(90),  endDate: todayStr };
    case "365d":return { startDate: daysAgo(365), endDate: todayStr };
    case "lifetime": return { startDate: "2010-01-01", endDate: todayStr };
  }

  // Year: year-2025, year-2024, year-2023
  const yearMatch = period.match(/^year-(\d{4})$/);
  if (yearMatch) {
    const y = parseInt(yearMatch[1]);
    const startDate = `${y}-01-01`;
    const endDate = y >= now.getFullYear() ? todayStr : `${y}-12-31`;
    return { startDate, endDate };
  }

  // Month: jan, feb, ..., dec — maps to that month in current or most recent year
  const monthNum = MONTH_ABBR[period.toLowerCase()];
  if (monthNum) {
    let year = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    // If this month hasn't started yet this year, use previous year
    if (monthNum > curMonth) year -= 1;
    const startDate = `${year}-${String(monthNum).padStart(2, "0")}-01`;
    const isCurrentMonth = monthNum === curMonth && year === now.getFullYear();
    // Last day of the month
    const lastDay = new Date(year, monthNum, 0).getDate();
    const endDate = isCurrentMonth ? todayStr : `${year}-${String(monthNum).padStart(2, "0")}-${lastDay}`;
    return { startDate, endDate };
  }

  return { startDate: daysAgo(28), endDate: todayStr };
}

function prevDateRange(startDate: string, endDate: string): { prevStartDate: string; prevEndDate: string } {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const durationMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 24 * 60 * 60 * 1000);
  const prevStart = new Date(prevEnd.getTime() - durationMs);
  return {
    prevStartDate: prevStart.toISOString().split("T")[0],
    prevEndDate: prevEnd.toISOString().split("T")[0],
  };
}

function parseDurationSec(iso?: string | null): number {
  if (!iso) return 0;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (parseInt(m[1] || "0") * 3600) + (parseInt(m[2] || "0") * 60) + parseInt(m[3] || "0");
}

// ─── Token helper ─────────────────────────────────────────────────────────────

async function getAccessToken(user: typeof usersTable.$inferSelect): Promise<string | null> {
  const FIVE_MIN = 5 * 60 * 1000;
  const tokenExpired = !user.youtubeTokenExpiresAt || user.youtubeTokenExpiresAt.getTime() < Date.now() + FIVE_MIN;

  if (tokenExpired && user.youtubeRefreshToken) {
    try {
      const refreshed = await AuthController.refreshAccessToken(user.youtubeRefreshToken);
      if (refreshed) {
        await db.update(usersTable)
          .set({ youtubeAccessToken: refreshed.encryptedAccessToken, youtubeTokenExpiresAt: refreshed.expiresAt })
          .where(eq(usersTable.id, user.id));
        return refreshed.accessToken;
      }
    } catch { }
  }

  if (!user.youtubeAccessToken) return null;
  try { return decryptToken(user.youtubeAccessToken); } catch { return null; }
}

// ─── Country names ────────────────────────────────────────────────────────────

const COUNTRY_NAMES: Record<string, string> = {
  AF: "Afghanistan", AL: "Albania", DZ: "Algeria", AR: "Argentina", AU: "Australia",
  AT: "Austria", AZ: "Azerbaijan", BD: "Bangladesh", BE: "Belgium", BR: "Brazil",
  BG: "Bulgaria", CA: "Canada", CL: "Chile", CN: "China", CO: "Colombia",
  HR: "Croatia", CZ: "Czech Republic", DK: "Denmark", EG: "Egypt", EE: "Estonia",
  FI: "Finland", FR: "France", GE: "Georgia", DE: "Germany", GH: "Ghana",
  GR: "Greece", HU: "Hungary", IN: "India", ID: "Indonesia", IQ: "Iraq",
  IE: "Ireland", IL: "Israel", IT: "Italy", JP: "Japan", JO: "Jordan",
  KZ: "Kazakhstan", KE: "Kenya", KR: "South Korea", KW: "Kuwait", LB: "Lebanon",
  MY: "Malaysia", MX: "Mexico", MA: "Morocco", NL: "Netherlands", NZ: "New Zealand",
  NG: "Nigeria", NO: "Norway", PK: "Pakistan", PE: "Peru", PH: "Philippines",
  PL: "Poland", PT: "Portugal", QA: "Qatar", RO: "Romania", RU: "Russia",
  SA: "Saudi Arabia", RS: "Serbia", SG: "Singapore", ZA: "South Africa", ES: "Spain",
  SE: "Sweden", CH: "Switzerland", TW: "Taiwan", TH: "Thailand", TR: "Turkey",
  UA: "Ukraine", AE: "United Arab Emirates", GB: "United Kingdom", US: "United States",
  UZ: "Uzbekistan", VN: "Vietnam", YE: "Yemen", NP: "Nepal",
};

// ─── Traffic labels ───────────────────────────────────────────────────────────

const TRAFFIC_LABELS: Record<string, string> = {
  YT_SEARCH: "YouTube Search",
  BROWSE_FEATURES: "Browse / Shorts Feed",
  RELATED_VIDEO: "Suggested Videos",
  EXT_URL: "External",
  NO_LINK_OTHER: "Direct / Unknown",
  SUBSCRIBER: "Subscriptions",
  CHANNEL_PAGE: "Channel Pages",
  YT_CHANNEL: "Channel Pages",
  END_SCREEN: "End Screens",
  NOTIFICATION: "Notifications",
  PLAYLIST: "Playlists",
  SHORTS: "Shorts Feed",
  ADVERTISING: "Advertising",
  HASHTAG_PAGES: "Hashtag Pages",
  HASHTAGS: "Hashtag Pages",
  NO_LINK_EMBEDDED: "Embedded Player",
  YT_OTHER_PAGE: "Other YouTube Features",
};

// ─── /dashboard/stats ────────────────────────────────────────────────────────

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);
    const { prevStartDate, prevEndDate } = prevDateRange(startDate, endDate);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const [channelData, analyticsData, impressionsData, prevAnalyticsData, revenueData, avgViewPctData] = await Promise.all([
        AuthController.fetchYouTubeChannel(accessToken),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, endDate,
          "views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost,likes,comments,shares"
        ),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, endDate,
          "impressions,impressionsClickThroughRate"
        ).catch(() => null),
        period !== "lifetime" ? AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, prevStartDate, prevEndDate,
          "views,estimatedMinutesWatched"
        ).catch(() => null) : Promise.resolve(null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, endDate,
          "estimatedRevenue,estimatedAdRevenue,cpm"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, endDate,
          "averageViewPercentage"
        ).catch(() => null),
      ]);

      const current = analyticsData?.rows?.[0];
      const prev = prevAnalyticsData?.rows?.[0];
      const rev = revenueData?.rows?.[0];
      const imp = impressionsData?.rows?.[0];
      const avgPctRow = avgViewPctData?.rows?.[0];

      const views = current?.[0] ?? 0;
      const watchMinutes = current?.[1] ?? 0;
      const avgViewDuration = current?.[2] ?? 0;
      const subsGained = current?.[3] ?? 0;
      const subsLost = current?.[4] ?? 0;
      const likes = current?.[5] ?? 0;
      const comments = current?.[6] ?? 0;
      const shares = current?.[7] ?? 0;
      const impressions = imp?.[0] ?? 0;
      const ctr = imp?.[1] ?? 0;
      const prevViews = prev?.[0] ?? 0;
      const prevWatchMinutes = prev?.[1] ?? 0;
      const estimatedRevenue = rev?.[0] ?? null;
      const cpm = rev?.[2] ?? null;
      const averageViewPercentage = avgPctRow?.[0] ?? null;

      const delta = (cur: number, prv: number) =>
        prv > 0 ? parseFloat((((cur - prv) / prv) * 100).toFixed(1)) : null;

      res.json({
        subscribers: channelData?.subscriberCount ?? null,
        views: (period === "lifetime" && Math.round(views) === 0 && (channelData?.viewCount ?? 0) > 0)
          ? (channelData!.viewCount as number)
          : Math.round(views),
        viewsDelta: period !== "lifetime" ? delta(views, prevViews) : null,
        watchTimeHours: Math.round(watchMinutes / 60),
        watchTimeDelta: period !== "lifetime" ? delta(watchMinutes, prevWatchMinutes) : null,
        estimatedRevenue: estimatedRevenue !== null ? parseFloat(estimatedRevenue.toFixed(2)) : null,
        ctr: parseFloat((ctr * 100).toFixed(2)),
        avgViewDuration: parseFloat((avgViewDuration / 60).toFixed(2)),
        averageViewPercentage: averageViewPercentage !== null ? parseFloat(averageViewPercentage.toFixed(1)) : null,
        impressions: Math.round(impressions),
        cpm: cpm !== null ? parseFloat(cpm.toFixed(2)) : null,
        subscribersGained: Math.round(subsGained),
        subscribersLost: Math.round(subsLost),
        netSubscribers: Math.round(subsGained - subsLost),
        likes: Math.round(likes),
        comments: Math.round(comments),
        shares: Math.round(shares),
        channelId,
        channelName: channelData?.channelName ?? user.youtubeChannelName,
        channelThumbnail: channelData?.thumbnail ?? user.youtubeChannelThumbnail,
        videoCount: channelData?.videoCount ?? null,
        totalViews: channelData?.viewCount ?? null,
        period,
        startDate,
        endDate,
        dataSource: "youtube",
      });
      return;
    }

    res.json({
      subscribers: null, views: null, watchTimeHours: null,
      estimatedRevenue: null, ctr: null, avgViewDuration: null,
      averageViewPercentage: null, impressions: null,
      dataSource: "none", message: "Connect your YouTube channel to see real analytics",
    });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardStats");
    res.status(500).json({ error: "Internal server error", details: err?.message });
  }
});

// ─── /dashboard/realtime ─────────────────────────────────────────────────────

router.get("/dashboard/realtime", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const todayStr = today();
      const yesterday = daysAgo(1);
      const twoDaysAgo = daysAgo(2);

      const [todayData, last48hData, channelData] = await Promise.all([
        AuthController.fetchYouTubeAnalytics(accessToken, channelId, todayStr, todayStr, "views,estimatedMinutesWatched"),
        AuthController.fetchYouTubeAnalytics(accessToken, channelId, twoDaysAgo, todayStr, "views").catch(() => null),
        AuthController.fetchYouTubeChannel(accessToken),
      ]);

      const uploadsPlaylistId = channelData?.uploadsPlaylistId;
      let topVideos: any[] = [];
      if (uploadsPlaylistId) {
        const playlist = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 4);
        if (playlist?.items?.length) {
          const videoIds = playlist.items.map((i: any) => i.contentDetails?.videoId).filter(Boolean);
          const stats = await AuthController.fetchVideoStats(accessToken, videoIds);
          topVideos = (stats?.items ?? []).map((item: any) => ({
            id: item.id,
            title: item.snippet?.title ?? "Unknown",
            views: parseInt(item.statistics?.viewCount ?? "0"),
            thumbnail: item.snippet?.thumbnails?.default?.url,
          }));
        }
      }

      const viewsToday = todayData?.rows?.[0]?.[0] ?? 0;
      const views48h = last48hData?.rows?.reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0) ?? 0;

      res.json({
        viewsToday: Math.round(viewsToday),
        watchMinutesToday: Math.round(todayData?.rows?.[0]?.[1] ?? 0),
        views48h: Math.round(views48h),
        topRealtimeVideos: topVideos,
        dataSource: "youtube",
      });
      return;
    }

    res.json({ viewsToday: null, watchMinutesToday: null, views48h: null, topRealtimeVideos: [], dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardRealtime");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/top-videos ───────────────────────────────────────────────────

router.get("/dashboard/top-videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);

    if (accessToken && user.youtubeChannelId) {
      const baseParams = { ids: `channel==${user.youtubeChannelId}`, startDate, endDate, dimensions: "video", sort: "-views", maxResults: "25" };

      // Try with CTR first; Shorts-only or new channels may not support impressionsClickThroughRate
      let analyticsData: any = null;
      let hasCtr = false;
      try {
        const p = new URLSearchParams({ ...baseParams, metrics: "views,estimatedMinutesWatched,averageViewDuration,impressionsClickThroughRate" });
        const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (r.ok) { analyticsData = await r.json(); hasCtr = true; }
      } catch {}
      // Fallback: without CTR — ensures AVD always shows
      if (!analyticsData?.rows?.length) {
        try {
          const p = new URLSearchParams({ ...baseParams, metrics: "views,estimatedMinutesWatched,averageViewDuration" });
          const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
          if (r.ok) { analyticsData = await r.json(); hasCtr = false; }
        } catch {}
      }

      const analyticsMap: Record<string, any> = {};
      const analyticsVideoIds: string[] = [];
      if (analyticsData?.rows) {
        for (const row of analyticsData.rows) {
          const vid = row[0];
          if (vid) {
            analyticsVideoIds.push(vid);
            analyticsMap[vid] = {
              analyticsViews: Math.round(row[1] ?? 0),
              watchMinutes: Math.round(row[2] ?? 0),
              avgViewDuration: parseFloat(((row[3] ?? 0) / 60).toFixed(2)),
              ctr: hasCtr ? parseFloat(((row[4] ?? 0) * 100).toFixed(2)) : null,
            };
          }
        }
      }

      let videoIds = analyticsVideoIds;
      if (!videoIds.length) {
        const channelData = await AuthController.fetchYouTubeChannel(accessToken);
        const uploadsPlaylistId = channelData?.uploadsPlaylistId;
        if (uploadsPlaylistId) {
          const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 25);
          videoIds = (playlistData?.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean);
        }
      }

      if (videoIds.length) {
        const statsData = await AuthController.fetchVideoStats(accessToken, videoIds);
        if (statsData?.items) {
          const videos = statsData.items.map((item: any) => {
            const an = analyticsMap[item.id] ?? null;
            const durationSec = parseDurationSec(item.contentDetails?.duration);
            return {
              id: item.id,
              title: item.snippet?.title ?? "Unknown",
              publishedAt: item.snippet?.publishedAt?.split("T")[0] ?? "",
              views: an?.analyticsViews ?? parseInt(item.statistics?.viewCount ?? "0"),
              likes: parseInt(item.statistics?.likeCount ?? "0"),
              comments: parseInt(item.statistics?.commentCount ?? "0"),
              thumbnail: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url,
              duration: item.contentDetails?.duration ?? null,
              durationSec,
              isShort: durationSec > 0 && durationSec <= 60,
              ctr: an?.ctr ?? null,
              avgViewDuration: an?.avgViewDuration ?? null,
              watchMinutes: an?.watchMinutes ?? null,
              url: `https://youtube.com/watch?v=${item.id}`,
            };
          }).sort((a: any, b: any) => b.views - a.views);
          res.json(videos);
          return;
        }
      }
    }

    res.json([]);
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardTopVideos");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/channel ──────────────────────────────────────────────────────

router.get("/dashboard/channel", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);

    if (accessToken) {
      const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails,brandingSettings,status&mine=true`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        res.status(response.status).json({ error: `YouTube API error: ${response.status}` });
        return;
      }
      const data = await response.json() as any;
      const channel = data.items?.[0];
      if (!channel) { res.json({ channel: null }); return; }

      res.json({
        channel: {
          id: channel.id,
          title: channel.snippet?.title,
          description: channel.snippet?.description,
          customUrl: channel.snippet?.customUrl,
          publishedAt: channel.snippet?.publishedAt,
          country: channel.snippet?.country,
          thumbnail: channel.snippet?.thumbnails?.high?.url ?? channel.snippet?.thumbnails?.default?.url,
          banner: channel.brandingSettings?.image?.bannerExternalUrl,
          subscriberCount: parseInt(channel.statistics?.subscriberCount ?? "0"),
          viewCount: parseInt(channel.statistics?.viewCount ?? "0"),
          videoCount: parseInt(channel.statistics?.videoCount ?? "0"),
        },
      });
      return;
    }

    res.json({ channel: null, message: "Not connected to YouTube" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardChannel");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/traffic-sources ──────────────────────────────────────────────

router.get("/dashboard/traffic-sources", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const baseParams = { ids: `channel==${channelId}`, startDate, endDate };

      const [trafficData, searchTermsData, externalSitesData, shortsSourceData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, endDate,
          "views,estimatedMinutesWatched", "insightTrafficSourceType"
        ).catch(() => null),

        // Top search terms
        (async () => {
          try {
            const p = new URLSearchParams({ ...baseParams, metrics: "views", dimensions: "insightTrafficSourceDetail", filters: "insightTrafficSourceType==YT_SEARCH", sort: "-views", maxResults: "25" });
            const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
            return r.ok ? r.json() : null;
          } catch { return null; }
        })(),

        // External sites breakdown
        (async () => {
          try {
            const p = new URLSearchParams({ ...baseParams, metrics: "views", dimensions: "insightTrafficSourceDetail", filters: "insightTrafficSourceType==EXT_URL", sort: "-views", maxResults: "10" });
            const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
            return r.ok ? r.json() : null;
          } catch { return null; }
        })(),

        // Shorts traffic sources breakdown
        (async () => {
          try {
            const p = new URLSearchParams({ ...baseParams, metrics: "views", dimensions: "insightTrafficSourceDetail", filters: "insightTrafficSourceType==SHORTS", sort: "-views", maxResults: "10" });
            const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
            return r.ok ? r.json() : null;
          } catch { return null; }
        })(),
      ]);

      const rows = trafficData?.rows ?? [];
      const total = rows.reduce((sum: number, r: any[]) => sum + (r[1] ?? 0), 0);

      const sources = rows
        .map((r: any[]) => ({
          source: TRAFFIC_LABELS[r[0]] ?? r[0],
          rawSource: r[0],
          views: Math.round(r[1] ?? 0),
          watchMinutes: Math.round(r[2] ?? 0),
          percentage: total > 0 ? parseFloat(((r[1] / total) * 100).toFixed(1)) : 0,
        }))
        .filter((s: any) => s.views > 0)
        .sort((a: any, b: any) => b.views - a.views);

      const searchTerms = (searchTermsData?.rows ?? []).map((r: any[]) => ({
        term: r[0], views: Math.round(r[1] ?? 0),
      }));

      // External sites
      const extTotal = (externalSitesData?.rows ?? []).reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      const externalSites = (externalSitesData?.rows ?? []).map((r: any[]) => ({
        site: r[0],
        views: Math.round(r[1] ?? 0),
        percentage: extTotal > 0 ? parseFloat(((r[1] / extTotal) * 100).toFixed(1)) : 0,
      }));

      // Shorts source types
      const shortsTotal = (shortsSourceData?.rows ?? []).reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      const shortsSources = (shortsSourceData?.rows ?? []).map((r: any[]) => ({
        source: TRAFFIC_LABELS[r[0]] ?? r[0],
        rawSource: r[0],
        views: Math.round(r[1] ?? 0),
        percentage: shortsTotal > 0 ? parseFloat(((r[1] / shortsTotal) * 100).toFixed(1)) : 0,
      }));

      res.json({
        sources, searchTerms, externalSites, shortsSources,
        total: Math.round(total), dataSource: "youtube",
      });
      return;
    }

    res.json({ sources: [], searchTerms: [], externalSites: [], shortsSources: [], total: 0, dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardTrafficSources");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/audience ─────────────────────────────────────────────────────

router.get("/dashboard/audience", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      // For ageGroup/gender: YouTube Analytics requires lifetime or long-range. Try period first, fall back to lifetime.
      const [ageGenderData, countryData, deviceData, subscribedData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, endDate,
          "viewerPercentage", "ageGroup,gender"
        ).catch(() => null),
        // Countries — higher maxResults for accurate share
        (async () => {
          try {
            const p = new URLSearchParams({
              ids: `channel==${channelId}`, startDate, endDate,
              metrics: "views,estimatedMinutesWatched",
              dimensions: "country",
              sort: "-views", maxResults: "100",
            });
            const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
            return r.ok ? r.json() : null;
          } catch { return null; }
        })(),
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, endDate,
          "views,estimatedMinutesWatched", "deviceType"
        ).catch(() => null),
        // Subscribed vs unsubscribed viewers (new vs returning proxy)
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, endDate,
          "viewerPercentage", "subscribedStatus"
        ).catch(() => null),
      ]);

      // Gender
      let malePct = 0, femalePct = 0, otherPct = 0;
      for (const r of (ageGenderData?.rows ?? [])) {
        const gender = r[1] as string;
        const pct = parseFloat(r[2] ?? 0);
        if (gender === "MALE") malePct += pct;
        else if (gender === "FEMALE") femalePct += pct;
        else otherPct += pct;
      }

      // Age groups
      const AGE_LABELS: Record<string, string> = {
        "age13-17": "13–17", "age18-24": "18–24", "age25-34": "25–34",
        "age35-44": "35–44", "age45-54": "45–54", "age55-64": "55–64", "age65-": "65+",
      };
      const AGE_ORDER = ["13–17", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"];
      const ageGenderMap: Record<string, { male: number; female: number; other: number }> = {};
      for (const label of AGE_ORDER) ageGenderMap[label] = { male: 0, female: 0, other: 0 };
      for (const r of (ageGenderData?.rows ?? [])) {
        const age = AGE_LABELS[r[0] as string] ?? r[0];
        const gender = r[1] as string;
        const pct = parseFloat(r[2] ?? 0);
        if (!ageGenderMap[age]) ageGenderMap[age] = { male: 0, female: 0, other: 0 };
        if (gender === "MALE") ageGenderMap[age].male += pct;
        else if (gender === "FEMALE") ageGenderMap[age].female += pct;
        else ageGenderMap[age].other += pct;
      }
      const ageGroups = AGE_ORDER.map(range => {
        const g = ageGenderMap[range];
        return { range, male: parseFloat(g.male.toFixed(1)), female: parseFloat(g.female.toFixed(1)), other: parseFloat(g.other.toFixed(1)), total: parseFloat((g.male + g.female + g.other).toFixed(1)) };
      });

      // Subscribed vs unsubscribed
      let subscribedPct = 0, unsubscribedPct = 0;
      for (const r of (subscribedData?.rows ?? [])) {
        if (r[0] === "SUBSCRIBED") subscribedPct = parseFloat(r[1] ?? 0);
        else if (r[0] === "UNSUBSCRIBED") unsubscribedPct = parseFloat(r[1] ?? 0);
      }

      // Countries — full list
      const countryRows = countryData?.rows ?? [];
      const totalCountryViews = countryRows.reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      const topCountries = countryRows.slice(0, 80).map((r: any[]) => ({
        countryCode: r[0],
        countryName: COUNTRY_NAMES[r[0]] ?? r[0],
        views: Math.round(r[1] ?? 0),
        watchMinutes: Math.round(r[2] ?? 0),
        percentage: totalCountryViews > 0 ? parseFloat(((r[1] / totalCountryViews) * 100).toFixed(1)) : 0,
      }));

      // Device types
      const deviceRows = deviceData?.rows ?? [];
      const deviceTotal = deviceRows.reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      const watchHours = deviceRows.reduce((s: number, r: any[]) => s + (r[2] ?? 0), 0);
      const DEVICE_LABELS: Record<string, string> = {
        MOBILE: "Mobile", DESKTOP: "Computer", TABLET: "Tablet", TV: "TV",
        GAME_CONSOLE: "Game Console", UNKNOWN_PLATFORM: "Other",
      };
      const deviceTypes = deviceRows.map((r: any[]) => ({
        device: DEVICE_LABELS[r[0]] ?? r[0],
        views: Math.round(r[1] ?? 0),
        watchMinutes: Math.round(r[2] ?? 0),
        percentage: deviceTotal > 0 ? parseFloat(((r[1] / deviceTotal) * 100).toFixed(1)) : 0,
      })).sort((a: any, b: any) => b.views - a.views);

      res.json({
        ageGroups,
        genderSplit: { male: parseFloat(malePct.toFixed(1)), female: parseFloat(femalePct.toFixed(1)), other: parseFloat(otherPct.toFixed(1)) },
        subscribedStatus: {
          subscribed: parseFloat(subscribedPct.toFixed(1)),
          unsubscribed: parseFloat(unsubscribedPct.toFixed(1)),
        },
        topCountries,
        deviceTypes,
        watchHours: Math.round(watchHours / 60),
        startDate,
        endDate,
        dataSource: "youtube",
      });
      return;
    }

    res.json({ ageGroups: [], genderSplit: { male: null, female: null, other: null }, topCountries: [], deviceTypes: [], watchHours: null, dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardAudience");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/performance-series ───────────────────────────────────────────

router.get("/dashboard/performance-series", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const metric = (req.query.metric as string) || "views";
    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!accessToken || !channelId) {
      res.json({ series: [], dataSource: "none" });
      return;
    }

    const METRIC_MAP: Record<string, string> = {
      views: "views",
      watchTime: "estimatedMinutesWatched",
      subscribers: "subscribersGained",
      revenue: "estimatedRevenue",
      impressions: "impressions",
      ctr: "impressionsClickThroughRate",
      likes: "likes",
    };

    const ytMetric = METRIC_MAP[metric] ?? "views";
    const data = await AuthController.fetchYouTubeAnalytics(
      accessToken, channelId, startDate, endDate, ytMetric, "day"
    ).catch(() => null);

    const series = (data?.rows ?? []).map((r: any[]) => ({ date: r[0], value: r[1] ?? 0 }));
    res.json({ series, dataSource: "youtube", startDate, endDate });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardPerformanceSeries");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/viewer-schedule ──────────────────────────────────────────────

router.get("/dashboard/viewer-schedule", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!accessToken || !channelId) {
      res.json({ dayOfWeek: null, dataSource: "none" });
      return;
    }

    // Fetch daily views series — we can derive day-of-week from dates
    const data = await AuthController.fetchYouTubeAnalytics(
      accessToken, channelId, startDate, endDate, "views", "day"
    ).catch(() => null);

    // Aggregate views by day of week (0=Sun, 6=Sat)
    const dayTotals = [0, 0, 0, 0, 0, 0, 0];
    const dayCounts = [0, 0, 0, 0, 0, 0, 0];
    for (const row of (data?.rows ?? [])) {
      const dateStr = row[0];
      const views = row[1] ?? 0;
      if (dateStr) {
        const dow = new Date(dateStr + "T12:00:00Z").getUTCDay();
        dayTotals[dow] += views;
        dayCounts[dow]++;
      }
    }

    const maxDay = Math.max(...dayTotals) || 1;
    const dayOfWeek = dayTotals.map((v, i) => ({
      day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i],
      views: Math.round(v),
      avg: dayCounts[i] > 0 ? Math.round(v / dayCounts[i]) : 0,
      intensity: parseFloat((v / maxDay).toFixed(3)),
    }));

    res.json({ dayOfWeek, dataSource: "youtube", startDate, endDate });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardViewerSchedule");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/sparklines ───────────────────────────────────────────────────

router.get("/dashboard/sparklines", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!accessToken || !channelId) {
      res.json({ sparklines: {}, dataSource: "none" });
      return;
    }

    const [viewsData, watchData, subsData, likesData, revenueData] = await Promise.all([
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, endDate, "views", "day").catch(() => null),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, endDate, "estimatedMinutesWatched", "day").catch(() => null),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, endDate, "subscribersGained", "day").catch(() => null),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, endDate, "likes", "day").catch(() => null),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, endDate, "estimatedRevenue", "day").catch(() => null),
    ]);

    const toSeries = (data: any) => (data?.rows ?? []).map((r: any[]) => r[1] ?? 0);

    res.json({
      sparklines: {
        views: toSeries(viewsData),
        watchTime: toSeries(watchData).map((v: number) => Math.round(v / 60)),
        subscribers: toSeries(subsData),
        likes: toSeries(likesData),
        revenue: toSeries(revenueData),
      },
      dataSource: "youtube",
    });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardSparklines");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/diagnostics ──────────────────────────────────────────────────

router.get("/dashboard/diagnostics", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const hasAccessToken = !!user.youtubeAccessToken;
    const hasRefreshToken = !!user.youtubeRefreshToken;
    const hasChannelId = !!user.youtubeChannelId;
    let accessToken: string | null = null;
    let tokenValid = false;
    let youtubeDataApiStatus = "not_tested";
    let youtubeAnalyticsApiStatus = "not_tested";
    let grantedScopes: string[] = [];
    let lastApiError: string | null = null;

    if (hasAccessToken) {
      try { accessToken = decryptToken(user.youtubeAccessToken!); tokenValid = true; } catch { tokenValid = false; }
    }

    if (tokenValid && accessToken) {
      try {
        const r = await fetch(`https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${accessToken}`);
        if (r.ok) { const info = await r.json() as any; grantedScopes = (info.scope ?? "").split(" ").filter(Boolean); }
      } catch {}

      try {
        const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=id&mine=true", { headers: { Authorization: `Bearer ${accessToken}` } });
        youtubeDataApiStatus = r.ok ? "ok" : `error_${r.status}`;
        if (!r.ok) lastApiError = await r.text();
      } catch (e: any) { youtubeDataApiStatus = `error: ${e.message}`; }

      if (user.youtubeChannelId) {
        try {
          const r = await fetch(
            `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==${user.youtubeChannelId}&startDate=${daysAgo(7)}&endDate=${today()}&metrics=views`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          youtubeAnalyticsApiStatus = r.ok ? "ok" : `error_${r.status}`;
          if (!r.ok && !lastApiError) lastApiError = await r.text();
        } catch (e: any) { youtubeAnalyticsApiStatus = `error: ${e.message}`; }
      }
    }

    res.json({
      oauthStatus: hasAccessToken ? (tokenValid ? "valid" : "invalid") : "not_connected",
      hasAccessToken, hasRefreshToken, tokenValid,
      channelId: user.youtubeChannelId ?? null,
      channelName: user.youtubeChannelName ?? null,
      hasChannelLinked: hasChannelId, grantedScopes,
      youtubeDataApiStatus, youtubeAnalyticsApiStatus, lastApiError,
      userId: user.id, userEmail: user.email,
    });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardDiagnostics");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/ai-insights ──────────────────────────────────────────────────

router.get("/dashboard/ai-insights", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    if (!user.youtubeChannelId) {
      res.json([{ id: 1, type: "info", message: "Sign in with Google to connect your YouTube channel and unlock AI-powered insights." }]);
      return;
    }

    const accessToken = await getAccessToken(user);
    const insights: any[] = [];

    if (accessToken && user.youtubeChannelId) {
      const { startDate, endDate } = periodToDateRange("28d");
      const [analyticsData, impressionsData] = await Promise.all([
        AuthController.fetchYouTubeAnalytics(accessToken, user.youtubeChannelId, startDate, endDate, "views,estimatedMinutesWatched,averageViewDuration").catch(() => null),
        AuthController.fetchYouTubeAnalytics(accessToken, user.youtubeChannelId, startDate, endDate, "impressions,impressionsClickThroughRate").catch(() => null),
      ]);

      const row = analyticsData?.rows?.[0];
      const impRow = impressionsData?.rows?.[0];
      if (row) {
        const avgDuration = (row[2] ?? 0) / 60;
        const ctrPct = (impRow?.[1] ?? 0) * 100;
        if (ctrPct < 3) insights.push({ id: 1, type: "warning", message: `Your CTR is ${ctrPct.toFixed(1)}% — below average. Consider testing more eye-catching thumbnails and titles.` });
        else if (ctrPct > 7) insights.push({ id: 1, type: "opportunity", message: `Excellent CTR of ${ctrPct.toFixed(1)}%! Your thumbnails and titles are resonating.` });
        else insights.push({ id: 1, type: "tip", message: `Your CTR is ${ctrPct.toFixed(1)}%. YouTube average is 4–5%. A/B test thumbnail styles to improve it.` });

        if (avgDuration < 3) insights.push({ id: 2, type: "warning", message: `Average view duration is ${avgDuration.toFixed(1)} min — viewers drop off early. Open with a stronger hook in the first 30 seconds.` });
        else insights.push({ id: 2, type: "tip", message: `Average view duration: ${avgDuration.toFixed(1)} min. Strong retention. Add chapters to boost further watch time.` });
      }
    }

    if (!insights.length) insights.push({ id: 1, type: "info", message: "Not enough data to generate insights yet. Keep publishing and check back soon." });
    res.json(insights);
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardAiInsights");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── /dashboard/videos ───────────────────────────────────────────────────────

router.get("/dashboard/videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const maxResults = parseInt((req.query.maxResults as string) || "20", 10);
    const period = (req.query.period as string) || "lifetime";
    const { startDate, endDate } = periodToDateRange(period);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!accessToken || !channelId) {
      res.json({ videos: [], dataSource: "none", message: "Connect your YouTube channel to see your videos" });
      return;
    }

    const channelData = await AuthController.fetchYouTubeChannel(accessToken);
    const uploadsPlaylistId = channelData?.uploadsPlaylistId;
    if (!uploadsPlaylistId) { res.json({ videos: [], dataSource: "youtube" }); return; }

    const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, maxResults);
    const videoIds: string[] = (playlistData?.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean);
    if (!videoIds.length) { res.json({ videos: [], dataSource: "youtube" }); return; }

    const [statsData, analyticsData] = await Promise.all([
      AuthController.fetchVideoStats(accessToken, videoIds),
      (async () => {
        try {
          const p = new URLSearchParams({ ids: `channel==${channelId}`, startDate, endDate, metrics: "views,estimatedMinutesWatched,averageViewDuration,impressionsClickThroughRate", dimensions: "video", sort: "-views", maxResults: String(maxResults) });
          const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${p}`, { headers: { Authorization: `Bearer ${accessToken}` } });
          return r.ok ? r.json() : null;
        } catch { return null; }
      })(),
    ]);

    const analyticsMap: Record<string, any> = {};
    for (const row of (analyticsData?.rows ?? [])) {
      const vid = row[0];
      if (vid) analyticsMap[vid] = {
        analyticsViews: Math.round(row[1] ?? 0),
        watchMinutes: Math.round(row[2] ?? 0),
        avgViewDuration: parseFloat(((row[3] ?? 0) / 60).toFixed(2)),
        ctr: parseFloat(((row[4] ?? 0) * 100).toFixed(2)),
      };
    }

    const videos = (statsData?.items ?? []).map((item: any) => {
      const an = analyticsMap[item.id] ?? null;
      const durationSec = parseDurationSec(item.contentDetails?.duration);
      return {
        id: item.id,
        title: item.snippet?.title ?? "Unknown",
        publishedAt: item.snippet?.publishedAt?.split("T")[0] ?? "",
        views: parseInt(item.statistics?.viewCount ?? "0"),
        likes: parseInt(item.statistics?.likeCount ?? "0"),
        comments: parseInt(item.statistics?.commentCount ?? "0"),
        thumbnail: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url,
        duration: item.contentDetails?.duration ?? null,
        durationSec,
        isShort: durationSec > 0 && durationSec <= 60,
        url: `https://youtube.com/watch?v=${item.id}`,
        ctr: an?.ctr ?? null,
        avgViewDuration: an?.avgViewDuration ?? null,
        watchMinutes: an?.watchMinutes ?? null,
      };
    });

    res.json({ videos, dataSource: "youtube" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardVideos");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
