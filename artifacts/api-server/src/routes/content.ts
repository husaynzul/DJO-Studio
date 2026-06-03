import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, pipelineCardsTable, scriptsTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import {
  CreatePipelineCardBody,
  UpdatePipelineCardBody,
  UpdatePipelineCardParams,
  DeletePipelineCardParams,
  CreateScriptBody,
  UpdateScriptBody,
  UpdateScriptParams,
  GetScriptParams,
  GenerateScriptBody,
  GenerateScriptParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// ─── PIPELINE CARDS ───

router.get("/content/pipeline", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const cards = await db
      .select()
      .from(pipelineCardsTable)
      .where(eq(pipelineCardsTable.userId, user.id));

    res.json(cards.map(c => ({
      id: c.id,
      title: c.title,
      stage: c.stage,
      description: c.description,
      thumbnailUrl: c.thumbnailUrl,
      scriptId: c.scriptId,
      dueDate: c.dueDate,
      tags: c.tags || [],
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt?.toISOString() || null,
    })));
  } catch (err) {
    req.log.error({ err }, "Error in getPipelineCards");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/content/pipeline", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = CreatePipelineCardBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [card] = await db
      .insert(pipelineCardsTable)
      .values({ ...parsed.data, userId: user.id, tags: parsed.data.tags || [] })
      .returning();

    res.status(201).json({
      id: card.id,
      title: card.title,
      stage: card.stage,
      description: card.description,
      thumbnailUrl: card.thumbnailUrl,
      scriptId: card.scriptId,
      dueDate: card.dueDate,
      tags: card.tags || [],
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt?.toISOString() || null,
    });
  } catch (err) {
    req.log.error({ err }, "Error in createPipelineCard");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/content/pipeline/:id", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const params = UpdatePipelineCardParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

    const parsed = UpdatePipelineCardBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [card] = await db
      .update(pipelineCardsTable)
      .set(parsed.data)
      .where(and(eq(pipelineCardsTable.id, params.data.id), eq(pipelineCardsTable.userId, user.id)))
      .returning();

    if (!card) { res.status(404).json({ error: "Card not found" }); return; }

    res.json({
      id: card.id,
      title: card.title,
      stage: card.stage,
      description: card.description,
      thumbnailUrl: card.thumbnailUrl,
      scriptId: card.scriptId,
      dueDate: card.dueDate,
      tags: card.tags || [],
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt?.toISOString() || null,
    });
  } catch (err) {
    req.log.error({ err }, "Error in updatePipelineCard");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/content/pipeline/:id", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const params = DeletePipelineCardParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

    const [card] = await db
      .delete(pipelineCardsTable)
      .where(and(eq(pipelineCardsTable.id, params.data.id), eq(pipelineCardsTable.userId, user.id)))
      .returning();

    if (!card) { res.status(404).json({ error: "Card not found" }); return; }

    res.sendStatus(204);
  } catch (err) {
    req.log.error({ err }, "Error in deletePipelineCard");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── SCRIPTS ───

function formatScript(s: any) {
  return {
    id: s.id,
    title: s.title,
    topic: s.topic,
    content: s.content,
    hook: s.hook,
    aiModel: s.aiModel,
    wordCount: s.wordCount,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt?.toISOString() || null,
  };
}

router.get("/scripts", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const scripts = await db
      .select()
      .from(scriptsTable)
      .where(eq(scriptsTable.userId, user.id));

    res.json(scripts.map(formatScript));
  } catch (err) {
    req.log.error({ err }, "Error in getScripts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/scripts", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = CreateScriptBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [script] = await db
      .insert(scriptsTable)
      .values({ ...parsed.data, userId: user.id, aiModel: parsed.data.aiModel || "auto" })
      .returning();

    res.status(201).json(formatScript(script));
  } catch (err) {
    req.log.error({ err }, "Error in createScript");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/scripts/:id", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const params = GetScriptParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

    const [script] = await db
      .select()
      .from(scriptsTable)
      .where(and(eq(scriptsTable.id, params.data.id), eq(scriptsTable.userId, user.id)));

    if (!script) { res.status(404).json({ error: "Script not found" }); return; }

    res.json(formatScript(script));
  } catch (err) {
    req.log.error({ err }, "Error in getScript");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/scripts/:id", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const params = UpdateScriptParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

    const parsed = UpdateScriptBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const updateData: any = { ...parsed.data };
    if (parsed.data.content) {
      updateData.wordCount = parsed.data.content.trim().split(/\s+/).length;
    }

    const [script] = await db
      .update(scriptsTable)
      .set(updateData)
      .where(and(eq(scriptsTable.id, params.data.id), eq(scriptsTable.userId, user.id)))
      .returning();

    if (!script) { res.status(404).json({ error: "Script not found" }); return; }

    res.json(formatScript(script));
  } catch (err) {
    req.log.error({ err }, "Error in updateScript");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/scripts/:id/generate", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const params = GenerateScriptParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

    const parsed = GenerateScriptBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [existing] = await db
      .select()
      .from(scriptsTable)
      .where(and(eq(scriptsTable.id, params.data.id), eq(scriptsTable.userId, user.id)));

    if (!existing) { res.status(404).json({ error: "Script not found" }); return; }

    // Set status to generating
    await db
      .update(scriptsTable)
      .set({ status: "generating" })
      .where(eq(scriptsTable.id, params.data.id));

    // Simulate AI generation (in production: call OpenAI/Claude/etc.)
    const targetWords = parsed.data.wordCount;
    const topic = existing.topic || existing.title;
    const generatedContent = generateDemoScript(topic, targetWords);
    const hook = `Hook: Start your video with a bold statement about ${topic} that immediately addresses why viewers must watch this...`;

    const [script] = await db
      .update(scriptsTable)
      .set({
        content: generatedContent,
        hook,
        wordCount: generatedContent.trim().split(/\s+/).length,
        status: "complete",
        aiModel: parsed.data.aiModel || existing.aiModel,
      })
      .where(eq(scriptsTable.id, params.data.id))
      .returning();

    res.json(formatScript(script));
  } catch (err) {
    req.log.error({ err }, "Error in generateScript");
    res.status(500).json({ error: "Internal server error" });
  }
});

function generateDemoScript(topic: string, wordCount: number): string {
  const sections = [
    `# ${topic}\n\n## HOOK (0:00-0:30)\n\nWhat if I told you that everything you know about ${topic} is wrong? In the next few minutes, I'm going to show you exactly why most people fail at this and what you can do differently starting today.\n\n`,
    `## INTRO (0:30-2:00)\n\nWelcome back to the channel. Today we're diving deep into ${topic}. This is something I've been researching for months, and the results are genuinely surprising. If you want to see real growth and real results, stay with me through this entire video because the most important point comes at the end.\n\n`,
    `## BODY SECTION 1: The Research Phase\n\nFirst, let's talk about what the data actually says about ${topic}. Most people skip the research phase entirely, and that's their first major mistake. When you understand the fundamentals, everything else becomes much easier.\n\nThe key insight here is that successful creators spend 40% of their time on research before they create a single second of content. They understand their audience, they understand their competition, and they understand what makes their niche unique.\n\n`,
    `## BODY SECTION 2: The Implementation Strategy\n\nNow let's talk about how to actually implement what we've learned. This is where most guides fail you — they give you the theory but not the practical steps. Here's the exact process I use:\n\nStep 1: Define your core message. What is the single most important thing you want viewers to take away?\nStep 2: Structure your content around that message. Every section should support it.\nStep 3: Create retention points every 60-90 seconds. Give viewers a reason to keep watching.\n\n`,
    `## CALL TO ACTION\n\nIf you found this video valuable, please hit the like button — it helps this channel reach more creators who need this information. Subscribe if you want to see more content like this every week. And let me know in the comments: what's your biggest challenge with ${topic}? I read every comment and I'll feature the best questions in my next video.\n`,
  ];

  let content = sections.join("");
  // Pad to approximate word count
  while (content.trim().split(/\s+/).length < wordCount * 0.8) {
    content += `\nAdditional detail: When it comes to ${topic}, the nuances matter enormously. The creators who understand the deeper patterns consistently outperform those who only follow surface-level advice.`;
  }
  return content;
}

export default router;
