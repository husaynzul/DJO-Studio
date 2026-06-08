import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import { AuthController, decryptToken } from "../controllers/auth.controller";

const router: IRouter = Router();

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}

function today(): string {
  return new Date().toISOString().split("T")[0];
}

function periodToDays(period: string): number {
  switch (period) {
    case "7d": return 7;
    case "28d": return 28;
    case "30d": return 30;
    case "60d": return 60;
    case "90d": return 90;
    case "365d": return 365;
    case "lifetime": return 3650;
    default: return 28;
  }
}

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
  try {
    return decryptToken(user.youtubeAccessToken);
  } catch {
    return null;
  }
}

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

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = periodToDays(period);
    const startDate = period === "lifetime" ? "2010-01-01" : daysAgo(days);
    const prevStartDate = daysAgo(days * 2);
    const prevEndDate = daysAgo(days + 1);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const [channelData, analyticsData, impressionsData, prevAnalyticsData, revenueData, seriesData, subSeriesData] = await Promise.all([
        AuthController.fetchYouTubeChannel(accessToken),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, today(),
          "views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost,likes,comments,shares"
        ),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, today(),
          "impressions,impressionsClickThroughRate"
        ).catch(() => null),
        period !== "lifetime" ? AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, prevStartDate, prevEndDate,
          "views,estimatedMinutesWatched"
        ).catch(() => null) : Promise.resolve(null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, today(),
          "estimatedRevenue,estimatedAdRevenue,cpm"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, today(), "views", "day"
        ),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, startDate, today(), "subscribersGained", "day"
        ),
      ]);

      const current = analyticsData?.rows?.[0];
      const prev = prevAnalyticsData?.rows?.[0];
      const rev = revenueData?.rows?.[0];
      const imp = impressionsData?.rows?.[0];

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

      const delta = (cur: number, prv: number) =>
        prv > 0 ? parseFloat((((cur - prv) / prv) * 100).toFixed(1)) : 0;

      const channelPerformanceSeries = seriesData?.rows
        ? seriesData.rows.map((r: any) => ({ date: String(r[0] ?? ""), value: r[1] ?? 0 }))
        : [];

      const subscriberSeries = subSeriesData?.rows
        ? subSeriesData.rows.map((r: any) => ({ date: String(r[0] ?? ""), value: r[1] ?? 0 }))
        : [];

      res.json({
        subscribers: channelData?.subscriberCount ?? null,
        subscribersDelta: null,
        views: (period === "lifetime" && Math.round(views) === 0 && (channelData?.viewCount ?? 0) > 0)
          ? (channelData!.viewCount as number)
          : Math.round(views),
        viewsDelta: period !== "lifetime" ? delta(views, prevViews) : null,
        watchTimeHours: Math.round(watchMinutes / 60),
        watchTimeDelta: period !== "lifetime" ? delta(watchMinutes, prevWatchMinutes) : null,
        estimatedRevenue: estimatedRevenue !== null ? parseFloat(estimatedRevenue.toFixed(2)) : null,
        revenueDelta: null,
        ctr: parseFloat((ctr * 100).toFixed(2)),
        ctrDelta: null,
        avgViewDuration: parseFloat((avgViewDuration / 60).toFixed(2)),
        impressions: Math.round(impressions),
        cpm: cpm !== null ? parseFloat(cpm.toFixed(2)) : null,
        subscribersGained: Math.round(subsGained),
        subscribersLost: Math.round(subsLost),
        netSubscribers: Math.round(subsGained - subsLost),
        likes: Math.round(likes),
        comments: Math.round(comments),
        shares: Math.round(shares),
        channelPerformanceSeries,
        subscriberSeries,
        channelId,
        channelName: channelData?.channelName ?? user.youtubeChannelName,
        channelThumbnail: channelData?.thumbnail ?? user.youtubeChannelThumbnail,
        videoCount: channelData?.videoCount ?? null,
        totalViews: channelData?.viewCount ?? null,
        period,
        dataSource: "youtube",
        apiErrors: null,
      });
      return;
    }

    res.json({
      subscribers: null, views: null, watchTimeHours: null,
      estimatedRevenue: null, ctr: null, avgViewDuration: null,
      impressions: null, channelPerformanceSeries: [], subscriberSeries: [],
      dataSource: "none", message: "Connect your YouTube channel to see real analytics",
    });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardStats");
    res.status(500).json({ error: "Internal server error", details: err?.message });
  }
});

