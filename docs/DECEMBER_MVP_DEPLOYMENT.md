# December 2026 MVP — Production Deployment Guide

**Client:** Island Living Channel (ILC)  
**Technical Partner:** Martinsoft  
**Target Domains:**
- Public Application: `app.islandlivingchannel.tv`
- Admin Dashboard & API: `admin.islandlivingchannel.tv`
- Corporate Website (must remain untouched): `www.islandlivingchannel.tv` / `www.islandlivingchannel.com`

---

## 1. Pre-Deployment Verification Checklist
1. Confirm a hosted **Supabase PostgreSQL** project is provisioned.
2. Apply database migrations in order via Supabase SQL Editor or CLI:
   - `supabase/migrations/20240101000000_initial_schema.sql`
   - `supabase/migrations/20261205000000_december_mvp.sql`
   - Optional initial seed: `supabase/seed.sql` (non-production sample categories/videos).
3. Provision the first production **Administrator** account securely via Supabase Auth + `admin_roles` (`role = 'super_admin'` or `'admin'`), or via `POST /api/admin/users` after initial admin bootstrap. Do not use `admin123` in production.

---

## 2. Environment Variable Reference (No Secrets Committed)

### Admin CMS & API (`apps/cms` on Vercel)
| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `JWT_SECRET` | **Yes (P0)** | Cryptographically random 32+ character secret used for HMAC-SHA256 session signing. Production signing fails if missing or left at dev default. |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes (P0)** | Supabase project URL (`https://<project-ref>.supabase.co`). |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes (P0)** | Server-only Supabase service-role key (never prefix with `NEXT_PUBLIC_` or `EXPO_PUBLIC_`). |
| `ALLOWED_ORIGINS` | Yes | Comma-separated origin allowlist, e.g. `https://app.islandlivingchannel.tv,https://admin.islandlivingchannel.tv` |
| `YOUTUBE_CHANNEL_ID` | Optional | Official ILC channel ID (`UCXATr97RfU6NQna9WPOgWlA`) |
| `YOUTUBE_API_KEY` | Optional | Server-only YouTube Data API v3 key |

### Public Web / Mobile App (`apps/mobile`)
| Variable | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | **Yes** | `https://admin.islandlivingchannel.tv/api` |

---

## 3. Build & Hosting Configuration

### A. Admin CMS (`admin.islandlivingchannel.tv` — Vercel)
- **Framework Preset:** Next.js
- **Root Directory:** Repository root (or `apps/cms` with workspace build)
- **Install Command:** `npm install`
- **Build Command:** `npm run build` (builds `@ilc/shared` and `apps/cms`)
- **Output Directory:** `apps/cms/.next`

### B. Public Application (`app.islandlivingchannel.tv`)
- **Build Command:** `npm run --prefix packages/shared build && npm run --prefix apps/mobile build`
- **Output Directory:** `apps/mobile/dist`
- **Deployment:** Deploy `apps/mobile/dist` to Vercel static hosting or via `npm run deploy:mobile-web` (EAS Web Hosting).

---

## 4. Cloudflare DNS Changes (Confirm Before Modifying Live DNS)
Do **not** modify root `@` or `www` records for `islandlivingchannel.tv` or `islandlivingchannel.com`. Add only:
- `CNAME` `admin` → Vercel target (`cname.vercel-dns.com`), Proxied / Full (Strict) SSL
- `CNAME` `app` → Vercel or EAS Web target, Proxied / Full (Strict) SSL

---

## 5. Post-Deployment Smoke Checks
1. Verify `https://www.islandlivingchannel.tv/` loads normally.
2. Verify `https://admin.islandlivingchannel.tv/` renders login screen with empty fields (no demo credentials).
3. Sign in as Administrator → verify Overview, VOD Library, Categories, Locations, Partner Applications, and Staff & Permissions.
4. Verify `https://app.islandlivingchannel.tv/` renders 4 tabs (**Explore, Partners, Rewards, Bookings**).
5. Publish a YouTube video in CMS → confirm it appears in **Explore** and plays via YouTube embed.
6. Submit a test Partner Application → confirm it appears in CMS **Partner Applications** and update its status.
