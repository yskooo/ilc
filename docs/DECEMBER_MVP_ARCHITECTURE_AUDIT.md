# December 2026 MVP — Architecture & Technical Audit

**Project:** Island Living Channel Digital  
**Client:** Island Living Channel (ILC)  
**Technical Partner:** Martinsoft  
**Audit Date:** December 5, 2026  
**Target Production Launch:** December 18, 2026  
**Scope:** Stage 1 Repository-Aware Audit (read-only inspection; no new application code written)

---

## 1. Current Architecture

### A. Repository Structure
The repository is an npm workspaces monorepo (`package.json` at root) containing:

- `apps/cms` (`@ilc/cms`): Next.js 14 (`^14.2.15`, React `18.2.0`, TypeScript `^5.4.5`) web CMS and unified REST API server.
- `apps/mobile` (`@ilc/mobile`): Expo SDK 51 (`~51.0.28`), React Native `0.74.5`, `react-native-web` `~0.19.10` application targeting iOS, Android, and Web (`expo export -p web`).
- `packages/shared` (`@ilc/shared`): Shared TypeScript types, validation helpers, constants, and utility functions.
- `supabase/`: PostgreSQL initial schema (`supabase/migrations/20240101000000_initial_schema.sql`) and seed SQL (`supabase/seed.sql`).
- `tests/`: Node built-in test runner suites (`tests/backend.test.mjs`, `tests/e2e-api.test.mjs`).
- `docs/`: `SETUP.md`, `INTEGRATIONS.md`.
- Root documentation: `GEMINI.md`, `PRODUCT_SPEC.md`, `DESIGN_SYSTEM.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `INTEGRATIONS.md`, `QA_CHECKLIST.md`, `TASKS.md`, `WORKFLOWS.md`, `ONE_SHOT_PROMPT.md`.

**Root scripts (`package.json`):**
- `build`: builds `packages/shared` and `apps/cms`.
- `dev:cms`: runs `next dev -p 3000`.
- `dev:mobile`: builds `packages/shared` and runs `expo start`.
- `deploy:mobile-web`: runs `expo export -p web && eas deploy --prod --non-interactive`.
- `test`: runs `packages/shared` tests and `apps/cms` backend unit tests.
- `typecheck`: builds `packages/shared` and runs `tsc -p apps/cms --noEmit`.

**Note on current git working tree:** `git status -s` shows uncommitted local edits from the prior Analytics & Insights enhancement in `apps/cms/src/app/components/AnalyticsInsightsModule.tsx`, `apps/cms/src/lib/db.ts`, and `apps/mobile/App.tsx`.

### B. Application Architecture
- **Public / Mobile App (`apps/mobile`):**
  - Uses local React state in `App.tsx` with 5 bottom-nav tabs defined in `src/constants/prototypeTheme.ts`: `home`, `live`, `rewards`, `travel`, `more`.
  - Screen files: `HomeScreen.tsx`, `LiveTvScreen.tsx`, `ProfileScreen.tsx` (rendered on the `rewards` tab), `TravelScreen.tsx`, `VodScreen.tsx` (rendered on the `more` tab), and `WatchScreen.tsx` (exists in `src/screens/` but is not wired into `App.tsx`).
  - **Key gap between services and UI:** Typed service modules exist (`src/services/api.ts`, `auth.ts`, `vod.ts`, `gifts.ts`, `booking.ts`, `broadcast.ts`, `feedback.ts`, `location.ts`, `notifications.ts`, `youtube.ts`, `analytics.ts`), **but `App.tsx`, `ProfileScreen.tsx`, `TravelScreen.tsx`, and `VodScreen.tsx` mostly operate on hardcoded local state (`INITIAL_VIDEOS`, `MERCHANTS`, `TRAVEL_RESULTS`) instead of calling the live CMS APIs** (exceptions: `HomeScreen.tsx` and `LiveTvScreen.tsx` fetch `/api/youtube` and `/api/settings`, and `analytics.ts` posts `/api/analytics`).
  - **Navigation mismatch with December MVP:** December MVP requires 4 primary sections (**Explore, Partners, Rewards, Bookings**). Current `BottomNav.tsx` renders 5 prototype tabs (`home`, `live`, `rewards`, `travel`, `more`).
- **CMS / Admin App (`apps/cms`):**
  - Single-page client dashboard (`src/app/page.tsx`, ~2,415 lines) managing all tabs via React state (`dashboard`, `analytics`, `vod`, `gifts`, `notifications`, `locations`, `feedback`, `members`, `settings`).
  - `src/app/components/AdminSidebar.tsx` exists as a standalone component (306 lines) but is **not imported by `page.tsx`** (`page.tsx` renders its own inline `<aside>` sidebar).
  - Modular component `AnalyticsInsightsModule.tsx` is imported and rendered for the `analytics` tab.

### C. Backend and Database
- **Actual runtime persistence:** `apps/cms/src/lib/db.ts` uses a **local file-based JSON store (`apps/cms/data/db.json`)**, not PostgreSQL/Supabase.
  - Although `@supabase/supabase-js` (`^2.45.0`) is listed in `apps/cms/package.json` and `supabase/migrations/20240101000000_initial_schema.sql` defines a full Postgres + RLS schema, **zero application files import `@supabase/supabase-js` or connect to Postgres**.
  - On serverless platforms like Vercel, local filesystem writes to `apps/cms/data/db.json` are ephemeral (lost on cold starts/redeploys and not shared across instances).
- **Existing API Routes (`apps/cms/src/app/api/`):**
  - `POST /api/auth/login`, `POST /api/auth/register`, `GET|POST /api/auth/session`
  - `GET|POST /api/videos`, `GET|PUT|DELETE /api/videos/[id]`
  - `GET|POST /api/gifts`, `GET|PUT|DELETE /api/gifts/[id]` (need to verify `[id]` handlers if used)
  - `GET|POST /api/member-gifts`
  - `GET|POST /api/feedback`, `PUT /api/feedback/[id]`
  - `GET /api/members` (sanitized member directory)
  - `GET|POST /api/campaigns/locations`, `PUT|DELETE /api/campaigns/locations/[id]`
  - `GET|POST /api/campaigns/notifications`
  - `GET|PUT /api/settings`
  - `POST /api/upload` (writes multipart files to `public/uploads/`)
  - `GET /api/youtube` (YouTube Data API v3 with XML RSS + `realYoutubeContent.json` fallback)
  - `GET /api/audit`
  - `GET|POST /api/analytics`

### D. Authentication and Authorization
- Implemented in `apps/cms/src/lib/auth.ts`:
  - Supports `Bearer <token>` header or `ilc_auth_token` `httpOnly` cookie.
  - `requireAdmin(req)` checks `['admin', 'editor', 'super_admin'].includes(user.role)` and returns `401`/`403` on failure.
  - `requireMember(req)` checks valid active user.
  - **Roles currently supported:** `member`, `editor`, `admin`, `super_admin`. (December MVP specifies two staff roles: **Administrator** and **Content and Review Staff**).

### E. Security Review (Verified Findings)
1. **CRITICAL — Hardcoded Weak JWT/Token Secret & Non-Cryptographic Signing (`apps/cms/src/lib/auth.ts`):**
   - `JWT_SECRET = process.env.JWT_SECRET || 'ilc_secure_local_dev_secret_key_928198273'`.
   - Token "signature" is `Buffer.from(`${base64Payload}.${JWT_SECRET}`).toString('base64url').slice(0, 32)` — **not an HMAC (`crypto.createHmac`)**. Because `.slice(0, 32)` only captures the base64-encoded prefix of `base64Payload`, any payload longer than 24 bytes produces an identical 32-character signature prefix regardless of `JWT_SECRET` or payload suffix. **An attacker can forge arbitrary admin tokens.**
2. **CRITICAL — Plaintext Passwords (`apps/cms/src/lib/db.ts`, `data/db.json`):**
   - Passwords are stored and compared in plaintext (`user.password_hash !== body.password`, e.g. `admin123`, `member123`).
3. **CRITICAL — Prefilled Default Admin Credentials in Login UI (`apps/cms/src/app/page.tsx:23-24, 634-635`):**
   - `loginEmail` and `loginPassword` state default to `'admin@islandlivingchannel.tv'` and `'admin123'`, and the login card renders `Demo Staff Credentials: admin@islandlivingchannel.tv / admin123`.
4. **HIGH — Permissive CORS (`apps/cms/next.config.js:18-20`):**
   - `/api/:path*` sets `Access-Control-Allow-Origin: *` alongside `Access-Control-Allow-Credentials: true`.
5. **HIGH — Unvalidated `PUT /api/videos/[id]` & `PUT /api/settings` Payloads:**
   - Both routes pass `await req.json()` directly into `db.updateVideo` / `db.updateSettings` without server-side field allowlists or schema validation.
6. **HIGH — Ephemeral Local Filesystem Uploads (`apps/cms/src/app/api/upload/route.ts`):**
   - Writes uploaded MP4/images to `public/uploads/` on local disk, which does not persist on Vercel serverless deployments.
7. **MEDIUM — Sensitive Information in `db.json` & Prototype Signup:**
   - `apps/mobile/App.tsx` calls `authService.register(finalEmail, 'member123', finalName)` with a hardcoded password.

### F. Deployment Architecture
- **Verified in repo:**
  - `apps/mobile/app.json` & `eas.json`: Configured for EAS (`projectId: f6dac64c-f53f-4806-ab9b-3143a0e16e2a`, owner `haroldmartins-organization`, bundle ID `com.martinsoft.islandliving`).
  - `apps/mobile/package.json`: `deploy:web` exports static web via `expo export -p web` and deploys via `eas deploy --prod --non-interactive`.
  - No `vercel.json` or `.env` files are committed in the repo; only `.env.example` exists.
- **Needs Verification (external infrastructure):**
  - Vercel project settings, root directory (`apps/cms`), build commands, environment variables, and custom domain bindings for `admin.islandlivingchannel.tv` and `app.islandlivingchannel.tv`.
  - Cloudflare DNS records and SSL configuration for `islandlivingchannel.tv`.
  - Production Supabase project provisioning status.

---

## 2. Existing Functionality Classification

| Feature / Area | Status | Notes (Verified from Repo) |
|---|---|---|
| CMS VOD Management (API + UI) | **Working** (local JSON) | Upload, list, filter, publish/unpublish, delete work against `db.json`; needs YouTube URL/ID & location fields for Dec MVP. |
| CMS Analytics & Insights | **Working** (local JSON) | KPIs, membership growth chart, content ranking, promo table, recent activity, admin-only auth. |
| CMS Overview, Gifts, Feedback, Members, Audit | **Working** (local JSON) | Functional in `apps/cms` against `db.json`; includes Phase 1/post-MVP gift & geofence modules. |
| YouTube Feed Integration (`/api/youtube`) | **Working** | Fetches YouTube Data API v3 (if key set) or official RSS + `realYoutubeContent.json` fallback. |
| Mobile Explore / Home UI | **Partial** | Rich UI exists, but `App.tsx` uses static `INITIAL_VIDEOS` rather than live CMS `/api/videos` and lacks Region→Province→City filters and dedicated video detail route. |
| Mobile Auth / Profile / Feedback / Travel | **UI Only / Partial** | Screens render prototype state (`MERCHANTS`, `TRAVEL_RESULTS`, local `fb` state) without full backend persistence. |
| Mobile Navigation (4 Dec MVP Tabs) | **Partial / Mismatched** | Currently 5 tabs (`Home`, `Live`, `Rewards`, `Travel`, `More`) instead of `Explore`, `Partners`, `Rewards`, `Bookings`. |
| Supabase / Postgres Backend | **Missing (Runtime)** | SQL migration exists (`supabase/migrations/`), but runtime code uses `data/db.json` only. |
| Secure Auth (Hashing + HMAC/JWT + No Demo Defaults) | **Broken** | Plaintext passwords, broken signature verification, hardcoded `admin123` in login UI. |
| Partners Landing Page & Application Form | **Missing** | Not implemented in public app. |
| CMS Partner Application Management & Export | **Missing** | Not implemented in CMS. |
| CMS Category Management (CRUD + Visibility + Order) | **Missing** | Categories are static in `db.json` / `seed.sql` without CRUD endpoints or UI. |
| CMS Hierarchical Locations (Region → Province → City) | **Missing** | Only flat `campaign_locations` (geofence lat/lng/radius) exist. |
| Rewards Coming-Soon Page | **Missing** | Current `Rewards` tab shows active prototype pass/gift/merchant list (which Dec MVP forbids). |
| Bookings Coming-Soon Page | **Missing** | Current `Travel` tab shows prototype Otamigo search/results. |

---

## 3. Reusable Components and Services

- **Shared Package (`packages/shared`):** Validation pattern (`ValidationResult`), `UserProfile`/`UserRole`, `Video`, `VideoCategory`, `AuditEvent`, `AnalyticsEvent`, `YouTubeVideoItem`, `YouTubeWatchResponse`.
- **CMS (`apps/cms`):**
  - `src/app/globals.css`: Official ILC Palm Green (`#0E5A2A`), Deep Forest (`#083819`), Channel Red (`#E11D24`), Sun Gold (`#EAB308`), Editorial Canvas (`#F6F7F5`), card/table/badge/modal CSS classes.
  - `src/app/components/AdminSidebar.tsx`: Clean sidebar component (can be adopted/wired or kept aligned).
  - `src/app/api/youtube/route.ts`: Working YouTube URL/ID/RSS/API integration.
  - `src/lib/auth.ts`: `requireAdmin` middleware pattern (after fixing token signing & password hashing).