router.get("/dashboard/realtime", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const [todayData, channelData] = await Promise.all([
        AuthController.fetchYouTubeAnalytics(accessToken, channelId, today(), today(), "views,estimatedMinutesWatched"),
        AuthController.fetchYouTubeChannel(accessToken),
      ]);

      const uploadsPlaylistId = channelData?.uploadsPlaylistId;
      let topVideos: any[] = [];
      if (uploadsPlaylistId) {
        const playlist = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 5);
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

      res.json({
        viewsToday: todayData?.rows?.[0]?.[0] ?? 0,
        watchMinutesToday: todayData?.rows?.[0]?.[1] ?? 0,
        topRealtimeVideos: topVideos,
        dataSource: "youtube",
      });
      return;
    }

    res.json({ viewsToday: null, watchMinutesToday: null, topRealtimeVideos: [], dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardRealtime");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/top-videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = periodToDays(period);
    const startDate = period === "lifetime" ? "2010-01-01" : daysAgo(days);

    const accessToken = await getAccessToken(user);

    if (accessToken && user.youtubeChannelId) {
      const params = new URLSearchParams({
        ids: `channel==${user.youtubeChannelId}`,
        startDate,
        endDate: today(),
        metrics: "views,estimatedMinutesWatched,averageViewDuration,impressions,impressionsClickThroughRate",
        dimensions: "video",
        sort: "-views",
        maxResults: "10",
      });
      const analyticsRes = await fetch(
        `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const analyticsData = analyticsRes.ok ? await analyticsRes.json() : null;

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
              impressions: Math.round(row[4] ?? 0),
              ctr: parseFloat(((row[5] ?? 0) * 100).toFixed(2)),
            };
          }
        }
      }

      let videoIds = analyticsVideoIds;
      if (!videoIds.length) {
        const channelData = await AuthController.fetchYouTubeChannel(accessToken);
        const uploadsPlaylistId = channelData?.uploadsPlaylistId;
        if (uploadsPlaylistId) {
          const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 10);
          videoIds = (playlistData?.items ?? []).map((i: any) => i.contentDetails?.videoId).filter(Boolean);
        }
      }

      if (videoIds.length) {
        const statsData = await AuthController.fetchVideoStats(accessToken, videoIds);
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
              ctr: an?.ctr ?? null,
              avgViewDuration: an?.avgViewDuration ?? null,
              impressions: an?.impressions ?? null,
              watchMinutes: an?.watchMinutes ?? null,
              url: `https://youtube.com/watch?v=${item.id}`,
            };
          });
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

router.get("/dashboard/channel", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);

    if (accessToken) {
      const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails,brandingSettings,status&mine=true`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) {
        const text = await response.text();
        res.status(response.status).json({ error: `YouTube API error: ${response.status}`, details: text });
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
          isLinked: channel.status?.isLinked,
          madeForKids: channel.status?.madeForKids,
          privacyStatus: channel.status?.privacyStatus,
          keywords: channel.brandingSettings?.channel?.keywords,
          defaultLanguage: channel.brandingSettings?.channel?.defaultLanguage,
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

router.get("/dashboard/traffic-sources", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = periodToDays(period);
    const startDate = period === "lifetime" ? "2010-01-01" : daysAgo(days);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const [trafficData, searchTermsData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, today(),
          "views,estimatedMinutesWatched", "insightTrafficSourceType"
        ).catch(() => null),
        // Search terms from YouTube Search traffic
        (async () => {
          try {
            const params = new URLSearchParams({
              ids: `channel==${channelId}`,
              startDate,
              endDate: today(),
              metrics: "views",
              dimensions: "insightTrafficSourceDetail",
              filters: "insightTrafficSourceType==YT_SEARCH",
              sort: "-views",
              maxResults: "25",
            });
            const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${params}`, {
              headers: { Authorization: `Bearer ${accessToken}` }
            });
            return r.ok ? r.json() : null;
          } catch { return null; }
        })(),
      ]);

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

      const searchTerms = (searchTermsData?.rows ?? []).map((r: any[]) => ({
        term: r[0],
        views: Math.round(r[1] ?? 0),
      }));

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
        searchTerms,
        total: Math.round(total),
        dataSource: "youtube",
      });
      return;
    }

    res.json({ sources: [], searchTerms: [], total: 0, dataSource: "none", message: "Connect YouTube to see traffic sources" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardTrafficSources");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/audience", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const period = (req.query.period as string) || "28d";
    const days = periodToDays(period);
    const startDate = period === "lifetime" ? "2010-01-01" : daysAgo(days);

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const [ageGenderData, countryData, deviceData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, "2010-01-01", today(),
          "viewerPercentage", "ageGroup,gender"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, today(),
          "views,estimatedMinutesWatched", "country"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, startDate, today(),
          "views,estimatedMinutesWatched", "deviceType"
        ).catch(() => null),
      ]);

      // Gender split
      let malePct = 0, femalePct = 0, otherPct = 0;
      for (const r of (ageGenderData?.rows ?? [])) {
        const gender = r[1] as string;
        const pct = parseFloat(r[2] ?? 0);
        if (gender === "MALE") malePct += pct;
        else if (gender === "FEMALE") femalePct += pct;
        else otherPct += pct;
      }
      const totalGender = malePct + femalePct + otherPct || 1;

      // Age groups per gender (for grouped bar chart)
      const AGE_LABELS: Record<string, string> = {
        "age13-17": "13–17", "age18-24": "18–24", "age25-34": "25–34",
        "age35-44": "35–44", "age45-54": "45–54", "age55-64": "55–64", "age65-": "65+",
      };
      const AGE_ORDER = ["13–17", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"];
      // Pre-populate all standard age groups with 0 so chart always shows every bar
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
        return {
          range,
          male: parseFloat(g.male.toFixed(1)),
          female: parseFloat(g.female.toFixed(1)),
          other: parseFloat(g.other.toFixed(1)),
          total: parseFloat((g.male + g.female + g.other).toFixed(1)),
        };
      });

      // Countries with names
      const countryRows = countryData?.rows ?? [];
      const totalCountryViews = countryRows.reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
      const topCountries = countryRows.slice(0, 50).map((r: any[]) => ({
        countryCode: r[0],
        countryName: COUNTRY_NAMES[r[0]] ?? r[0],
        views: Math.round(r[1] ?? 0),
        watchMinutes: Math.round(r[2] ?? 0),
        percentage: totalCountryViews > 0 ? parseFloat(((r[1] / totalCountryViews) * 100).toFixed(1)) : 0,
      }));

      // Device types
      const deviceRows = deviceData?.rows ?? [];
      const deviceTotal = deviceRows.reduce((s: number, r: any[]) => s + (r[1] ?? 0), 0);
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
        genderSplit: {
          male: parseFloat(malePct.toFixed(1)),
          female: parseFloat(femalePct.toFixed(1)),
          other: parseFloat(otherPct.toFixed(1)),
        },
        topCountries,
        deviceTypes,
        dataSource: "youtube",
      });
      return;
    }

    res.json({ ageGroups: [], genderSplit: { male: null, female: null, other: null }, topCountries: [], deviceTypes: [], dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardAudience");
    res.status(500).json({ error: "Internal server error" });
  }
});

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
      try {
        accessToken = decryptToken(user.youtubeAccessToken!);
        tokenValid = true;
      } catch {
        tokenValid = false;
      }
    }

    if (tokenValid && accessToken) {
      try {
        const tokenInfoRes = await fetch(`https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${accessToken}`);
        if (tokenInfoRes.ok) {
          const info = await tokenInfoRes.json() as any;
          grantedScopes = (info.scope ?? "").split(" ").filter(Boolean);
        }
      } catch {}

      try {
        const ytRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=id&mine=true", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        youtubeDataApiStatus = ytRes.ok ? "ok" : `error_${ytRes.status}`;
        if (!ytRes.ok) lastApiError = await ytRes.text();
      } catch (e: any) {
        youtubeDataApiStatus = `error: ${e.message}`;
      }

      if (user.youtubeChannelId) {
        try {
          const analyticsRes = await fetch(
            `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==${user.youtubeChannelId}&startDate=${daysAgo(7)}&endDate=${today()}&metrics=views`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          youtubeAnalyticsApiStatus = analyticsRes.ok ? "ok" : `error_${analyticsRes.status}`;
          if (!analyticsRes.ok && !lastApiError) lastApiError = await analyticsRes.text();
        } catch (e: any) {
          youtubeAnalyticsApiStatus = `error: ${e.message}`;
        }
      }
    }

    const requiredScopes = [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
      "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
    ];

    res.json({
      oauthStatus: hasAccessToken ? (tokenValid ? "valid" : "invalid") : "not_connected",
      hasAccessToken, hasRefreshToken, tokenValid,
      channelId: user.youtubeChannelId ?? null,
      channelName: user.youtubeChannelName ?? null,
      hasChannelLinked: hasChannelId,
      grantedScopes, requiredScopes,
      missingScopes: requiredScopes.filter(s => !grantedScopes.includes(s)),
      youtubeDataApiStatus, youtubeAnalyticsApiStatus, lastApiError,
      userId: user.id, userEmail: user.email,
      lastLogin: user.lastLogin,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardDiagnostics");
    res.status(500).json({ error: "Internal server error" });
  }
});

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
      const [analyticsData, impressionsData] = await Promise.all([
        AuthController.fetchYouTubeAnalytics(
          accessToken, user.youtubeChannelId, daysAgo(28), today(),
          "views,estimatedMinutesWatched,averageViewDuration"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, user.youtubeChannelId, daysAgo(28), today(),
          "impressions,impressionsClickThroughRate"
        ).catch(() => null),
      ]);

      const row = analyticsData?.rows?.[0];
      const impRow = impressionsData?.rows?.[0];
      if (row) {
        const [, , avgDuration] = row;
        const ctr = impRow?.[1] ?? 0;
        const avgDurationMin = (avgDuration ?? 0) / 60;
        const ctrPct = (ctr ?? 0) * 100;

        if (ctrPct < 3) {
          insights.push({ id: 1, type: "warning", message: `Your CTR is ${ctrPct.toFixed(1)}% — below average. Consider testing more eye-catching thumbnails and titles.` });
        } else if (ctrPct > 7) {
          insights.push({ id: 1, type: "opportunity", message: `Excellent CTR of ${ctrPct.toFixed(1)}%! Your thumbnails and titles are resonating. Keep this style consistent.` });
        } else {
          insights.push({ id: 1, type: "tip", message: `Your CTR is ${ctrPct.toFixed(1)}%. YouTube average is 4–5%. A/B test thumbnail styles to push this higher.` });
        }

        if (avgDurationMin < 3) {
          insights.push({ id: 2, type: "warning", message: `Average view duration is ${avgDurationMin.toFixed(1)} min — viewers drop off early. Open with a stronger hook in the first 30 seconds.` });
        } else {
          insights.push({ id: 2, type: "tip", message: `Average view duration: ${avgDurationMin.toFixed(1)} min. Strong retention. Consider adding chapters to boost further watch time.` });
        }
      }
    }

    if (!insights.length) {
      insights.push({ id: 1, type: "info", message: "Not enough data to generate insights yet. Keep publishing and check back soon." });
    }

    res.json(insights);
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardAiInsights");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/performance-series", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const metric = (req.query.metric as string) || "views";
    const period = (req.query.period as string) || "28d";
    const days = periodToDays(period);
    const startDate = period === "lifetime" ? "2010-01-01" : daysAgo(days);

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
      impressions: "impressions",
      ctr: "impressionsClickThroughRate",
    };

    const ytMetric = METRIC_MAP[metric] ?? "views";
    let data: any = null;

    if (ytMetric === "impressions" || ytMetric === "impressionsClickThroughRate") {
      data = await AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, today(), ytMetric, "day").catch(() => null);
    } else {
      data = await AuthController.fetchYouTubeAnalytics(accessToken, channelId, startDate, today(), ytMetric, "day").catch(() => null);
    }

    const series = (data?.rows ?? []).map((r: any[]) => ({ date: r[0], value: r[1] ?? 0 }));
    res.json({ series, dataSource: "youtube" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardPerformanceSeries");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const maxResults = parseInt((req.query.maxResults as string) || "20", 10);
    const period = (req.query.period as string) || "lifetime";
    const startDate = period === "lifetime" ? "2010-01-01" : daysAgo(periodToDays(period));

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
          const params = new URLSearchParams({
            ids: `channel==${channelId}`, startDate, endDate: today(),
            metrics: "views,estimatedMinutesWatched,averageViewDuration,impressions,impressionsClickThroughRate",
            dimensions: "video", sort: "-views", maxResults: String(maxResults),
          });
          const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${params}`, { headers: { Authorization: `Bearer ${accessToken}` } });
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
        impressions: Math.round(row[4] ?? 0),
        ctr: parseFloat(((row[5] ?? 0) * 100).toFixed(2)),
      };
    }

    const videos = (statsData?.items ?? []).map((item: any) => {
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
        ctr: an?.ctr ?? null,
        avgViewDuration: an?.avgViewDuration ?? null,
        impressions: an?.impressions ?? null,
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
