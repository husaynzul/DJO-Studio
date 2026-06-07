---
name: Google OAuth setup
description: Full Google OAuth 2.0 flow for DLJOS Studio; key config details and callback URI requirement
---

The OAuth controller lives in `artifacts/api-server/src/controllers/auth.controller.ts`.

Routes are in `artifacts/api-server/src/routes/auth.ts`:
- `GET /api/auth/google` → redirect to Google consent screen
- `GET /api/auth/google/callback` → exchange code, create session, redirect to /dashboard

**Callback URI (must be registered in Google Cloud Console):**
`https://<REPLIT_DEV_DOMAIN>/api/auth/google/callback`

The REPLIT_DEV_DOMAIN value is `5d5512e1-ae32-44fa-ae10-91dff8c9cac8-00-s3x7rcj9rldt.pike.replit.dev`

**Why:** The redirect_uri sent to Google must exactly match one registered in the Google Cloud Console OAuth app. If it doesn't match, you get `redirect_uri_mismatch`.

**How to apply:** Whenever REPLIT_DEV_DOMAIN changes (e.g. after redeployment), the new URI must be added to the Google Cloud Console → Credentials → OAuth 2.0 Client → Authorized redirect URIs.

CSRF state: stored in a server-side in-memory Map with 10-minute TTL. Cleared on server restart.
Scopes requested: openid, email, profile, youtube.readonly, yt-analytics.readonly
