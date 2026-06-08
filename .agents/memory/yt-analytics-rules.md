---
name: YouTube Analytics API rules
description: Critical rules for YouTube Analytics API calls and token lifecycle — things that caused hard-to-debug 400/401 errors
---

## Incompatible metric combinations (cause 400)
- NEVER put `averageViewPercentage` + `impressionsClickThroughRate` in the same query — they are from incompatible metric groups
- NEVER use `dislikes` (removed from API December 2021)
- NEVER combine `impressions` or `impressionsClickThroughRate` with other engagement metrics (views, watchTime, etc.) in a channel-level query (no dimension) — causes "Unknown identifier (impressions)" 400 on many channels
- SAFE: `views,estimatedMinutesWatched,averageViewDuration` together (no impressions)
- SAFE: `impressions,impressionsClickThroughRate` as a SEPARATE query with `.catch(() => null)` so failure doesn't break main metrics
- SAFE with `dimensions=video`: `views,estimatedMinutesWatched,averageViewDuration,impressions,impressionsClickThroughRate` — per-video dimension queries DO support impressions
- Safe separate query for percentage: `averageViewPercentage` alone or with `views`

## Token expiry (caused all Analytics API 401s)
- Google access tokens expire after ~1 hour
- The old `getAccessToken` only refreshed on decryption failure — NOT on token expiry
- Fix: Added `youtubeTokenExpiresAt` column to users table; refresh proactively when expired or within 5 min of expiry
- `refreshAccessToken` now returns `{ accessToken, encryptedAccessToken, expiresAt }` — save expiresAt to DB
- Both `analytics.ts` and `dashboard.ts` have identical `getAccessToken` logic — keep them in sync

**Why:** YouTube Data API (channels.list) and Analytics API (reports) use the SAME access token, but Analytics API rejects expired tokens with 401 while Data API may serve cached data. This made it look like only Analytics was broken.

## Per-video analytics
- `dimensions: "video"` in Analytics API only returns rows for videos with activity in the selected period
- When no analytics rows exist, fall back to uploads playlist for video list (Data API stats still work)
- CTR and AVD will be null for inactive-period videos — show "—" not "N/A" in UI

## Monetization endpoint
- Non-monetized channels: revenue query returns null/empty — still show eligibility progress
- Fetch `estimatedMinutesWatched` over 365 days for watch hours threshold (4000 hrs)
- YPP thresholds: 1000 subs + 4000 watch hours (last 12 months) OR 1000 subs + 10M Shorts views