- **Mobile / Public Web (`apps/mobile`):**
  - Brand assets in `apps/mobile/assets/brand/` (`ilc-logo.png`, `ilc-dark.png`, `ilc-light.png`).
  - `src/components/YouTubeEmbed.tsx`, `VideoCard.tsx`, `CinematicHero.tsx`, `ILCButton.tsx`, `Header.tsx`, `BottomNav.tsx`.
  - `src/constants/uiTokens.ts` and `src/services/api.ts`, `youtube.ts`, `analytics.ts`.

---

## 4. Technical Debt

1. **Monolithic CMS Page:** `apps/cms/src/app/page.tsx` is 2,400+ lines with inline sidebar duplicating `AdminSidebar.tsx`.
2. **Disconnected Service Layer in Mobile:** `apps/mobile/src/services/*` are largely bypassed by hardcoded constants in `App.tsx` and `prototypeTheme.ts`.
3. **Database Abstraction Missing:** `db.ts` directly mutates an in-memory/JSON file, blocking multi-instance production hosting on Vercel.
4. **Root Scratch Files:** `scratch_extract_shorts.js`, `scratch_reels.js`, `scratch_check_channel.js`, and `Island Living Channel – Phase 1 Prototype.html` sit at repo root.

---

## 5. Security Findings Summary

