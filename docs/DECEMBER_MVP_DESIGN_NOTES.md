# December 2026 MVP — Design Decisions & Reusable UI Patterns

**Project:** Island Living Channel Digital  
**Design Baseline:** `DESIGN_SYSTEM.md` (Official ILC Logo-Derived Palette)

---

## 1. Visual Identity & Tokens
We preserve and share the official Island Living Channel palette across both the public web/mobile app (`apps/mobile`) and Admin CMS (`apps/cms`):
- **Palm Green (Primary Brand):** `#0E5A2A` (`--palm-green`)
- **Deep Forest (Primary Headings / Contrast):** `#083819` (`--palm-dark` / `--deep-ocean`)
- **Channel Red (Broadcast / Live / Destructive Accent):** `#E11D24` (`--channel-red`)
- **Sun Gold (Featured / Highlight Trim):** `#EAB308` / `#FACC15`
- **Clean Surface (Cards & Nav):** `#FFFFFF`
- **Editorial Canvas:** `#F6F7F5` (`--surface-alt`)
- **Ink / Muted Text / Hairline Border:** `#141F18` / `#57635B` / `#E2E7E3`

## 2. Public Application Layout (`apps/mobile`)
- **Primary Navigation (4 Tabs):**
  1. **Explore** — Editorial hero for Featured content, horizontal category pills (driven by CMS visible categories), hierarchical location filter bar (`Region → Province → City` defaulting to all or Bacolod City / Negros Occidental), and responsive video cards opening a clean Video Detail & YouTube Player view.
  2. **Partners** — Concise value proposition for Bacolod & Negros Occidental local businesses, clear "Apply as a Partner" CTA, and a mobile-first Partner Application Form with inline field validation and submission confirmation.
  3. **Rewards** — Clean, honest Coming Soon view introducing the upcoming ILC member privileges proposition with zero nonfunctional wallets, point counters, or redemption controls.
  4. **Bookings** — Clean, honest Coming Soon view introducing future curated island stays and travel discovery with zero fake inventory or reservation forms.
- **Responsive Scaling:** Mobile-first container adapting cleanly from 375px mobile screens to tablet and desktop web viewports (`maxWidth: 430` phone frame or responsive centered editorial grid on wide web).

## 3. Admin Dashboard Layout (`apps/cms`)
- **Sidebar Navigation:** Preserves existing 260px desktop sidebar with responsive mobile drawer/header support and role-aware visibility (backend-enforced):
  - **Main:** Overview, Analytics & Insights
  - **Content:** VOD Library (with YouTube & Location metadata), Categories, Locations (Region → Province → City)
  - **Operations:** Partner Applications (with status workflow, internal notes, CSV export)
  - **Administration (Admin only):** Staff Users & Permissions, Integration Settings & Audit Trail
  - *(Existing Welcome Gifts, Announcements, Geofences, Feedback, and Member Directory remain preserved for backward compatibility.)*
- **Data Tables & Forms:** Reuse `.card`, `.data-table`, `.badge`, `.input-field`, `.btn`, and `.modal-overlay` from `apps/cms/src/app/globals.css`.
