# DLJOS Studio

The AI-powered Creator Operating System for YouTube creators — a full-stack SaaS app with analytics, content pipeline, AI tools, research, subscription management, and an admin panel.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/dljos-studio run dev` — run the frontend (port 23836)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + shadcn/ui + Recharts + wouter
- API: Express 5 + Pino logger + cookie-parser + CORS
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source-of-truth for all API contracts
- `lib/db/src/schema/index.ts` — all DB table exports (users, sessions, pipeline-cards, scripts, video-ideas, competitors, subscriptions, billing, thumbnails)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas
- `artifacts/api-server/src/routes/` — all Express route handlers
- `artifacts/dljos-studio/src/pages/` — all frontend pages
- `artifacts/dljos-studio/src/components/layout/` — Sidebar, TopBar, AppLayout

## Pages built

- `/login` — demo login + "Enter as Demo Creator (Admin)" button
- `/dashboard` — overview metrics, realtime stats, activity feed
- `/analytics/performance`, `/audience`, `/traffic-sources`, `/engagement`, `/monetization`, `/realtime` — 6 analytics dashboards
- `/content/pipeline` — kanban board with drag-able cards
- `/content/scripts` — scripts list
- `/scripts/:id` — node-based Script Studio
- `/ai/analysis`, `/ideas`, `/script-analysis`, `/thumbnails`, `/seo` — 5 AI tools
- `/research/competitors`, `/trending`, `/keywords` — 3 research tools
- `/plan/subscription` — subscription plans + upgrade request flow
- `/plan/billing` — billing history
- `/admin` — admin dashboard with platform metrics
- `/admin/users` — user management table
- `/admin/subscription-requests` — review/approve/reject upgrade requests
- `/admin/system-health` — service status board

## Architecture decisions

- Contract-first API: OpenAPI spec → Orval codegen → typed React Query hooks + Zod schemas
- Session auth via `session_token` cookie + DB sessions table (30-day expiry)
- Dev-login endpoint (`POST /api/auth/dev-login`) creates/returns an admin user for local testing
- All data is realistic demo/stub data; no live YouTube or OpenAI integration yet
- Admin access gated by `user.role === "admin"` check on both API and frontend routes

## Product

Full-stack YouTube Creator OS with: auth, 6 analytics dashboards, content kanban pipeline, node-based script editor, 5 AI tools, 3 research tools, subscription management with manual review workflow, and admin panel.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Shared proxy on port 80 routes `/api` → api-server (8080) and `/` → dljos-studio (23836)
- Never call service ports directly in code; use relative URLs or `localhost:80/<path>` in curl
- `pnpm --filter @workspace/api-spec run codegen` must be run after any OpenAPI spec changes before typechecking
- `GetAdminSubscriptionRequestsStatus` enum values: `pending`, `approved`, `rejected`, `held` (NOT `on_hold`)
- `SubscriptionReviewInputStatus` values: `approved`, `rejected`, `held`
- `useGetMe` requires `queryKey: getGetMeQueryKey()` in query options (Orval generated type constraint)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