| Severity | Finding | Location | Required Action |
|---|---|---|---|
| **P0** | Token signature truncation allows forging admin tokens | `apps/cms/src/lib/auth.ts` | Replace with standard HMAC-SHA256 (`crypto.createHmac` + `timingSafeEqual`) or `jose` JWT with required `JWT_SECRET` env var. |
| **P0** | Plaintext password storage & comparison | `apps/cms/src/lib/db.ts` | Hash passwords with `crypto.scrypt` / `bcryptjs` or delegate auth to Supabase Auth. |
| **P0** | Hardcoded admin email & password in login UI | `apps/cms/src/app/page.tsx` | Remove prefilled credentials and demo credential banner in production builds. |
| **P0** | JSON file DB is non-persistent on Vercel | `apps/cms/src/lib/db.ts` | Migrate runtime persistence to Supabase Postgres before production launch. |
| **P1** | `Access-Control-Allow-Origin: *` with credentials | `apps/cms/next.config.js` | Restrict CORS origins via env-configured allowlist (`app.islandlivingchannel.tv`, `admin.islandlivingchannel.tv`, local dev). |
| **P1** | Unvalidated `PUT` bodies on `/api/videos/[id]` & `/api/settings` | `apps/cms/src/app/api/` | Add server-side field allowlists and validation. |
| **P1** | Publicly accessible `POST /api/analytics` without rate limit | `apps/cms/src/app/api/analytics/route.ts` | Add basic rate limiting / payload size bounds; enforce same on public Partner Application `POST`. |

