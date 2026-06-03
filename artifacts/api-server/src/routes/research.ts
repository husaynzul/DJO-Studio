import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, competitorsTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import { AddCompetitorBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/research/competitors", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const competitors = await db
      .select()
      .from(competitorsTable)
      .where(eq(competitorsTable.userId, user.id));

    res.json(competitors.map(c => ({
      id: c.id,
      channelId: c.channelId,
      channelName: c.channelName,
      channelThumbnail: c.channelThumbnail,
      subscriberCount: c.subscriberCount,
      uploadFrequency: c.uploadFrequency,
      topTopic: c.topTopic,
      createdAt: c.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error({ err }, "Error in getCompetitors");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/research/competitors", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = AddCompetitorBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [competitor] = await db
      .insert(competitorsTable)
      .values({
        userId: user.id,
        channelId: parsed.data.channelId,
        channelName: parsed.data.channelName || parsed.data.channelId,
        subscriberCount: Math.floor(50000 + Math.random() * 500000),
        uploadFrequency: "2-3 times/week",
        topTopic: "YouTube Growth",
      })
      .returning();

    res.status(201).json({
      id: competitor.id,
      channelId: competitor.channelId,
      channelName: competitor.channelName,
      channelThumbnail: competitor.channelThumbnail,
      subscriberCount: competitor.subscriberCount,
      uploadFrequency: competitor.uploadFrequency,
      topTopic: competitor.topTopic,
      createdAt: competitor.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error in addCompetitor");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/research/trending", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    res.json([
      { id: 1, topic: "AI Tools for Content Creators", score: 98, views: 12400000, growth: 340, category: "Technology" },
      { id: 2, topic: "YouTube Algorithm Changes 2025", score: 94, views: 8700000, growth: 220, category: "YouTube" },
      { id: 3, topic: "Faceless YouTube Channels", score: 91, views: 6200000, growth: 180, category: "Business" },
      { id: 4, topic: "AI Video Generation", score: 89, views: 9800000, growth: 450, category: "Technology" },
      { id: 5, topic: "YouTube Shorts vs Long Videos", score: 85, views: 5100000, growth: 120, category: "Strategy" },
      { id: 6, topic: "How to Monetize Without 1000 Subscribers", score: 82, views: 4300000, growth: 95, category: "Monetization" },
      { id: 7, topic: "Thumbnail Design Tips 2025", score: 78, views: 3200000, growth: 75, category: "Design" },
      { id: 8, topic: "ChatGPT for Video Scripts", score: 76, views: 7800000, growth: 280, category: "AI" },
    ]);
  } catch (err) {
    req.log.error({ err }, "Error in getTrendingTopics");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/research/keywords", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const query = req.query.query as string;
    if (!query) { res.status(400).json({ error: "query parameter is required" }); return; }

    const lq = query.toLowerCase();
    res.json([
      { keyword: query, searchVolume: Math.floor(10000 + Math.random() * 90000), competition: "medium" as const, relatedKeywords: [`${lq} tutorial`, `${lq} tips`, `${lq} for beginners`, `best ${lq}`] },
      { keyword: `${query} tutorial`, searchVolume: Math.floor(5000 + Math.random() * 40000), competition: "low" as const, relatedKeywords: [`${lq} guide`, `learn ${lq}`, `${lq} step by step`] },
      { keyword: `best ${query}`, searchVolume: Math.floor(3000 + Math.random() * 30000), competition: "high" as const, relatedKeywords: [`top ${lq}`, `${lq} comparison`, `${lq} review`] },
      { keyword: `${query} for beginners`, searchVolume: Math.floor(8000 + Math.random() * 50000), competition: "low" as const, relatedKeywords: [`${lq} basics`, `${lq} starter guide`, `${lq} 101`] },
      { keyword: `${query} 2025`, searchVolume: Math.floor(12000 + Math.random() * 60000), competition: "low" as const, relatedKeywords: [`${lq} tips 2025`, `${lq} strategy 2025`] },
      { keyword: `how to ${query}`, searchVolume: Math.floor(20000 + Math.random() * 80000), competition: "medium" as const, relatedKeywords: [`how to use ${lq}`, `${lq} how it works`] },
      { keyword: `${query} tips`, searchVolume: Math.floor(6000 + Math.random() * 35000), competition: "medium" as const, relatedKeywords: [`${lq} tricks`, `${lq} hacks`, `${lq} secrets`] },
    ]);
  } catch (err) {
    req.log.error({ err }, "Error in getKeywords");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
