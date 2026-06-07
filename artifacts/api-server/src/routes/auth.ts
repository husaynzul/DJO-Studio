import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, sessionsTable } from "@workspace/db";
import { logger } from "../lib/logger";
import { AuthController, getUserFromRequest, generateToken } from "../controllers/auth.controller";

const router: IRouter = Router();

export { getUserFromRequest };

// ─── GET /api/auth/me ──────────────────────────────────────────────────────────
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
      googleId: user.googleId,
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

// ─── GET /api/auth/google — Initiate OAuth flow ────────────────────────────────
router.get("/auth/google", (req, res): void => {
  try {
    const { redirectUrl } = AuthController.initiateGoogleAuth();
    res.redirect(redirectUrl);
  } catch (err) {
    req.log.error({ err }, "Error initiating Google OAuth");
    res.status(500).json({ error: "Failed to initiate Google login" });
  }
});

// ─── GET /api/auth/google/callback — Handle OAuth callback ───────────────────
router.get("/auth/google/callback", async (req, res): Promise<void> => {
  try {
    const { code, state, error } = req.query as Record<string, string>;

    if (error) {
      req.log.warn({ error }, "Google OAuth denied by user");
      res.redirect("/login?error=oauth_denied");
      return;
    }

    if (!code || !state) {
      res.redirect("/login?error=missing_params");
      return;
    }

    // Validate signed state (CSRF protection — stateless, no storage needed)
    if (!AuthController.validateState(state)) {
      req.log.warn({ receivedState: state }, "OAuth state validation failed");
      res.redirect("/login?error=invalid_state");
      return;
    }

    const { sessionToken, expiresAt } = await AuthController.handleGoogleCallback(code);

    res.cookie("session_token", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
    });

    res.redirect("/dashboard");
  } catch (err) {
    req.log.error({ err }, "Error in Google OAuth callback");
    const message = err instanceof Error ? err.message : "OAuth failed";
    res.redirect(`/login?error=${encodeURIComponent(message)}`);
  }
});

// ─── POST /api/auth/logout ────────────────────────────────────────────────────
router.post("/auth/logout", async (req, res): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.session_token;
    const token = authHeader?.replace("Bearer ", "") || cookieToken;
    if (token) {
      await AuthController.logoutUser(token);
    }
    res.clearCookie("session_token");
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error in logout");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
