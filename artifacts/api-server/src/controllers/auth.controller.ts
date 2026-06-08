import crypto from "crypto";
import { eq, and, gt } from "drizzle-orm";
import { db, usersTable, sessionsTable } from "@workspace/db";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
const YOUTUBE_DATA_URL = "https://www.googleapis.com/youtube/v3/channels";
const YOUTUBE_ANALYTICS_URL = "https://youtubeanalytics.googleapis.com/v2/reports";

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// ─── Encryption helpers ────────────────────────────────────────────────────────

function getEncryptionKey(): Buffer {
  const secret = process.env.SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET || "fallback-secret-change-me";
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptToken(ciphertext: string): string {
  const key = getEncryptionKey();
  const [ivHex, authTagHex, encryptedHex] = ciphertext.split(":");
  if (!ivHex || !authTagHex || !encryptedHex) throw new Error("Invalid ciphertext format");
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const encrypted = Buffer.from(encryptedHex, "hex");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted).toString("utf8") + decipher.final("utf8");
}

// ─── OAuth helpers ─────────────────────────────────────────────────────────────

function getRedirectUri(): string {
  const domain = process.env.REPLIT_DEV_DOMAIN;
  if (domain) return `https://${domain}/api/auth/google/callback`;
  return `http://localhost:${process.env.PORT || 8080}/api/auth/google/callback`;
}

function getClientId(): string {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) throw new Error("GOOGLE_CLIENT_ID not configured");
  return id;
}

function getClientSecret(): string {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) throw new Error("GOOGLE_CLIENT_SECRET not configured");
  return secret;
}

// ─── Token session helper ──────────────────────────────────────────────────────

export function generateToken(): string {
  return crypto.randomBytes(48).toString("hex");
}

export async function getUserFromRequest(req: any): Promise<typeof usersTable.$inferSelect | null> {
  const authHeader = req.headers.authorization;
  const cookieToken = req.cookies?.session_token;
  const token = authHeader?.replace("Bearer ", "") || cookieToken;
  if (!token) return null;

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(and(eq(sessionsTable.token, token), gt(sessionsTable.expiresAt, new Date())));

  if (!session) return null;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, session.userId));

  return user || null;
}

// ─── AuthController ────────────────────────────────────────────────────────────

