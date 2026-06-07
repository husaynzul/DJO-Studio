import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, subscriptionRequestsTable, billingRecordsTable, usersTable } from "@workspace/db";
import { getUserFromRequest } from "./auth";
import { SubmitSubscriptionRequestBody } from "@workspace/api-zod";

const router: IRouter = Router();

const PLANS = [
  {
    id: "basic",
    name: "Basic",
    price: 29,
    billingPeriod: "monthly",
    features: ["Analytics Dashboard", "Content Pipeline", "5 AI Script Generations/mo", "Basic SEO Tools"],
    isPopular: false,
  },
  {
    id: "silver",
    name: "Silver",
    price: 79,
    billingPeriod: "monthly",
    features: ["Everything in Basic", "Unlimited AI Scripts", "Thumbnail Generation (20/mo)", "Competitor Tracking (5)", "Ideas Generator"],
    isPopular: false,
  },
  {
    id: "gold",
    name: "Gold",
    price: 149,
    billingPeriod: "monthly",
    features: ["Everything in Silver", "Node-based Script Studio", "Unlimited Thumbnails", "Video Generation", "Priority Support", "Competitor Tracking (20)"],
    isPopular: true,
  },
  {
    id: "premium",
    name: "Premium",
    price: 350,
    billingPeriod: "monthly",
    features: ["Everything in Gold", "White Glove Onboarding", "Custom AI Model Training", "Dedicated Account Manager", "API Access", "Unlimited Everything"],
    isPopular: false,
  },
];

router.get("/subscription/plans", async (req, res): Promise<void> => {
  res.json(PLANS);
});

router.get("/subscription/current", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const [pendingRequest] = await db
      .select()
      .from(subscriptionRequestsTable)
      .where(and(
        eq(subscriptionRequestsTable.userId, user.id),
        eq(subscriptionRequestsTable.status, "pending"),
      ));

    res.json({
      plan: user.subscriptionPlan,
      status: user.subscriptionPlan === "free" ? "inactive" : "active",
      expiresAt: null,
      pendingRequest: !!pendingRequest,
    });
  } catch (err) {
    req.log.error({ err }, "Error in getCurrentSubscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/subscription/request", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const parsed = SubmitSubscriptionRequestBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const [request] = await db
      .insert(subscriptionRequestsTable)
      .values({
        userId: user.id,
        planId: parsed.data.planId,
        screenshotUrl: parsed.data.screenshotUrl,
        notes: parsed.data.notes,
        status: "pending",
      })
      .returning();

    res.status(201).json({
      id: request.id,
      planId: request.planId,
      status: request.status,
      screenshotUrl: request.screenshotUrl,
      notes: request.notes,
      createdAt: request.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Error in submitSubscriptionRequest");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/subscription/billing", async (req, res): Promise<void> => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }

    const records = await db
      .select()
      .from(billingRecordsTable)
      .where(eq(billingRecordsTable.userId, user.id));

    res.json(records.map(r => ({
      id: r.id,
      date: r.date,
      amount: parseFloat(r.amount as string),
      plan: r.plan,
      status: r.status,
    })));
  } catch (err) {
    req.log.error({ err }, "Error in getBillingHistory");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
