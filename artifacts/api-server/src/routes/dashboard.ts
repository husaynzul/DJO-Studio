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

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      // impressions/CTR must be a separate query — combining with other metrics causes 400 on some channels
      const [channelData, analyticsData, impressionsData, prevAnalyticsData, revenueData, seriesData, subSeriesData] = await Promise.all([
        AuthController.fetchYouTubeChannel(accessToken),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, daysAgo(28), today(),
          "views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost,likes,comments,shares"
        ),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, daysAgo(28), today(),
          "impressions,impressionsClickThroughRate"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, daysAgo(56), daysAgo(29),
          "views,estimatedMinutesWatched"
        ),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, daysAgo(28), today(),
          "estimatedRevenue,estimatedAdRevenue,cpm"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, daysAgo(60), today(), "views", "day"
        ),
        AuthController.fetchYouTubeAnalytics(
          accessToken, channelId, daysAgo(60), today(), "subscribersGained", "day"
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
        views: Math.round(views),
        viewsDelta: delta(views, prevViews),
        watchTimeHours: Math.round(watchMinutes / 60),
        watchTimeDelta: delta(watchMinutes, prevWatchMinutes),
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
        dataSource: "youtube",
        apiErrors: null,
      });
      return;
    }

    res.json({
      subscribers: null,
      views: null,
      watchTimeHours: null,
      estimatedRevenue: null,
      ctr: null,
      avgViewDuration: null,
      impressions: null,
      channelPerformanceSeries: [],
      subscriberSeries: [],
      dataSource: "none",
      message: "Connect your YouTube channel to see real analytics",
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

    const accessToken = await getAccessToken(user);

    if (accessToken && user.youtubeChannelId) {
      const channelData = await AuthController.fetchYouTubeChannel(accessToken);
      const uploadsPlaylistId = channelData?.uploadsPlaylistId;

      if (uploadsPlaylistId) {
        const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, 10);
        if (playlistData?.items?.length) {
          const videoIds: string[] = playlistData.items
            .map((item: any) => item.contentDetails?.videoId)
            .filter(Boolean);

          // Fetch Data API stats AND per-video Analytics (with video dimension for real CTR/AVD)
          const [statsData, analyticsData] = await Promise.all([
            AuthController.fetchVideoStats(accessToken, videoIds),
            (async () => {
              try {
                const params = new URLSearchParams({
                  ids: `channel==${user.youtubeChannelId}`,
                  startDate: daysAgo(365),
                  endDate: today(),
                  metrics: "views,estimatedMinutesWatched,averageViewDuration,impressions,impressionsClickThroughRate",
                  dimensions: "video",
                  sort: "-views",
                  maxResults: "10",
                });
                const r = await fetch(
                  `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
                  { headers: { Authorization: `Bearer ${accessToken}` } }
                );
                return r.ok ? r.json() : null;
              } catch { return null; }
            })(),
          ]);

          // Build per-video analytics map: videoId → { ctr, avgViewDuration, impressions, watchMinutes }
          const analyticsMap: Record<string, any> = {};
          if (analyticsData?.rows) {
            for (const row of analyticsData.rows) {
              const vid = row[0];
              if (vid) analyticsMap[vid] = {
                analyticsViews: Math.round(row[1] ?? 0),
                watchMinutes: Math.round(row[2] ?? 0),
                avgViewDuration: parseFloat(((row[3] ?? 0) / 60).toFixed(2)),
                impressions: Math.round(row[4] ?? 0),
                ctr: parseFloat(((row[5] ?? 0) * 100).toFixed(2)),
              };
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
                viewsDelta: null,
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

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const trafficData = await AuthController.fetchYouTubeAnalyticsDimension(
        accessToken, channelId, daysAgo(28), today(),
        "views,estimatedMinutesWatched", "insightTrafficSourceType"
      );

      if (trafficData?.rows) {
        const total = trafficData.rows.reduce((sum: number, r: any[]) => sum + (r[1] ?? 0), 0);
        res.json({
          sources: trafficData.rows.map((r: any[]) => ({
            source: r[0],
            views: Math.round(r[1] ?? 0),
            watchMinutes: Math.round(r[2] ?? 0),
            percentage: total > 0 ? parseFloat(((r[1] / total) * 100).toFixed(1)) : 0,
          })),
          dataSource: "youtube",
        });
        return;
      }
    }

    res.json({ sources: [], dataSource: "none", message: "Connect YouTube to see traffic sources" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardTrafficSources");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/audience", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    if (accessToken && channelId) {
      const [ageGenderData, countryData, deviceData] = await Promise.all([
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, daysAgo(28), today(),
          "viewerPercentage", "ageGroup,gender"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, daysAgo(28), today(),
          "views,estimatedMinutesWatched", "country"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalyticsDimension(
          accessToken, channelId, daysAgo(28), today(),
          "views,estimatedMinutesWatched", "deviceType"
        ).catch(() => null),
      ]);

      res.json({
        ageGroups: ageGenderData?.rows
          ? ageGenderData.rows.map((r: any[]) => ({ ageGroup: r[0], gender: r[1], viewerPercentage: parseFloat((r[2] ?? 0).toFixed(1)) }))
          : [],
        topCountries: countryData?.rows
          ? countryData.rows.slice(0, 15).map((r: any[]) => ({ country: r[0], views: Math.round(r[1] ?? 0), watchMinutes: Math.round(r[2] ?? 0) }))
          : [],
        deviceTypes: deviceData?.rows
          ? deviceData.rows.map((r: any[]) => ({ device: r[0], views: Math.round(r[1] ?? 0), watchMinutes: Math.round(r[2] ?? 0) }))
          : [],
        dataSource: "youtube",
      });
      return;
    }

    res.json({ ageGroups: [], topCountries: [], deviceTypes: [], dataSource: "none" });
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
      hasAccessToken,
      hasRefreshToken,
      tokenValid,
      channelId: user.youtubeChannelId ?? null,
      channelName: user.youtubeChannelName ?? null,
      hasChannelLinked: hasChannelId,
      grantedScopes,
      requiredScopes,
      missingScopes: requiredScopes.filter(s => !grantedScopes.includes(s)),
      youtubeDataApiStatus,
      youtubeAnalyticsApiStatus,
      lastApiError,
      userId: user.id,
      userEmail: user.email,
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
      res.json([{
        id: 1, type: "info",
        message: "Sign in with Google to connect your YouTube channel and unlock AI-powered insights.",
      }]);
      return;
    }

    const accessToken = await getAccessToken(user);
    const insights: any[] = [];

    if (accessToken && user.youtubeChannelId) {
      const [analyticsData, impressionsData, channelData] = await Promise.all([
        AuthController.fetchYouTubeAnalytics(
          accessToken, user.youtubeChannelId, daysAgo(28), today(),
          "views,estimatedMinutesWatched,averageViewDuration"
        ).catch(() => null),
        AuthController.fetchYouTubeAnalytics(
          accessToken, user.youtubeChannelId, daysAgo(28), today(),
          "impressions,impressionsClickThroughRate"
        ).catch(() => null),
        AuthController.fetchYouTubeChannel(accessToken),
      ]);

      const row = analyticsData?.rows?.[0];
      const impRow = impressionsData?.rows?.[0];
      if (row) {
        const [views, watchMinutes, avgDuration] = row;
        const impressions = impRow?.[0] ?? 0;
        const ctr = impRow?.[1] ?? 0;
        const avgDurationMin = (avgDuration ?? 0) / 60;
        const ctrPct = (ctr ?? 0) * 100;

        if (ctrPct < 3) {
          insights.push({ id: 1, type: "warning", message: `Your CTR is ${ctrPct.toFixed(1)}% — below average. Consider testing more eye-catching thumbnails and titles to improve click-through rate.` });
        } else if (ctrPct > 7) {
          insights.push({ id: 1, type: "opportunity", message: `Excellent CTR of ${ctrPct.toFixed(1)}%! Your thumbnails and titles are resonating. Keep this style consistent across new uploads.` });
        } else {
          insights.push({ id: 1, type: "tip", message: `Your CTR is ${ctrPct.toFixed(1)}%. The YouTube average is 4–5%. A/B test different thumbnail styles to push this higher.` });
        }

        if (avgDurationMin < 3) {
          insights.push({ id: 2, type: "warning", message: `Average view duration is ${avgDurationMin.toFixed(1)} min — viewers are dropping off early. Open with a stronger hook in the first 30 seconds.` });
        } else {
          insights.push({ id: 2, type: "tip", message: `Average view duration: ${avgDurationMin.toFixed(1)} min. Strong retention. Consider adding chapters to boost further watch time.` });
        }

        if (impressions > 10000 && views < impressions * 0.03) {
          insights.push({ id: 3, type: "opportunity", message: `You have ${Math.round(impressions).toLocaleString()} impressions but only ${Math.round(views).toLocaleString()} views. Fixing CTR alone could unlock thousands of additional views.` });
        }

        insights.push({ id: 4, type: "tip", message: `Upload consistency matters. Channels that post 2–3× per week see 40% faster subscriber growth than those posting less.` });
        insights.push({ id: 5, type: "opportunity", message: `Based on your watch time of ${Math.round(watchMinutes / 60).toLocaleString()} hours, YouTube is already distributing your content. Optimize descriptions with searchable keywords to further increase discovery.` });
      } else {
        insights.push({ id: 1, type: "tip", message: `Channel "${user.youtubeChannelName}" is connected. Upload videos and return in 24-48 hours for AI-driven analytics insights.` });
      }
    }

    if (insights.length === 0) {
      insights.push({ id: 1, type: "info", message: "Connect your YouTube channel to unlock AI-powered insights based on your real channel data." });
    }

    res.json(insights);
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardAiInsights");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/videos", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const maxResults = parseInt((req.query.maxResults as string) || "20");
    const accessToken = await getAccessToken(user);

    if (accessToken && user.youtubeChannelId) {
      const channelData = await AuthController.fetchYouTubeChannel(accessToken);
      const uploadsPlaylistId = channelData?.uploadsPlaylistId;

      if (uploadsPlaylistId) {
        const playlistData = await AuthController.fetchYouTubeVideos(accessToken, uploadsPlaylistId, Math.min(maxResults, 50));
        if (playlistData?.items?.length) {
          const videoIds = playlistData.items.map((item: any) => item.contentDetails?.videoId).filter(Boolean);
          const statsData = await AuthController.fetchVideoStats(accessToken, videoIds);

          if (statsData?.items) {
            const videos = statsData.items.map((item: any) => ({
              id: item.id,
              title: item.snippet?.title ?? "Unknown",
              publishedAt: item.snippet?.publishedAt ?? null,
              views: parseInt(item.statistics?.viewCount ?? "0"),
              likes: parseInt(item.statistics?.likeCount ?? "0"),
              comments: parseInt(item.statistics?.commentCount ?? "0"),
              thumbnail: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url,
              duration: item.contentDetails?.duration ?? null,
              url: `https://youtube.com/watch?v=${item.id}`,
              description: item.snippet?.description?.slice(0, 200) ?? "",
            }));
            res.json({ videos, total: statsData.items.length, dataSource: "youtube" });
            return;
          }
        }
      }
    }

    res.json({ videos: [], total: 0, dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getDashboardVideos");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/dashboard/performance-series", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const metric = (req.query.metric as string) || "views";
    const period = (req.query.period as string) || "28d";
    const days = period === "7d" ? 7 : period === "28d" ? 28 : period === "90d" ? 90 : 365;
    const accessToken = await getAccessToken(user);
    const channelId = user.youtubeChannelId;

    const validMetrics: Record<string, string> = {
      views: "views",
      watchTime: "estimatedMinutesWatched",
      subscribers: "subscribersGained",
      impressions: "impressions",
      ctr: "impressionsClickThroughRate",
    };

    const ytMetric = validMetrics[metric] || "views";

    if (accessToken && channelId) {
      const seriesData = await AuthController.fetchYouTubeAnalytics(
        accessToken, channelId, daysAgo(days), today(), ytMetric, "day"
      );

      const series = seriesData?.rows
        ? seriesData.rows.map((r: any) => ({ date: String(r[0] ?? ""), value: r[1] ?? 0 }))
        : [];

      res.json({ series, metric, period, dataSource: "youtube" });
      return;
    }

    res.json({ series: [], metric, period, dataSource: "none" });
  } catch (err: any) {
    req.log.error({ err }, "Error in getPerformanceSeries");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