export const AuthController = {
  // STEP 1: Redirect user to Google consent screen
  initiateGoogleAuth(): { redirectUrl: string; state: string } {
    // Signed state: nonce.timestamp.hmac — verified in callback without any storage
    const nonce = crypto.randomBytes(16).toString("hex");
    const timestamp = Date.now().toString();
    const payload = `${nonce}.${timestamp}`;
    const hmacKey = process.env.SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET || "fallback-key";
    const sig = crypto.createHmac("sha256", hmacKey).update(payload).digest("hex");
    const state = `${payload}.${sig}`;

    const scopes = [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
      "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
    ];

    const params = new URLSearchParams({
      client_id: getClientId(),
      redirect_uri: getRedirectUri(),
      response_type: "code",
      scope: scopes.join(" "),
      access_type: "offline",
      prompt: "consent",
      state,
    });

    return { redirectUrl: `${GOOGLE_AUTH_URL}?${params.toString()}`, state };
  },

  // Verify signed state from OAuth callback (stateless CSRF protection)
  validateState(state: string): boolean {
    try {
      const parts = state.split(".");
      if (parts.length !== 3) return false;
      const [nonce, timestamp, receivedSig] = parts;
      const hmacKey = process.env.SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET || "fallback-key";
      const payload = `${nonce}.${timestamp}`;
      const expectedSig = crypto.createHmac("sha256", hmacKey).update(payload).digest("hex");
      if (!crypto.timingSafeEqual(Buffer.from(expectedSig, "hex"), Buffer.from(receivedSig, "hex"))) return false;
      // Expire after 10 minutes
      if (Date.now() - parseInt(timestamp, 10) > 10 * 60 * 1000) return false;
      return true;
    } catch {
      return false;
    }
  },

  // STEP 2–7: Handle Google callback, exchange code, fetch profile + channel, store user, create session
  async handleGoogleCallback(code: string): Promise<{
    sessionToken: string;
    expiresAt: Date;
    userId: number;
  }> {
    // Exchange authorization code for tokens
    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: getClientId(),
        client_secret: getClientSecret(),
        redirect_uri: getRedirectUri(),
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      throw new Error(`Token exchange failed: ${tokenResponse.status} ${errorText}`);
    }

    const tokens = await tokenResponse.json() as {
      access_token: string;
      refresh_token?: string;
      id_token?: string;
      expires_in: number;
      token_type: string;
    };

    const accessToken = tokens.access_token;
    const refreshToken = tokens.refresh_token;

    // Fetch Google user profile
    const profileResponse = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!profileResponse.ok) {
      throw new Error(`Failed to fetch Google profile: ${profileResponse.status}`);
    }

    const profile = await profileResponse.json() as {
      sub: string;
      email: string;
      name: string;
      picture?: string;
    };

    const googleId = profile.sub;
    const email = profile.email;
    const name = profile.name;
    const picture = profile.picture;

    // Fetch YouTube channel info automatically
    const channelData = await AuthController.fetchYouTubeChannel(accessToken);

    // Encrypt tokens before storing
    const encryptedAccess = encryptToken(accessToken);
    const encryptedRefresh = refreshToken ? encryptToken(refreshToken) : null;

    // Upsert user in database
    const now = new Date();
    const [existingUser] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.googleId, googleId));

    let userId: number;

    const tokenExpiresIn = (tokens as any).expires_in ?? 3600;
    const tokenExpiresAt = new Date(Date.now() + tokenExpiresIn * 1000);

    if (existingUser) {
      await db
        .update(usersTable)
        .set({
          email,
          name,
          avatarUrl: picture,
          youtubeAccessToken: encryptedAccess,
          youtubeRefreshToken: encryptedRefresh ?? existingUser.youtubeRefreshToken,
          youtubeTokenExpiresAt: tokenExpiresAt,
          youtubeChannelId: channelData?.channelId ?? existingUser.youtubeChannelId,
          youtubeChannelName: channelData?.channelName ?? existingUser.youtubeChannelName,
          youtubeChannelThumbnail: channelData?.thumbnail ?? existingUser.youtubeChannelThumbnail,
          lastLogin: now,
          updatedAt: now,
        })
        .where(eq(usersTable.id, existingUser.id));
      userId = existingUser.id;
    } else {
      const [newUser] = await db
        .insert(usersTable)
        .values({
          email,
          name,
          avatarUrl: picture,
          googleId,
          youtubeAccessToken: encryptedAccess,
          youtubeRefreshToken: encryptedRefresh,
          youtubeTokenExpiresAt: tokenExpiresAt,
          youtubeChannelId: channelData?.channelId ?? null,
          youtubeChannelName: channelData?.channelName ?? null,
          youtubeChannelThumbnail: channelData?.thumbnail ?? null,
          role: "user",
          subscriptionPlan: "free",
          lastLogin: now,
        })
        .returning();
      userId = newUser.id;
    }

    // Create secure session
    const sessionToken = generateToken();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    await db.insert(sessionsTable).values({
      userId,
      token: sessionToken,
      expiresAt,
    });

    return { sessionToken, expiresAt, userId };
  },

  // Fetch YouTube channel data using user's access token
  async fetchYouTubeChannel(accessToken: string): Promise<{
    channelId: string;
    channelName: string;
    thumbnail: string;
    subscriberCount?: number;
    viewCount?: number;
    videoCount?: number;
    uploadsPlaylistId?: string;
  } | null> {
    try {
      const url = `${YOUTUBE_DATA_URL}?part=snippet,statistics,contentDetails&mine=true`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) return null;

      const data = await response.json() as {
        items?: Array<{
          id: string;
          snippet: { title: string; thumbnails?: { default?: { url: string } } };
          statistics: { subscriberCount?: string; viewCount?: string; videoCount?: string };
          contentDetails: { relatedPlaylists?: { uploads?: string } };
        }>;
      };

      const channel = data.items?.[0];
      if (!channel) return null;

      return {
        channelId: channel.id,
        channelName: channel.snippet.title,
        thumbnail: channel.snippet.thumbnails?.default?.url ?? "",
        subscriberCount: channel.statistics.subscriberCount ? parseInt(channel.statistics.subscriberCount) : undefined,
        viewCount: channel.statistics.viewCount ? parseInt(channel.statistics.viewCount) : undefined,
        videoCount: channel.statistics.videoCount ? parseInt(channel.statistics.videoCount) : undefined,
        uploadsPlaylistId: channel.contentDetails.relatedPlaylists?.uploads,
      };
    } catch {
      return null;
    }
  },

  // Fetch YouTube Analytics for the authenticated user
  async fetchYouTubeAnalytics(accessToken: string, channelId: string, startDate: string, endDate: string, metrics: string, dimensions?: string) {
    try {
      const params: Record<string, string> = {
        ids: `channel==${channelId}`,
        startDate,
        endDate,
        metrics,
      };
      if (dimensions) params.dimensions = dimensions;
      const response = await fetch(`${YOUTUBE_ANALYTICS_URL}?${new URLSearchParams(params).toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        console.error(`[YT Analytics] ${response.status} for metrics=${metrics} dimensions=${dimensions ?? "none"}: ${errBody.slice(0, 300)}`);
        return null;
      }
      return response.json();
    } catch (err) {
      console.error("[YT Analytics] fetch error:", err);
      return null;
    }
  },

  // Fetch YouTube Analytics with dimension breakdown
  async fetchYouTubeAnalyticsDimension(accessToken: string, channelId: string, startDate: string, endDate: string, metrics: string, dimensions: string) {
    try {
      const params = new URLSearchParams({
        ids: `channel==${channelId}`,
        startDate,
        endDate,
        metrics,
        dimensions,
        sort: `-${metrics.split(",")[0]}`,
        maxResults: "25",
      });
      const response = await fetch(`${YOUTUBE_ANALYTICS_URL}?${params.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return null;
      return response.json();
    } catch {
      return null;
    }
  },

  // Fetch recent videos from upload playlist
  async fetchYouTubeVideos(accessToken: string, uploadsPlaylistId: string, maxResults = 10) {
    try {
      const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(uploadsPlaylistId)}&maxResults=${maxResults}`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return null;
      return response.json();
    } catch {
      return null;
    }
  },

  // Fetch detailed video statistics
  async fetchVideoStats(accessToken: string, videoIds: string[]) {
    try {
      const ids = videoIds.join(",");
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${encodeURIComponent(ids)}`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return null;
      return response.json();
    } catch {
      return null;
    }
  },

  // Refresh an expired access token using stored encrypted refresh token
  async refreshAccessToken(encryptedRefreshToken: string): Promise<{ encryptedAccessToken: string; accessToken: string; expiresAt: Date } | null> {
    try {
      const refreshToken = decryptToken(encryptedRefreshToken);
      const response = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          refresh_token: refreshToken,
          client_id: getClientId(),
          client_secret: getClientSecret(),
          grant_type: "refresh_token",
        }),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        console.error(`[Token Refresh] failed ${response.status}: ${errText.slice(0, 200)}`);
        return null;
      }
      const data = await response.json() as { access_token: string; expires_in?: number };
      const expiresIn = data.expires_in ?? 3600;
      return {
        accessToken: data.access_token,
        encryptedAccessToken: encryptToken(data.access_token),
        expiresAt: new Date(Date.now() + expiresIn * 1000),
      };
    } catch (err) {
      console.error("[Token Refresh] error:", err);
      return null;
    }
  },

  // Get a decrypted access token, refreshing if stored (caller must handle DB update)
  async getAccessToken(user: { youtubeAccessToken: string | null; youtubeRefreshToken: string | null }): Promise<string | null> {
    if (!user.youtubeAccessToken) return null;
    try {
      return decryptToken(user.youtubeAccessToken);
    } catch {
      return null;
    }
  },

  // Delete session (logout)
  async logoutUser(token: string): Promise<void> {
    await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
  },
};
