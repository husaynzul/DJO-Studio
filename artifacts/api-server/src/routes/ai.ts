import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, videoIdeasTable, generatedThumbnailsTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import {
  GenerateIdeasBody,
  AnalyzeScriptBody,
  GenerateThumbnailBody,
  SeoOptimizeBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/ai/analyze-channel", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    res.json({
      summary: "Your channel shows strong growth momentum with a healthy CTR above industry average. However, there are clear opportunities in hook optimization and mid-video retention that could significantly boost your watch time and subscriber conversion rate.",
      bestVideo: { id: "v6", title: "YouTube Algorithm Secrets 2025", views: 245000, ctr: 7.1, avgViewDuration: 7.2 },
      worstVideo: { id: "v2", title: "YouTube Paid to Explained", views: 82000, ctr: 6.33, avgViewDuration: 6.2 },
      weakHooks: [
        "Your hooks average 45 seconds — best practice is under 30 seconds",
        "3 of your last 5 videos start with a question instead of a strong statement",
        "Thumbnail text and hook message are misaligned in 40% of recent uploads",
      ],
      retentionDrops: [
        "Consistent drop at 2:30 mark across all videos — likely intro being too long",
        "40% audience leaves before reaching your call-to-action",
        "Videos over 15 minutes show 60% faster audience dropoff",
      ],
      thumbnailWeaknesses: [
        "Thumbnails lack contrasting colors — dark backgrounds blend with YouTube UI",
        "Face expression is neutral — high-CTR thumbnails use surprised/excited expressions",
        "Text size is too small for mobile viewing (60% of your audience is mobile)",
      ],
      opportunities: [
        "Trending topic: AI tools for creators — 3 competitor videos this week with low competition",
        "Keyword gap: 'YouTube analytics explained 2025' has 40K monthly searches, zero competition",
        "Posting on Tuesday 6PM consistently vs random posting could increase CTR by 15%",
        "Your audience is most active 6-10PM — all recent uploads were at 2PM",
      ],
      overallScore: 72,
    });
  } catch (err) {
    req.log.error({ err }, "Error in analyzeChannel");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/ai/generate-ideas", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = GenerateIdeasBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const { topic } = parsed.data;
    const count = parsed.data.count || 10;

    const ideas = [
      { title: `${topic}: The Complete 2025 Guide`, hook: "What if you could master this in 30 days?", rationale: "High search demand, low competition", estimatedViews: 45000, difficulty: "easy" as const },
      { title: `I Tried ${topic} for 30 Days — Here's What Happened`, hook: "This experiment changed everything I thought I knew", rationale: "Story-driven, highly shareable", estimatedViews: 82000, difficulty: "medium" as const },
      { title: `${topic} Mistakes That Are Killing Your Growth`, hook: "You're probably making mistake #3 right now", rationale: "Pain-point hook, very high retention", estimatedViews: 120000, difficulty: "easy" as const },
      { title: `The ${topic} Strategy Nobody Talks About`, hook: "99% of creators are doing this wrong", rationale: "Curiosity gap drives clicks", estimatedViews: 95000, difficulty: "medium" as const },
      { title: `How Top Creators Use ${topic} to Get Millions of Views`, hook: "I analyzed 100 viral videos and found the pattern", rationale: "Data-driven, high authority", estimatedViews: 180000, difficulty: "hard" as const },
      { title: `${topic} vs Traditional Method: Which Actually Works?`, hook: "The results surprised even me", rationale: "Comparison content always performs well", estimatedViews: 67000, difficulty: "medium" as const },
      { title: `${topic} for Beginners: Start Here`, hook: "If you're just starting out, this is the only video you need", rationale: "Evergreen, steady long-term traffic", estimatedViews: 38000, difficulty: "easy" as const },
      { title: `Advanced ${topic} Techniques for 2025`, hook: "These strategies only work if you've mastered the basics", rationale: "Targets experienced creators willing to invest time", estimatedViews: 52000, difficulty: "hard" as const },
      { title: `${topic} Case Study: From 0 to 100K`, hook: "Here's the exact blueprint I used", rationale: "Case studies build trust and credibility", estimatedViews: 145000, difficulty: "medium" as const },
      { title: `Is ${topic} Dead in 2025?`, hook: "The truth might shock you", rationale: "Controversial title drives clicks", estimatedViews: 220000, difficulty: "easy" as const },
    ].slice(0, count);

    // Save ideas to DB
    const savedIdeas = await db
      .insert(videoIdeasTable)
      .values(ideas.map(i => ({
        userId: user.id,
        title: i.title,
        hook: i.hook,
        rationale: i.rationale,
        estimatedViews: i.estimatedViews,
        difficulty: i.difficulty,
        isSaved: false,
      })))
      .returning();

    res.json(savedIdeas.map(i => ({
      id: i.id,
      title: i.title,
      hook: i.hook,
      rationale: i.rationale,
      estimatedViews: i.estimatedViews,
      difficulty: i.difficulty,
      isSaved: i.isSaved,
      createdAt: i.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error({ err }, "Error in generateIdeas");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/ai/ideas", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const ideas = await db
      .select()
      .from(videoIdeasTable)
      .where(eq(videoIdeasTable.userId, user.id));

    res.json(ideas.map(i => ({
      id: i.id,
      title: i.title,
      hook: i.hook,
      rationale: i.rationale,
      estimatedViews: i.estimatedViews,
      difficulty: i.difficulty,
      isSaved: i.isSaved,
      createdAt: i.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error({ err }, "Error in getSavedIdeas");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/ai/analyze-script", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = AnalyzeScriptBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    // Simulate AI analysis
    const wordCount = parsed.data.content.trim().split(/\s+/).length;
    const hookScore = Math.floor(65 + Math.random() * 30);
    const retentionScore = Math.floor(60 + Math.random() * 35);
    const storyFlowScore = Math.floor(70 + Math.random() * 25);
    const overallScore = Math.floor((hookScore + retentionScore + storyFlowScore) / 3);

    res.json({
      hookScore,
      retentionScore,
      storyFlowScore,
      overallScore,
      hookFeedback: hookScore > 80
        ? "Strong hook! The opening line creates immediate curiosity and urgency."
        : "Your hook takes too long to get to the point. The first 30 seconds are critical — viewers decide in 15 seconds whether to continue.",
      retentionFeedback: retentionScore > 80
        ? "Excellent pacing throughout. Retention hooks are well-placed."
        : "Add retention hooks every 60-90 seconds. Pattern interrupts (questions, surprising statements, visual changes) dramatically improve watch time.",
      improvements: [
        "Move your core promise to the first 15 seconds",
        "Add 3 retention hooks in the middle section",
        "Shorten your intro by 40% — get to the value faster",
        "End each section with a mini cliffhanger to the next",
        "Your call-to-action is buried — move it to the 80% mark",
      ],
      strengths: [
        "Clear structure and logical flow",
        "Strong data and examples",
        `Good length for your niche (${wordCount} words)`,
        "Authentic voice and personal anecdotes",
      ],
    });
  } catch (err) {
    req.log.error({ err }, "Error in analyzeScript");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/ai/generate-thumbnail", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = GenerateThumbnailBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const ctrPrediction = (4 + Math.random() * 4).toFixed(2);
    const score = Math.floor(70 + Math.random() * 28);

    // Use a deterministic placeholder image that resembles a YouTube thumbnail
    const imageUrl = `https://picsum.photos/seed/${Date.now()}/1280/720`;

    const [thumbnail] = await db
      .insert(generatedThumbnailsTable)
      .values({
        userId: user.id,
        imageUrl,
        ctrPrediction,
        score,
        feedback: score > 85
          ? "Strong thumbnail! High contrast colors and clear text hierarchy will drive clicks."
          : "Good foundation. Consider increasing text size and adding more contrast between foreground and background.",
        prompt: parsed.data.title,
      })
      .returning();

    res.json({
      id: thumbnail.id,
      imageUrl: thumbnail.imageUrl,
      ctrPrediction: parseFloat(thumbnail.ctrPrediction as string),
      score: thumbnail.score,
      feedback: thumbnail.feedback,
      createdAt: thumbnail.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error in generateThumbnail");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/ai/seo-optimize", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = SeoOptimizeBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const { title, description } = parsed.data;
    const keywords = title.toLowerCase().split(" ").filter(w => w.length > 3);

    res.json({
      optimizedTitle: `${title} (${new Date().getFullYear()} Complete Guide)`,
      optimizedDescription: `${description}\n\n▶ TIMESTAMPS:\n00:00 - Introduction\n02:30 - Main Concept\n08:45 - Step-by-Step Guide\n15:20 - Advanced Tips\n22:00 - Common Mistakes\n28:30 - Final Thoughts\n\n📌 RESOURCES MENTIONED:\n• Tool 1: Link below\n• Tool 2: Link below\n\n🔔 Subscribe for weekly YouTube growth strategies!\n\n#YouTubeGrowth #${keywords[0] || "YouTube"} #ContentCreator`,
      tags: [
        ...keywords.slice(0, 5),
        "youtube growth", "content creation", "youtube tips 2025",
        "how to grow on youtube", "youtube algorithm",
        "video seo", "youtube strategy", "channel growth",
      ].slice(0, 15),
      chapters: [
        "0:00 Introduction",
        "2:30 Main Concept Explained",
        "8:45 Step-by-Step Implementation",
        "15:20 Advanced Strategies",
        "22:00 Common Mistakes to Avoid",
        "28:30 Summary and Next Steps",
      ],
      rankingOpportunities: [
        `"${title.slice(0, 30)}..." — 12K monthly searches, low competition`,
        `"how to ${keywords[0] || "grow"} on youtube 2025" — 8K monthly searches, medium competition`,
        `"${keywords[0] || "youtube"} tips for beginners" — 22K monthly searches, low competition`,
      ],
    });
  } catch (err) {
    req.log.error({ err }, "Error in seoOptimize");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
