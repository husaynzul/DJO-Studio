import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import { AuthController, decryptToken } from "../controllers/auth.controller";

const router: IRouter = Router();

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

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}

function today(): string {
  return new Date().toISOString().split("T")[0];
}

async function getAccessToken(user: typeof usersTable.$inferSelect): Promise<string | null> {
  // Refresh if token is expired or will expire within 5 minutes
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
    } catch { /* fall through */ }
  }

  if (!user.youtubeAccessToken) return null;
  try {
    return decryptToken(user.youtubeAccessToken);
  } catch {
    return null;
  }
}

router.get("/analytics/performance", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = period === "7d" ? 7 : period === "28d" ? 28 : period === "90d" ? 90 : 365;
    const startDate = daysAgo(days);
    const endDate = today();

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!(accessToken && channelId)) {
      res.json({ ctr: null, avgViewDuration: null, watchTimeHours: null, impressions: null, views: null, rpm: null, cpm: null, viewsSeries: [], topVideos: [], dataSource: "none", message: "Connect your YouTube channel to see real analytics" });
      return;
    }

    // impressions/CTR must be a SEPARATE query — including them with other metrics causes 400 on some channels.
    // Split into: (1) main engagement metrics, (2) impressions/CTR, (3) daily series, (4) top videos
    const [analyticsData, impressionsData, seriesData, videosData] = await Promise.all([
      AuthController.fetchYouTubeAnalytics(
        accessToken, channelId, startDate, endDate,
        "views,estimatedMinutesWatched,averageViewDuration"
      ),
      AuthController.fetchYouTubeAnalytics(
        accessToken, channelId, startDate, endDate,
        "impressions,impressionsClickThroughRate"
      ).catch(() => null),
      AuthController.fetchYouTubeAnalytics(
        accessToken, channelId, startDate, endDate,
        "views", "day"
      ),
      fetchTopVideos(accessToken, channelId, startDate, endDate),
    ]);

    const row = analyticsData?.rows?.[0];
    const views = Math.round(row?.[0] ?? 0);
    const watchMinutes = row?.[1] ?? 0;
    const avgViewDuration = row?.[2] ?? 0;
    const impRow = impressionsData?.rows?.[0];
    const impressions = Math.round(impRow?.[0] ?? 0);
    const ctr = impRow?.[1] ?? 0;

    const viewsSeries = (seriesData?.rows ?? []).map((r: any[]) => ({ date: r[0], value: Math.round(r[1] ?? 0) }));

    res.json({
      ctr: parseFloat((ctr * 100).toFixed(2)),
      avgViewDuration: parseFloat((avgViewDuration / 60).toFixed(2)),
      watchTimeHours: Math.round(watchMinutes / 60),
      impressions,
      views,
      rpm: null,
      cpm: null,
      viewsSeries,
      topVideos: videosData ?? [],
      dataSource: "youtube",
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsPerformance");
    res.status(500).json({ error: "Internal server error" });
  }
});

