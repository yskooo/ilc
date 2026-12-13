# December 2026 MVP — Prioritized Implementation Plan

**Project:** Island Living Channel Digital  
**Target Launch:** December 18, 2026  
**Primary Market:** Bacolod City and Negros Occidental, Philippines  

## Priority Legend
- **P0 – Production Critical:** Security, authentication, authorization, database integrity, deployment blockers.
- **P1 – Launch Required:** Explore, video discovery, CMS management, partner applications, and core navigation.
- **P2 – Launch Polish:** Responsive improvements, accessibility, error handling, performance, and visual refinement.
- **P3 – Future Scope:** Merchant accounts, loyalty, hotel bookings, payment integration, native app expansion (explicitly excluded from Dec 18 release).

---

## P0 — Production Critical (Security & Database Foundations)

| Task ID | Description | App / Package | Relevant Files | Dependencies | Est. Effort | Acceptance Criteria | Testing Requirements | Status |
|---|---|---|---|---|---|---|---|---|
| **P0-1** | Fix cryptographic token signing (`HMAC-SHA256` with `timingSafeEqual`) & enforce `JWT_SECRET` in production | `apps/cms` | `apps/cms/src/lib/auth.ts` | None | 2h | Forged/tampered tokens are rejected; production startup/signing rejects missing `JWT_SECRET`. | Unit tests for token sign/verify & tamper rejection | Pending |
| **P0-2** | Implement `scrypt` password hashing with salt & backward-safe verification | `apps/cms` | `apps/cms/src/lib/auth.ts`, `apps/cms/src/lib/db.ts` | P0-1 | 2h | No plaintext passwords stored for newly created/migrated users; `scrypt` verified via `timingSafeEqual`. | Unit & E2E login/register tests | Pending |
| **P0-3** | Remove hardcoded admin email/password defaults & demo credential banner from CMS login UI | `apps/cms` | `apps/cms/src/app/page.tsx` | None | 0.5h | Login inputs start empty; no hardcoded `admin123` in client bundle. | Inspect `page.tsx` & built client JS | Pending |
| **P0-4** | Restrict API CORS origins via `ALLOWED_ORIGINS` env allowlist & validate `PUT` payloads | `apps/cms` | `apps/cms/next.config.js`, `apps/cms/src/app/api/videos/[id]/route.ts`, `apps/cms/src/app/api/settings/route.ts` | None | 1.5h | Wildcard `*` with credentials removed; `PUT` routes validate allowed fields. | E2E API tests for invalid payloads | Pending |
| **P0-5** | Create additive Supabase Postgres migration for December MVP (`regions`, `provinces`, `cities`, `partner_applications`, `partner_application_status_history`, `video_categories` visibility/order, `videos` YouTube/location columns) | `supabase` | `supabase/migrations/20261205000000_december_mvp.sql`, `supabase/seed.sql` | None | 3h | Valid SQL with FKs, indexes, constraints, and RLS policies; Bacolod City & Negros Occidental seeded. | SQL syntax & schema review | Pending |
| **P0-6** | Implement dual-mode repository adapter (`SupabaseStore` when Supabase env vars are set + `JsonStore` fallback for local dev/test) & add basic rate limiting | `apps/cms`, `packages/shared` | `apps/cms/src/lib/db.ts`, `apps/cms/src/lib/rateLimit.ts`, `packages/shared/src/types/index.ts`, `packages/shared/src/validation/index.ts` | P0-5 | 6h | All MVP entities work identically against Supabase Postgres (production) and local JSON (dev/CI). | `npm test` + `tests/e2e-api.test.mjs` | Pending |

---

## P1 — Launch Required (Core Public App & CMS Workflows)

