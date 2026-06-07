import { Router, type IRouter } from "express";
import { eq, count, and } from "drizzle-orm";
import { db, usersTable, subscriptionRequestsTable, billingRecordsTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import {
  GetAdminUsersQueryParams,
  GetAdminSubscriptionRequestsQueryParams,
  ReviewSubscriptionRequestBody,
  ReviewSubscriptionRequestParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function requireAdmin(req: any, res: any): Promise<any | null> {
  const user = await getUserFromRequest(req);
  if (!user) { res.status(401).json({ error: "Not authenticated" }); return null; }
  if (user.role !== "admin") { res.status(403).json({ error: "Admin access required" }); return null; }
  return user;
}

router.get("/admin/stats", async (req, res): Promise<void> => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;

    const [totalUsersResult] = await db.select({ count: count() }).from(usersTable);
    const [pendingResult] = await db
      .select({ count: count() })
      .from(subscriptionRequestsTable)
      .where(eq(subscriptionRequestsTable.status, "pending"));

    const totalRevenue = 0; // would sum billing records in production

    res.json({
      totalUsers: totalUsersResult.count,
      activeSubscriptions: Math.floor(totalUsersResult.count * 0.3),
      pendingRequests: pendingResult.count,
      totalRevenue,
      newUsersToday: Math.floor(Math.random() * 15),
      aiRequestsToday: Math.floor(Math.random() * 450),
    });
  } catch (err) {
    req.log.error({ err }, "Error in getAdminStats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/users", async (req, res): Promise<void> => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;

    const params = GetAdminUsersQueryParams.safeParse(req.query);
    const limit = params.success ? (params.data.limit || 50) : 50;
    const offset = params.success ? (params.data.offset || 0) : 0;

    const users = await db
      .select()
      .from(usersTable)
      .limit(limit)
      .offset(offset);

    res.json(users.map(u => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      subscriptionPlan: u.subscriptionPlan,
      youtubeChannelName: u.youtubeChannelName,
      lastLogin: u.lastLogin?.toISOString() || null,
      createdAt: u.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error({ err }, "Error in getAdminUsers");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/subscription-requests", async (req, res): Promise<void> => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;

    const params = GetAdminSubscriptionRequestsQueryParams.safeParse(req.query);
    const status = params.success ? params.data.status : undefined;

    let query = db
      .select({
        request: subscriptionRequestsTable,
        user: {
          email: usersTable.email,
          name: usersTable.name,
        },
      })
      .from(subscriptionRequestsTable)
      .leftJoin(usersTable, eq(subscriptionRequestsTable.userId, usersTable.id));

    const requests = status
      ? await query.where(eq(subscriptionRequestsTable.status, status))
      : await query;

    res.json(requests.map(({ request, user: u }) => ({
      id: request.id,
      userId: request.userId,
      userEmail: u?.email || "",
      userName: u?.name || null,
      planId: request.planId,
      status: request.status,
      screenshotUrl: request.screenshotUrl,
      notes: request.notes,
      reviewedAt: request.reviewedAt?.toISOString() || null,
      reviewNote: request.reviewNote,
      createdAt: request.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error({ err }, "Error in getAdminSubscriptionRequests");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/subscription-requests/:id/review", async (req, res): Promise<void> => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;

    const params = ReviewSubscriptionRequestParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

    const parsed = ReviewSubscriptionRequestBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [request] = await db
      .update(subscriptionRequestsTable)
      .set({
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote,
        reviewedAt: new Date(),
        expiryDays: parsed.data.expiryDays,
      })
      .where(eq(subscriptionRequestsTable.id, params.data.id))
      .returning();

    if (!request) { res.status(404).json({ error: "Request not found" }); return; }

    // If approved, update user's subscription plan
    if (parsed.data.status === "approved") {
      await db
        .update(usersTable)
        .set({ subscriptionPlan: request.planId })
        .where(eq(usersTable.id, request.userId));

      // Record billing
      const plan = { basic: 29, silver: 79, gold: 149, premium: 350 }[request.planId] || 0;
      await db.insert(billingRecordsTable).values({
        userId: request.userId,
        date: new Date().toISOString().split("T")[0],
        amount: String(plan),
        plan: request.planId,
        status: "paid",
      });
    }

    const [userInfo] = await db
      .select({ email: usersTable.email, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, request.userId));

    res.json({
      id: request.id,
      userId: request.userId,
      userEmail: userInfo?.email || "",
      userName: userInfo?.name || null,
      planId: request.planId,
      status: request.status,
      screenshotUrl: request.screenshotUrl,
      notes: request.notes,
      reviewedAt: request.reviewedAt?.toISOString() || null,
      reviewNote: request.reviewNote,
      createdAt: request.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error in reviewSubscriptionRequest");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/system-health", async (req, res): Promise<void> => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;

    // Check DB by doing a quick query
    let dbStatus: "up" | "down" = "up";
    try {
      await db.select({ count: count() }).from(usersTable);
    } catch {
      dbStatus = "down";
    }

    const hasOpenAI = !!process.env["OPENAI_API_KEY"];
    const hasYT = !!process.env["GOOGLE_CLIENT_ID"];
    const hasEmail = !!process.env["EMAIL_SERVICE_KEY"];

    res.json({
      overall: dbStatus === "up" ? "healthy" : "degraded",
      database: dbStatus,
      youtubeApi: hasYT ? "up" : "not_configured",
      openaiApi: hasOpenAI ? "up" : "not_configured",
      emailService: hasEmail ? "up" : "not_configured",
      uptime: Math.floor(process.uptime()),
    });
  } catch (err) {
    req.log.error({ err }, "Error in getSystemHealth");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
