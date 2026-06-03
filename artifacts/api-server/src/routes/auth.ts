import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, sessionsTable } from "@workspace/db";
import { logger } from "../lib/logger";
import crypto from "crypto";

const router: IRouter = Router();

function generateToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

async function getUserFromRequest(req: any): Promise<typeof usersTable.$inferSelect | null> {
  const authHeader = req.headers.authorization;
  const cookieToken = req.cookies?.session_token;
  const token = authHeader?.replace("Bearer ", "") || cookieToken;
  if (!token) return null;

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.token, token));

  if (!session || session.expiresAt < new Date()) return null;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, session.userId));

  return user || null;
}

export { getUserFromRequest };

router.get("/auth/me", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
      youtubeChannelId: user.youtubeChannelId,
      youtubeChannelName: user.youtubeChannelName,
      youtubeChannelThumbnail: user.youtubeChannelThumbnail,
      subscriptionPlan: user.subscriptionPlan,
      createdAt: user.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error in getMe");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.session_token;
    const token = authHeader?.replace("Bearer ", "") || cookieToken;
    if (token) {
      await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
    }
    res.clearCookie("session_token");
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error in logout");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Dev: create a demo session for testing
router.post("/auth/dev-login", async (req, res): Promise<void> => {
  try {
    // Upsert demo user
    const [existing] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, "demo@dljos.studio"));

    let userId: number;
    if (existing) {
      userId = existing.id;
    } else {
      const [user] = await db
        .insert(usersTable)
        .values({
          email: "demo@dljos.studio",
          name: "Demo Creator",
          role: "admin",
          youtubeChannelName: "Demo Channel",
          subscriptionPlan: "premium",
        })
        .returning();
      userId = user.id;
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await db.insert(sessionsTable).values({ userId, token, expiresAt });

    res.cookie("session_token", token, {
      httpOnly: true,
      expires: expiresAt,
      sameSite: "lax",
    });
    res.json({ token, userId });
  } catch (err) {
    req.log.error({ err }, "Error in dev-login");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