async function fetchTopVideos(accessToken: string, channelId: string, startDate: string, endDate: string) {
  try {
    // Step 1: Try Analytics API with video dimension for CTR/AVD/impressions per video
    const params = new URLSearchParams({
      ids: `channel==${channelId}`,
      startDate,
      endDate,
      metrics: "views,estimatedMinutesWatched,averageViewDuration,impressions,impressionsClickThroughRate",
      dimensions: "video",
      sort: "-views",
      maxResults: "25",
    });
    const analyticsRes = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const analyticsData = analyticsRes.ok ? await analyticsRes.json() : null;

    // Build analytics map: videoId → metrics
    const analyticsMap: Record<string, any> = {};
    let analyticsVideoIds: string[] = [];
    for (const row of (analyticsData?.rows ?? [])) {
      const vid = row[0];
      if (!vid) continue;
      analyticsVideoIds.push(vid);
      analyticsMap[vid] = {
        analyticsViews: Math.round(row[1] ?? 0),
        watchMinutes: Math.round(row[2] ?? 0),
        avgViewDuration: parseFloat(((row[3] ?? 0) / 60).toFixed(2)),
        avgViewDurationSecs: Math.round(row[3] ?? 0),
        impressions: Math.round(row[4] ?? 0),
        ctr: parseFloat(((row[5] ?? 0) * 100).toFixed(2)),
      };
    }

    // Step 2: If analytics has no rows, fall back to uploads playlist
    let videoIds = analyticsVideoIds;
    if (!videoIds.length) {
      try {
        const channelData = await AuthController.fetchYouTubeChannel(accessToken);
        const uploadsPlaylistId = channelData?.uploadsPlaylistId;
        if (uploadsPlaylistId) {
          const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 25);
          videoIds = (playlistData?.items ?? [])
            .map((i: any) => i.contentDetails?.videoId)
            .filter(Boolean);
        }
      } catch { /* ignore */ }
    }

    if (!videoIds.length) return [];

    // Step 3: Fetch Data API stats for all video IDs
    const statsData = await AuthController.fetchVideoStats(accessToken, videoIds);
    if (!statsData?.items) return [];

    return statsData.items.map((item: any) => {
      const an = analyticsMap[item.id] ?? {};
      const views = parseInt(item.statistics?.viewCount ?? "0");
      const likes = parseInt(item.statistics?.likeCount ?? "0");
      const comments = parseInt(item.statistics?.commentCount ?? "0");
      return {
        id: item.id,
        title: item.snippet?.title ?? "Unknown",
        publishedAt: item.snippet?.publishedAt?.split("T")[0] ?? "",
        views,
        likes,
        comments,
        thumbnail: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url,
        duration: item.contentDetails?.duration ?? null,
        url: `https://youtube.com/watch?v=${item.id}`,
        ctr: an.ctr ?? null,
        avgViewDuration: an.avgViewDuration ?? null,
        avgViewDurationSecs: an.avgViewDurationSecs ?? null,
        impressions: an.impressions ?? null,
        watchMinutes: an.watchMinutes ?? null,
      };
    });
  } catch (err) {
    console.error("[fetchTopVideos] error:", err);
    return [];
  }
}

