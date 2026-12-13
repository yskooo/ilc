# December 2026 MVP — Operational & Administrative Handover

**Client:** Island Living Channel (ILC)  
**Technical Partner:** Martinsoft  
**Target Market:** Bacolod City & Negros Occidental, Philippines

---

## 1. Admin User Guide (`apps/cms`)

### Roles & Access Control
1. **Administrator (`admin` / `super_admin`):**
   - Full access to all content, partner applications, hierarchical locations (`Region → Province → City`), staff user provisioning (`Staff & Permissions`), and `Integration & Audit` settings.
2. **Content and Review Staff (`staff` / `editor`):**
   - Can create, edit, publish/unpublish, and archive videos; manage categories; and review Partner Applications (update statuses and add internal notes).
   - Blocked at the API layer (`403 Forbidden`) from creating/suspending staff users, modifying location hierarchy, or changing global settings.

### Content Management Workflow
1. **Manage Categories:** Go to **Categories** to create categories, adjust sort order, or toggle visibility.
2. **Manage Locations:** Go to **Locations** (Administrator only) to add Regions, Provinces, and Cities (`Region → Province → City`).
3. **Publish YouTube Videos:** Go to **VOD Library → + Upload New Video**, paste a YouTube URL or 11-character video ID, select Category, Region, Province, City, and set status to **Published** (optionally check **Featured**).
4. **Review Partner Applications:** Go to **Partner Applications**, filter by status (`Pending`, `Under Review`, `Additional Information Requested`, `Approved`, `Rejected`), click **Review**, update status and internal notes (never exposed publicly), or click **Export CSV**.

---

## 2. Public Application Overview (`apps/mobile`)
Four primary sections:
1. **Explore:** Featured & recently published videos, category chips, `Region → Province → City` filters, and YouTube playback modal.
2. **Partners:** Business partnership landing page + **Apply as a Partner** application form.
3. **Rewards:** Coming Soon overview (no wallets, points, or redemptions in December MVP).
4. **Bookings:** Coming Soon overview (no live hotel inventory or Otamigo booking in December MVP).

---

## 3. Known Limitations & Future Integration Requirements
- **Local JSON Fallback:** When `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are not set, the CMS uses `apps/cms/data/db.json` for local development and automated tests. Production deployments on Vercel **must** configure Supabase Postgres.
- **YouTube View Analytics:** Application-level video opens (`video_viewed`) are tracked in `/api/analytics`. External YouTube channel view counts require `YOUTUBE_API_KEY`.
- **Out-of-Scope Modules (Post-December 18):** Merchant portals, customer accounts/loyalty points, Otamigo hotel inventory/reservations, payment gateways, and native store builds.