| Task ID | Description | App / Package | Relevant Files | Dependencies | Est. Effort | Acceptance Criteria | Testing Requirements | Status |
|---|---|---|---|---|---|---|---|---|
| **P1-1** | Align public app navigation to 4 sections: **Explore**, **Partners**, **Rewards**, **Bookings** | `apps/mobile` | `apps/mobile/src/constants/prototypeTheme.ts`, `apps/mobile/src/components/BottomNav.tsx`, `apps/mobile/App.tsx` | None | 2h | Exactly 4 tabs rendered; navigation works on mobile & desktop web. | Manual/responsive viewport check | Pending |
| **P1-2** | Build **Explore** discovery experience connected to live CMS `/api/videos`, categories, and `Region → Province → City` filters + video detail modal/view + YouTube playback & error fallback | `apps/mobile`, `apps/cms` | `apps/mobile/src/screens/ExploreScreen.tsx` (or updated `HomeScreen.tsx`), `apps/mobile/src/services/vod.ts`, `apps/cms/src/app/api/locations/route.ts` | P0-6 | 6h | Featured + recent videos load from API; category & location filters work; invalid YouTube IDs show graceful fallback; view/open event tracked. | E2E API + UI state tests | Pending |
| **P1-3** | Build **Partners** landing page + **Business Application Form** with client & server validation, duplicate prevention, and confirmation | `apps/mobile`, `apps/cms`, `packages/shared` | `apps/mobile/src/screens/PartnersScreen.tsx`, `apps/cms/src/app/api/partner-applications/route.ts`, `packages/shared/src/validation/index.ts` | P0-6 | 5h | All 10 required + 2 optional fields validated; duplicate email/business within window prevented; confirmation shown; rate-limited. | Unit validation + E2E API submission & duplicate tests | Pending |
| **P1-4** | Replace prototype **Rewards** & **Bookings** screens with polished **Coming Soon** pages | `apps/mobile` | `apps/mobile/src/screens/RewardsComingSoonScreen.tsx`, `apps/mobile/src/screens/BookingsComingSoonScreen.tsx`, `apps/mobile/App.tsx` | P1-1 | 2h | No fake points balances, wallets, redemptions, live hotel inventory, or reservation controls exposed. | Visual & navigation check | Pending |
| **P1-5** | Enforce 2-role CMS RBAC (**Administrator** vs. **Content and Review Staff**) on all API routes & user management endpoint | `apps/cms`, `packages/shared` | `apps/cms/src/lib/auth.ts`, `apps/cms/src/app/api/admin/users/route.ts`, `apps/cms/src/app/page.tsx` | P0-1, P0-2 | 3h | `staff` cannot access user admin or sensitive settings; `admin` has full access; enforced server-side. | E2E RBAC 403 tests | Pending |
| **P1-6** | Extend CMS **Overview** & **Video Management** (YouTube URL/ID, thumbnail, category, Region→Province→City, featured, archive/delete) | `apps/cms` | `apps/cms/src/app/page.tsx`, `apps/cms/src/app/api/videos/route.ts`, `apps/cms/src/app/api/videos/[id]/route.ts` | P0-6, P1-5 | 4h | Overview shows real published videos, total applications, pending applications; staff can create/edit/publish/unpublish/archive videos with YouTube IDs & locations. | E2E API + CMS build check | Pending |
| **P1-7** | Add CMS **Category Management** (create, edit, visibility toggle, sort order) & **Hierarchical Location Management** (`Region → Province → City`) | `apps/cms` | `apps/cms/src/app/api/categories/route.ts`, `apps/cms/src/app/api/locations/route.ts`, `apps/cms/src/app/components/CategoriesLocationsModule.tsx`, `apps/cms/src/app/page.tsx` | P0-6, P1-5 | 4h | Categories & locations manageable without code changes; invalid parent-child location links rejected. | E2E API validation + UI verification | Pending |
| **P1-8** | Add CMS **Partner Application Management** (list, search/filter, detail drawer, status transitions, internal notes, audit history, safe CSV export) | `apps/cms` | `apps/cms/src/app/api/partner-applications/route.ts`, `apps/cms/src/app/api/partner-applications/[id]/route.ts`, `apps/cms/src/app/components/PartnerApplicationsModule.tsx`, `apps/cms/src/app/page.tsx` | P1-3, P1-5 | 5h | Staff can inspect, update statuses (`Pending`, `Under Review`, `Additional Information Requested`, `Approved`, `Rejected`), add internal notes (never exposed publicly), and export safe CSV. | E2E API + RBAC + CSV export tests | Pending |

---

## P2 — Launch Polish & Deployment Readiness

| Task ID | Description | App / Package | Relevant Files | Dependencies | Est. Effort | Acceptance Criteria | Testing Requirements | Status |
|---|---|---|---|---|---|---|---|---|
| **P2-1** | Responsive QA across Mobile (375px), Tablet (768px), Laptop (1280px), Desktop (1440px+) | `apps/mobile`, `apps/cms` | `apps/cms/src/app/globals.css`, `apps/mobile/src/screens/*` | P1-1..P1-8 | 3h | No horizontal overflow, clipped text, or broken player sizing. | Viewport inspection + `DECEMBER_MVP_QA_REPORT.md` | Pending |
| **P2-2** | Production deployment & handover documentation (`DECEMBER_MVP_DEPLOYMENT.md`, `DECEMBER_MVP_HANDOVER.md`, `DECEMBER_MVP_QA_REPORT.md`) | `docs` | `docs/DECEMBER_MVP_*.md`, `.env.example` | P1-8, P2-1 | 3h | Complete env reference (no secrets), migration steps, DNS checklist, admin guide, and QA report. | Full `npm run typecheck`, `npm run build`, `npm test`, `e2e-api.test.mjs` | Pending |

---

## P3 — Explicitly Out of Scope (Post-December 18)
- Merchant accounts, merchant dashboards, and self-serve campaigns.
- Customer accounts, loyalty points, wallets, and voucher redemptions.
- Otamigo live hotel inventory, reservations, and payment gateways.
- Native iOS / Android store builds.