---

## 6. Infrastructure Requirements

1. **Database:** Hosted **Supabase PostgreSQL** project with reviewed migrations (`20240101000000_initial_schema.sql` + December MVP additive migrations for hierarchical locations and `partner_applications`).
2. **Hosting — CMS (`admin.islandlivingchannel.tv`):** Vercel project pointing to `apps/cms` (with `packages/shared` build), configured with `JWT_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `YOUTUBE_API_KEY` (optional), and `ALLOWED_ORIGINS`.
3. **Hosting — Public App (`app.islandlivingchannel.tv`):** Either EAS Web Hosting (`expo export -p web` / `eas deploy --prod`) or Vercel static deployment, configured with `EXPO_PUBLIC_API_URL=https://admin.islandlivingchannel.tv/api`.
4. **DNS (Cloudflare):** CNAME/A records for `app.islandlivingchannel.tv` and `admin.islandlivingchannel.tv` only, leaving root `islandlivingchannel.tv` and `www.islandlivingchannel.tv` untouched.

---

## 7. Recommended Changes (December MVP Scope)

- **Security & Persistence (P0):** Fix `auth.ts` signing/password hashing, remove hardcoded login defaults, connect `db.ts` / data layer to Supabase Postgres (keeping local JSON fallback only for local dev/tests when Supabase env vars are absent).
- **Data Model Extensions (P1):** Add `regions`, `provinces`, `cities` (Region → Province → City), `partner_applications` + `partner_application_status_history` (with `Pending`, `Under Review`, `Additional Information Requested`, `Approved`, `Rejected`), and extend `videos` with YouTube URL/ID + location foreign keys and `video_categories` with `is_visible` and `sort_order`.
- **Public App (`apps/mobile`, P1):** Align primary navigation to 4 tabs (**Explore, Partners, Rewards, Bookings**); wire **Explore** to live CMS `/api/videos`, categories, and Region→Province→City filters with YouTube playback and detail view; build **Partners** landing page + Partner Application form; replace prototype **Rewards** and **Bookings** screens with honest Coming Soon pages.
- **Admin CMS (`apps/cms`, P1):** Enforce two clear roles (**Administrator** and **Content and Review Staff**) on the backend; update Overview KPIs; extend Video Management (YouTube URL/ID, category, Region→Province→City, featured, archive); add Category Management, Hierarchical Location Management, and Partner Application Management + safe CSV export.