router.get("/analytics/audience", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const endDate = today();
      const startDate = daysAgo(365);

      // Age/gender uses lifetime to overcome YouTube's privacy thresholds (USER_SPECIFIED issue)
      // Devices/geo use period-limited dates for recency
      const [ageGenderData, geoData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, "2010-01-01", endDate,
          "viewerPercentage", "ageGroup,gender"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, endDate,
          "views", "country"
        ).catch(() => null),
      ]);

      // Compute gender split from age+gender rows (raw percentages, no renormalization)
      let malePct = 0, femalePct = 0, otherPct = 0;
      for (const r of (ageGenderData?.rows ?? [])) {
        const gender = r[1] as string;
        const pct = parseFloat(r[2] ?? 0);
        if (gender === "MALE") malePct += pct;
        else if (gender === "FEMALE") femalePct += pct;
        else otherPct += pct;
      }

      // Aggregate age groups: sum viewerPercentage across genders per age range
      const AGE_LABELS: Record<string, string> = {
        "age13-17": "13–17", "age18-24": "18–24", "age25-34": "25–34",
        "age35-44": "35–44", "age45-54": "45–54", "age55-64": "55–64", "age65-": "65+",
      };
      const AGE_ORDER_AUD = ["13–17", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"];
      const ageMap: Record<string, number> = {};
      for (const label of AGE_ORDER_AUD) ageMap[label] = 0;
      for (const r of (ageGenderData?.rows ?? [])) {
        const age = AGE_LABELS[r[0] as string] ?? r[0];
        const pct = parseFloat(r[2] ?? 0);
        ageMap[age] = (ageMap[age] ?? 0) + pct;
      }

      // Device type query
      const [deviceData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(accessToken, channelId, startDate, endDate, "views", "deviceType").catch(() => null),
      ]);
      const deviceTotal = (deviceData?.rows ?? []).reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      const DEVICE_LABELS: Record<string, string> = {
        MOBILE: "Mobile", DESKTOP: "Computer", TABLET: "Tablet", TV: "TV",
        GAME_CONSOLE: "Game Console", UNKNOWN_PLATFORM: "Other",
      };

      const geoRows = geoData?.rows ?? [];
      const totalGeoViews = geoRows.reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      res.json({
        ageGroups: AGE_ORDER_AUD.map(range => ({
          range,
          percentage: parseFloat((ageMap[range] ?? 0).toFixed(1)),
        })),
        genderSplit: {
          male: parseFloat(malePct.toFixed(1)),
          female: parseFloat(femalePct.toFixed(1)),
          other: parseFloat(otherPct.toFixed(1)),
        },
        topCountries: geoRows.slice(0, 20).map((r: any[]) => ({
          countryCode: r[0],
          countryName: COUNTRY_NAMES[r[0]] ?? r[0],
          views: Math.round(r[1] ?? 0),
          percentage: totalGeoViews > 0 ? parseFloat(((r[1] / totalGeoViews) * 100).toFixed(1)) : 0,
        })),
        deviceTypes: (deviceData?.rows ?? []).map((r: any[]) => ({
          device: DEVICE_LABELS[r[0]] ?? r[0],
          views: Math.round(r[1] ?? 0),
          percentage: deviceTotal > 0 ? parseFloat(((r[1] / deviceTotal) * 100).toFixed(1)) : 0,
        })).sort((a: any, b: any) => b.views - a.views),
        returningViewersPct: null,
        newViewersPct: null,
        peakActivityHours: [],
        dataSource: "youtube",
      });
      return;
    }

    res.json({
      ageGroups: [],
      genderSplit: { male: null, female: null, other: null },
      topCountries: [],
      deviceTypes: [],
      returningViewersPct: null,
      newViewersPct: null,
      peakActivityHours: [],
      dataSource: "none",
      message: "Connect your YouTube channel to see audience data",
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

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const endDate = today();
      const startDate = daysAgo(28);

      // Must use insightTrafficSourceType dimension — without it the API returns channel totals, not source breakdown
      const trafficData = await AuthController.fetchYouTubeAnalyticsDimension(
        accessToken, channelId, startDate, endDate,
        "views,estimatedMinutesWatched", "insightTrafficSourceType"
      ).catch(() => null);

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

      const rows = trafficData?.rows ?? [];
      const total = rows.reduce((sum: number, r: any[]) => sum + (r[1] ?? 0), 0);
      res.json({
        sources: rows
          .map((r: any[]) => ({
            source: TRAFFIC_LABELS[r[0]] ?? r[0],
            rawSource: r[0],
            views: Math.round(r[1] ?? 0),
            watchMinutes: Math.round(r[2] ?? 0),
            percentage: total > 0 ? parseFloat(((r[1] / total) * 100).toFixed(1)) : 0,
          }))
          .filter((s: any) => s.views > 0)
          .sort((a: any, b: any) => b.views - a.views),
        total: Math.round(total),
        dataSource: "youtube",
      });
      return;
    }

    res.json({
      sources: [],
      total: 0,
      dataSource: "none",
      message: "Connect your YouTube channel to see traffic sources",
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
    const days = period === "7d" ? 7 : period === "28d" ? 28 : period === "90d" ? 90 : 365;

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!(accessToken && channelId)) {
      res.json({ likes: null, comments: null, shares: null, views: null, watchHours: null, engagementRate: null, likesSeries: [], dataSource: "none", message: "Connect your YouTube channel to see engagement data" });
      return;
    }

    const [engagementData, watchData] = await Promise.all([
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, daysAgo(days), today(), "views,likes,comments,shares,subscribersGained"),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, daysAgo(days), today(), "estimatedMinutesWatched,averageViewDuration"),
    ]);

    const r = engagementData?.rows?.[0];
    const w = watchData?.rows?.[0];
    const views = Math.round(r?.[0] ?? 0);
    const likes = Math.round(r?.[1] ?? 0);
    const comments = Math.round(r?.[2] ?? 0);
    const shares = Math.round(r?.[3] ?? 0);
    const subsGained = Math.round(r?.[4] ?? 0);
    const watchMinutes = w?.[0] ?? 0;
    const avgViewDuration = w?.[1] ?? 0;

    res.json({
      views,
      likes,
      comments,
      shares,
      subsGained,
      watchHours: Math.round(watchMinutes / 60),
      avgViewDuration: parseFloat((avgViewDuration / 60).toFixed(2)),
      engagementRate: views > 0 ? parseFloat(((likes + comments + shares) / views * 100).toFixed(2)) : 0,
      likesSeries: [],
      dataSource: "youtube",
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

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!(accessToken && channelId)) {
      res.json({ isMonetized: null, dataSource: "none", message: "Connect your YouTube channel to see monetization data" });
      return;
    }

    const SUB_THRESHOLD = 1000;
    const WATCH_HOURS_THRESHOLD = 4000;

    // Fetch channel info, total watch time, and revenue data in parallel
    const [channelData, watchData, revenueData] = await Promise.all([
      AuthController.fetchYouTubeChannel(accessToken).catch(() => null),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, daysAgo(365), today(), "estimatedMinutesWatched").catch(() => null),
      AuthController.fetchYouTubeAnalytics(accessToken, channelId, daysAgo(28), today(), "estimatedRevenue,estimatedAdRevenue,cpm").catch(() => null),
    ]);

    const subscribers = channelData?.subscriberCount ?? 0;
    const totalWatchMinutes365 = watchData?.rows?.[0]?.[0] ?? 0;

    // Compute long-form only watch hours (exclude Shorts ≤ 60s) for YPP eligibility
    let watchHours365 = Math.round(totalWatchMinutes365 / 60);
    let watchHoursNote = "Includes all content";
    try {
      const uploadsPlaylistId = channelData?.uploadsPlaylistId;
      if (uploadsPlaylistId) {
        const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 50);
        const allIds = (playlistData?.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean);
        if (allIds.length > 0) {
          const statsData = await AuthController.fetchVideoStats(accessToken, allIds);
          const longFormIds: string[] = (statsData?.items ?? [])
            .filter((item: any) => {
              const dur: string = item.contentDetails?.duration ?? "";
              const m = dur.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
              if (!m) return true;
              const totalSecs = parseInt(m[1] || "0") * 3600 + parseInt(m[2] || "0") * 60 + parseInt(m[3] || "0");
              return totalSecs > 60;
            })
            .map((item: any) => item.id);
          if (longFormIds.length > 0 && longFormIds.length < allIds.length) {
            const params = new URLSearchParams({
              ids: `channel==${channelId}`,
              startDate: daysAgo(365),
              endDate: today(),
              metrics: "estimatedMinutesWatched",
              filters: `video==${longFormIds.slice(0, 200).join(",")}`,
            });
            const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${params}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (r.ok) {
              const d = await r.json();
              const longFormMins = d?.rows?.[0]?.[0] ?? 0;
              watchHours365 = Math.round(longFormMins / 60);
              watchHoursNote = "Long-form only (Shorts excluded)";
            }
          } else if (longFormIds.length === allIds.length) {
            watchHoursNote = "All videos are long-form";
          } else if (longFormIds.length === 0) {
            watchHours365 = 0;
            watchHoursNote = "No long-form videos found";
          }
        }
      }
    } catch { /* fall back to total watch hours */ }

    const revenueRow = revenueData?.rows?.[0];
    const estimatedRevenue = revenueRow?.[0] ?? 0;
    const isMonetized = estimatedRevenue > 0;

    const subsRemaining = Math.max(0, SUB_THRESHOLD - subscribers);
    const watchHoursRemaining = Math.max(0, WATCH_HOURS_THRESHOLD - watchHours365);
    const subProgress = Math.min(100, parseFloat(((subscribers / SUB_THRESHOLD) * 100).toFixed(1)));
    const watchProgress = Math.min(100, parseFloat(((watchHours365 / WATCH_HOURS_THRESHOLD) * 100).toFixed(1)));
    const eligibilityMet = subscribers >= SUB_THRESHOLD && watchHours365 >= WATCH_HOURS_THRESHOLD;

    res.json({
      isMonetized,
      eligibilityMet,
      subscribers,
      subscribersNeeded: subsRemaining,
      subscriberProgress: subProgress,
      subThreshold: SUB_THRESHOLD,
      watchHours365,
      watchHoursNote,
      watchHoursNeeded: watchHoursRemaining,
      watchHoursProgress: watchProgress,
      watchHoursThreshold: WATCH_HOURS_THRESHOLD,
      estimatedRevenue: isMonetized ? parseFloat(estimatedRevenue.toFixed(2)) : null,
      estimatedAdRevenue: isMonetized ? parseFloat((revenueRow?.[1] ?? 0).toFixed(2)) : null,
      cpm: isMonetized ? parseFloat((revenueRow?.[2] ?? 0).toFixed(2)) : null,
      rpm: null,
      revenueSeries: [],
      dataSource: "youtube",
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

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      // Fetch playlist, stats, AND per-video analytics in parallel
      const channelData = await AuthController.fetchYouTubeChannel(accessToken);
      const uploadsPlaylistId = channelData?.uploadsPlaylistId;

      if (uploadsPlaylistId) {
        const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 25);
        if (playlistData?.items?.length) {
          const videoIds: string[] = playlistData.items
            .map((item: any) => item.contentDetails?.videoId)
            .filter(Boolean);

          // Fetch YouTube Data API stats AND Analytics API per-video data in parallel
          const [statsData, analyticsData] = await Promise.all([
            AuthController.fetchVideoStats(accessToken, videoIds),
            // Analytics API with video dimension: gets CTR, avgViewDuration, impressions per video
            (async () => {
              try {
                const params = new URLSearchParams({
                  ids: `channel==${channelId}`,
                  startDate: "2010-01-01",
                  endDate: today(),
                  metrics: "views,estimatedMinutesWatched,averageViewDuration,impressions,impressionsClickThroughRate",
                  dimensions: "video",
                  sort: "-views",
                  maxResults: "25",
                });
                const r = await fetch(
                  `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
                  { headers: { Authorization: `Bearer ${accessToken}` } }
                );
                if (!r.ok) return null;
                return r.json();
              } catch {
                return null;
              }
            })(),
          ]);

          // Build a map: videoId → analytics row
          const analyticsMap: Record<string, {
            analyticsViews: number;
            watchMinutes: number;
            avgViewDuration: number;
            impressions: number;
            ctr: number;
          }> = {};

          if (analyticsData?.rows) {
            for (const row of analyticsData.rows) {
              // row: [videoId, views, watchMinutes, avgViewDuration, impressions, ctr]
              const vid = row[0];
              if (vid) {
                analyticsMap[vid] = {
                  analyticsViews: Math.round(row[1] ?? 0),
                  watchMinutes: Math.round(row[2] ?? 0),
                  avgViewDuration: parseFloat(((row[3] ?? 0) / 60).toFixed(2)),
                  impressions: Math.round(row[4] ?? 0),
                  ctr: parseFloat(((row[5] ?? 0) * 100).toFixed(2)),
                };
              }
            }
          }

          if (statsData?.items) {
            const videos = statsData.items.map((item: any) => {
              const an = analyticsMap[item.id] ?? null;
              return {
                id: item.id,
                title: item.snippet?.title ?? "Unknown",
                publishedAt: item.snippet?.publishedAt?.split("T")[0] ?? "",
                views: parseInt(item.statistics?.viewCount ?? "0"),
                likes: parseInt(item.statistics?.likeCount ?? "0"),
                comments: parseInt(item.statistics?.commentCount ?? "0"),
                thumbnail: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url,
                duration: item.contentDetails?.duration ?? null,
                url: `https://youtube.com/watch?v=${item.id}`,
                // Analytics fields — null if not available
                ctr: an?.ctr ?? null,
                avgViewDuration: an?.avgViewDuration ?? null,
                impressions: an?.impressions ?? null,
                watchMinutes: an?.watchMinutes ?? null,
              };
            });
            res.json(videos);
            return;
          }
        }
      }
    }

    res.json([]);
  } catch (err) {
    req.log.error({ err }, "Error in getAnalyticsVideos");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Per-Video Analytics (YouTube Studio equivalent) ─────────────────────────
async function analyticsQuery(
  accessToken: string,
  channelId: string,
  videoId: string,
  metrics: string,
  dimensions?: string,
  sort?: string,
  maxResults?: number,
  startDate?: string,
  endDate?: string,
): Promise<any> {
  try {
    const params: Record<string, string> = {
      ids: `channel==${channelId}`,
      startDate: startDate ?? "2000-01-01",
      endDate: endDate ?? today(),
      metrics,
      filters: `video==${videoId}`,
    };
    if (dimensions) params.dimensions = dimensions;
    if (sort) params.sort = sort;
    if (maxResults) params.maxResults = String(maxResults);

    const r = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams(params)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!r.ok) return null;
    return r.json();
  } catch {
    return null;
  }
}

const TRAFFIC_SOURCE_LABELS: Record<string, string> = {
  "ADVERTISING": "Advertising",
  "BROWSE_FEATURES": "Browse features",
  "CAMPAIGN_CARD": "Campaign cards",
  "CHANNEL_PAGE": "Channel pages",
  "END_SCREEN": "End screens",
  "EXT_URL": "External",
  "HASHTAG_PAGES": "Hashtag pages",
  "NOTIFICATION": "Notifications",
  "NO_LINK_EMBEDDED": "Embedded players",
  "NO_LINK_OTHER": "Other",
  "PLAYLIST": "Playlists",
  "PROMOTED": "Promoted videos",
  "RELATED_VIDEO": "Suggested videos",
  "SHORTS": "Shorts feed",
  "SUBSCRIBER": "Subscriptions feed",
  "YT_SEARCH": "YouTube search",
  "YT_OTHER_PAGE": "Other YouTube features",
  "PRODUCT_PAGE": "YouTube Shopping",
};

const DEVICE_LABELS: Record<string, string> = {
  "DESKTOP": "Computer",
  "MOBILE": "Mobile",
  "TABLET": "Tablet",
  "TV": "TV",
  "GAME_CONSOLE": "Game console",
};

router.get("/analytics/video/:videoId", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const { videoId } = req.params;
    if (!videoId) { res.status(400).json({ error: "Missing videoId" }); return; }

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (!accessToken || !channelId) {
      res.status(401).json({ error: "YouTube account not connected" });
      return;
    }

    // Fire all queries in parallel
    const [
      videoInfo,
      overviewEngData,
      overviewReachData,
      seriesData,
      trafficData,
      deviceData,
      countryData,
      ageGenderData,
      retentionData,
    ] = await Promise.all([
      // 1. YouTube Data API v3 for video metadata
      AuthController.fetchVideoStats(accessToken, [videoId]),
      // 2a. Lifetime engagement metrics (averageViewPercentage incompatible with impressionsClickThroughRate — must be separate)
      analyticsQuery(
        accessToken, channelId, videoId,
        "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained",
      ),
      // 2b. Lifetime reach metrics (separate query required)
      analyticsQuery(
        accessToken, channelId, videoId,
        "impressions,impressionsClickThroughRate",
      ),
      // 3. Daily view series (last 365 days)
      analyticsQuery(
        accessToken, channelId, videoId,
        "views,estimatedMinutesWatched",
        "day",
        "day",
        undefined,
        daysAgo(365),
        today(),
      ),
      // 4. Traffic sources
      analyticsQuery(
        accessToken, channelId, videoId,
        "views",
        "insightTrafficSourceType",
        "-views",
        20,
      ),
      // 5. Device types
      analyticsQuery(
        accessToken, channelId, videoId,
        "views,estimatedMinutesWatched",
        "deviceType",
        "-views",
      ),
      // 6. Top countries
      analyticsQuery(
        accessToken, channelId, videoId,
        "views",
        "country",
        "-views",
        15,
      ),
      // 7. Age + gender demographics
      analyticsQuery(
        accessToken, channelId, videoId,
        "viewerPercentage",
        "ageGroup,gender",
      ),
      // 8. Audience retention curve — audienceWatchRatio by elapsedVideoTimeRatio
      analyticsQuery(
        accessToken, channelId, videoId,
        "audienceWatchRatio,relativeRetentionPerformance",
        "elapsedVideoTimeRatio",
        "elapsedVideoTimeRatio",
      ),
    ]);

    // Parse video metadata
    const item = videoInfo?.items?.[0];
    const metadata = item ? {
      id: item.id,
      title: item.snippet?.title ?? "",
      description: item.snippet?.description ?? "",
      publishedAt: item.snippet?.publishedAt ?? null,
      thumbnail: item.snippet?.thumbnails?.maxres?.url
        ?? item.snippet?.thumbnails?.high?.url
        ?? item.snippet?.thumbnails?.medium?.url ?? null,
      duration: item.contentDetails?.duration ?? null,
      views: parseInt(item.statistics?.viewCount ?? "0"),
      likes: parseInt(item.statistics?.likeCount ?? "0"),
      comments: parseInt(item.statistics?.commentCount ?? "0"),
      url: `https://youtube.com/watch?v=${item.id}`,
    } : null;

    // Parse overview metrics (lifetime) — two separate queries merged
    let overview: Record<string, number | null> = {
      views: null, watchMinutes: null, avgViewDuration: null,
      avgViewPercentage: null, likes: null, comments: null,
      shares: null, subscribersGained: null, impressions: null, ctr: null,
    };
    if (overviewEngData?.rows?.length) {
      const r = overviewEngData.rows[0];
      // columns: views[0], estimatedMinutesWatched[1], averageViewDuration[2], averageViewPercentage[3],
      //          likes[4], comments[5], shares[6], subscribersGained[7]
      overview = {
        ...overview,
        views: Math.round(r[0] ?? 0),
        watchMinutes: Math.round(r[1] ?? 0),
        watchHours: parseFloat(((r[1] ?? 0) / 60).toFixed(1)),
        avgViewDuration: parseFloat(((r[2] ?? 0) / 60).toFixed(2)),
        avgViewDurationSecs: Math.round(r[2] ?? 0),
        avgViewPercentage: parseFloat((r[3] ?? 0).toFixed(1)),
        likes: Math.round(r[4] ?? 0),
        comments: Math.round(r[5] ?? 0),
        shares: Math.round(r[6] ?? 0),
        subscribersGained: Math.round(r[7] ?? 0),
      };
    }
    if (overviewReachData?.rows?.length) {
      const r = overviewReachData.rows[0];
      // columns: impressions[0], impressionsClickThroughRate[1]
      overview.impressions = Math.round(r[0] ?? 0);
      overview.ctr = parseFloat(((r[1] ?? 0) * 100).toFixed(2));
    }

    // Parse view series
    const viewsSeries = (seriesData?.rows ?? []).map((r: any[]) => ({
      date: r[0],
      views: Math.round(r[1] ?? 0),
      watchMinutes: Math.round(r[2] ?? 0),
    }));

    // Parse traffic sources
    const totalTrafficViews = (trafficData?.rows ?? []).reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
    const trafficSources = (trafficData?.rows ?? [])
      .filter((r: any[]) => (r[1] ?? 0) > 0)
      .map((r: any[]) => ({
        source: TRAFFIC_SOURCE_LABELS[r[0]] ?? r[0],
        rawSource: r[0],
        views: Math.round(r[1] ?? 0),
        percent: totalTrafficViews > 0
          ? parseFloat(((r[1] / totalTrafficViews) * 100).toFixed(1))
          : 0,
      }))
      .sort((a: any, b: any) => b.views - a.views);

    // Parse device types
    const totalDeviceViews = (deviceData?.rows ?? []).reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
    const deviceTypes = (deviceData?.rows ?? [])
      .filter((r: any[]) => (r[1] ?? 0) > 0)
      .map((r: any[]) => ({
        device: DEVICE_LABELS[r[0]] ?? r[0],
        views: Math.round(r[1] ?? 0),
        watchMinutes: Math.round(r[2] ?? 0),
        percent: totalDeviceViews > 0
          ? parseFloat(((r[1] / totalDeviceViews) * 100).toFixed(1))
          : 0,
      }))
      .sort((a: any, b: any) => b.views - a.views);

    // Parse countries
    const totalCountryViews = (countryData?.rows ?? []).reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
    const topCountries = (countryData?.rows ?? [])
      .filter((r: any[]) => (r[1] ?? 0) > 0)
      .slice(0, 10)
      .map((r: any[]) => ({
        country: r[0],
        views: Math.round(r[1] ?? 0),
        percent: totalCountryViews > 0
          ? parseFloat(((r[1] / totalCountryViews) * 100).toFixed(1))
          : 0,
      }));

    // Parse age + gender
    const ageGroups: Record<string, { male: number; female: number; userSpec: number }> = {};
    let malePct = 0, femalePct = 0, userSpecPct = 0;

    for (const r of (ageGenderData?.rows ?? [])) {
      const age = r[0] as string;
      const gender = r[1] as string;
      const pct = parseFloat(r[2] ?? 0);
      if (!ageGroups[age]) ageGroups[age] = { male: 0, female: 0, userSpec: 0 };
      if (gender === "MALE") { ageGroups[age].male += pct; malePct += pct; }
      else if (gender === "FEMALE") { ageGroups[age].female += pct; femalePct += pct; }
      else { ageGroups[age].userSpec += pct; userSpecPct += pct; }
    }

    const totalGender = malePct + femalePct + userSpecPct || 1;
    const demographics = {
      gender: {
        male: parseFloat(((malePct / totalGender) * 100).toFixed(1)),
        female: parseFloat(((femalePct / totalGender) * 100).toFixed(1)),
        userSpecified: parseFloat(((userSpecPct / totalGender) * 100).toFixed(1)),
      },
      ageGroups: Object.entries(ageGroups)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([age, g]) => ({
          age: age.replace("age", "").replace("_", "–"),
          male: parseFloat(g.male.toFixed(1)),
          female: parseFloat(g.female.toFixed(1)),
          userSpec: parseFloat(g.userSpec.toFixed(1)),
          total: parseFloat((g.male + g.female + g.userSpec).toFixed(1)),
        })),
    };

    // Parse audience retention curve
    // rows: [elapsedVideoTimeRatio, audienceWatchRatio, relativeRetentionPerformance]
    // elapsedVideoTimeRatio: 0.0–1.0 (position in video)
    // audienceWatchRatio: 0.0–1.0 (fraction of viewers still watching)
    // relativeRetentionPerformance: how this compares to similar videos
    const retentionCurve = (retentionData?.rows ?? []).map((r: any[]) => ({
      position: parseFloat((parseFloat(r[0] ?? 0) * 100).toFixed(1)),      // 0–100 %
      retentionPct: parseFloat((parseFloat(r[1] ?? 0) * 100).toFixed(1)),  // 0–100 %
      relative: r[2] != null ? parseFloat(parseFloat(r[2]).toFixed(3)) : null,
    }));

    // Detect biggest drop-off points (drops > 3% between consecutive points)
    const dropPoints: { position: number; drop: number }[] = [];
    for (let i = 1; i < retentionCurve.length; i++) {
      const drop = retentionCurve[i - 1].retentionPct - retentionCurve[i].retentionPct;
      if (drop > 3) {
        dropPoints.push({ position: retentionCurve[i].position, drop: parseFloat(drop.toFixed(1)) });
      }
    }
    // Keep top 3 worst drops
    dropPoints.sort((a, b) => b.drop - a.drop);
    const topDropPoints = dropPoints.slice(0, 3);

    res.json({
      metadata,
      overview,
      viewsSeries,
      trafficSources,
      deviceTypes,
      topCountries,
      demographics,
      retentionCurve,
      topDropPoints,
    });
  } catch (err) {
    req.log.error({ err }, "Error in getVideoAnalytics");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