---

## 8. Risks and Blockers

1. **Auth & Database Production Readiness (Critical Blocker):** Current `auth.ts` + `db.json` cannot be safely deployed to `admin.islandlivingchannel.tv` without fixing token signing, password hashing, and Postgres persistence.
2. **Vercel & Cloudflare Access (External Dependency):** Production deployment requires verified access to Vercel, Supabase, and Cloudflare DNS for `islandlivingchannel.tv` without disrupting `www.islandlivingchannel.tv`.
3. **Scope Creep from Phase 1 Prototype:** `apps/mobile` currently exposes prototype loyalty/QR passes, welcome gifts, and Otamigo booking flows that are explicitly **out of scope** for December 18 and must be replaced by clean Coming Soon pages.
4. **Tight Timeline (Dec 5 – Dec 18, 13 days):** Requires strict P0/P1 focus and avoiding unnecessary rewrites.

---

## 9. Explicit List of Features That Should NOT Be Rewritten

- Monorepo structure (`apps/cms`, `apps/mobile`, `packages/shared`).
- Existing CMS visual design system (`globals.css` ILC Palm Green/White/Neutral tokens, `.card`, `.data-table`, `.badge`, `.modal-overlay`).
- Working `/api/youtube` route and `YouTubeEmbed.tsx` playback component.
- Existing `AnalyticsInsightsModule.tsx` and `/api/analytics` aggregation logic (keep intact as an additive CMS module).
- Existing `packages/shared` build pipeline and test suites (`tests/backend.test.mjs`, `tests/e2e-api.test.mjs`).
- Existing `supabase/migrations/20240101000000_initial_schema.sql` foundation (extend via additive migrations rather than replacing).
