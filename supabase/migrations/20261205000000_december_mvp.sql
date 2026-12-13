-- ====================================================================
-- Island Living Digital — December 2026 MVP Additive Migration
-- Client: Island Living Channel (ILC) | Technical Partner: Martinsoft
-- ====================================================================

-- 1. UPDATE ADMIN_ROLES CHECK TO SUPPORT 'staff' (Content & Review Staff)
ALTER TABLE public.admin_roles DROP CONSTRAINT IF EXISTS admin_roles_role_check;
ALTER TABLE public.admin_roles
  ADD CONSTRAINT admin_roles_role_check CHECK (role IN ('staff', 'editor', 'admin', 'super_admin'));

CREATE OR REPLACE FUNCTION public.is_admin_or_editor(user_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = user_uuid
      AND role IN ('staff', 'editor', 'admin', 'super_admin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. HIERARCHICAL LOCATIONS: REGION -> PROVINCE -> CITY
CREATE TABLE IF NOT EXISTS public.regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active regions"
  ON public.regions FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_editor(auth.uid()));

CREATE POLICY "Admins can manage regions"
  ON public.regions FOR ALL
  TO authenticated
  USING (public.is_admin_or_editor(auth.uid()));

CREATE TABLE IF NOT EXISTS public.provinces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id UUID NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_region_province UNIQUE (region_id, name)
);

CREATE INDEX IF NOT EXISTS idx_provinces_region_id ON public.provinces(region_id);

ALTER TABLE public.provinces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active provinces"
  ON public.provinces FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_editor(auth.uid()));

CREATE POLICY "Admins can manage provinces"
  ON public.provinces FOR ALL
  TO authenticated
  USING (public.is_admin_or_editor(auth.uid()));

CREATE TABLE IF NOT EXISTS public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id UUID NOT NULL REFERENCES public.provinces(id) ON DELETE RESTRICT,
  region_id UUID NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_province_city UNIQUE (province_id, name)
);

CREATE INDEX IF NOT EXISTS idx_cities_province_id ON public.cities(province_id);
CREATE INDEX IF NOT EXISTS idx_cities_region_id ON public.cities(region_id);

ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active cities"
  ON public.cities FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_editor(auth.uid()));

CREATE POLICY "Admins can manage cities"
  ON public.cities FOR ALL
  TO authenticated
  USING (public.is_admin_or_editor(auth.uid()));

-- 3. EXTEND VIDEO_CATEGORIES WITH VISIBILITY & SORT ORDER
ALTER TABLE public.video_categories
  ADD COLUMN IF NOT EXISTS is_visible BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;

-- 4. EXTEND VIDEOS WITH YOUTUBE & HIERARCHICAL LOCATION REFERENCES
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS youtube_url TEXT,
  ADD COLUMN IF NOT EXISTS youtube_video_id TEXT,
  ADD COLUMN IF NOT EXISTS region_id UUID REFERENCES public.regions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS province_id UUID REFERENCES public.provinces(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_videos_status ON public.videos(status);
CREATE INDEX IF NOT EXISTS idx_videos_location ON public.videos(region_id, province_id, city_id);

-- 5. PARTNER APPLICATIONS & STATUS HISTORY
CREATE TABLE IF NOT EXISTS public.partner_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL,
  business_category TEXT NOT NULL,
  owner_representative TEXT NOT NULL,
  email TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  business_address TEXT NOT NULL,
  region_id UUID NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  province_id UUID NOT NULL REFERENCES public.provinces(id) ON DELETE RESTRICT,
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  business_description TEXT NOT NULL,
  social_url TEXT,
  website_url TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Under Review', 'Additional Information Requested', 'Approved', 'Rejected')
  ),
  internal_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_partner_applications_status ON public.partner_applications(status);
CREATE INDEX IF NOT EXISTS idx_partner_applications_email ON public.partner_applications(lower(email));
CREATE INDEX IF NOT EXISTS idx_partner_applications_created_at ON public.partner_applications(created_at DESC);

ALTER TABLE public.partner_applications ENABLE ROW LEVEL SECURITY;

-- Public visitors can submit applications only with Pending status and no internal notes
CREATE POLICY "Public can submit partner applications"
  ON public.partner_applications FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'Pending' AND internal_notes IS NULL);

-- Only authorized staff/admins can read or update partner applications
CREATE POLICY "Staff and admins can view partner applications"
  ON public.partner_applications FOR SELECT
  TO authenticated
  USING (public.is_admin_or_editor(auth.uid()));

CREATE POLICY "Staff and admins can update partner applications"
  ON public.partner_applications FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_editor(auth.uid()))
  WITH CHECK (public.is_admin_or_editor(auth.uid()));

CREATE TABLE IF NOT EXISTS public.partner_application_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.partner_applications(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL CHECK (
    new_status IN ('Pending', 'Under Review', 'Additional Information Requested', 'Approved', 'Rejected')
  ),
  internal_notes TEXT,
  changed_by UUID REFERENCES auth.users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_partner_app_history_app_id
  ON public.partner_application_status_history(application_id, changed_at DESC);

ALTER TABLE public.partner_application_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff and admins can view application status history"
  ON public.partner_application_status_history FOR SELECT
  TO authenticated
  USING (public.is_admin_or_editor(auth.uid()));

CREATE POLICY "Staff and admins can insert application status history"
  ON public.partner_application_status_history FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_editor(auth.uid()));

-- 6. SEED DECEMBER MVP CATEGORIES & BACOLOD / NEGROS OCCIDENTAL HIERARCHY
INSERT INTO public.video_categories (name, slug, description, is_visible, sort_order) VALUES
  ('Travel', 'travel', 'Coastal escapes, island routes, and travel features', true, 1),
  ('Food', 'food', 'Local dining, heritage delicacies, and culinary trails', true, 2),
  ('Lifestyle', 'lifestyle', 'Island living, design, wellness, and hospitality', true, 3),
  ('Culture & Heritage', 'culture-heritage', 'Ancestral homes, local crafts, and traditions', true, 4),
  ('Events', 'events', 'Festivals, cultural gatherings, and live coverage', true, 5),
  ('Local Experiences', 'local-experiences', 'Guided tours, artisan workshops, and community spots', true, 6)
ON CONFLICT (slug) DO UPDATE SET
  is_visible = EXCLUDED.is_visible,
  sort_order = EXCLUDED.sort_order;

INSERT INTO public.regions (id, name, slug, is_active, sort_order) VALUES
  ('11111111-1111-4111-8111-111111111101', 'Negros Island Region / Western Visayas', 'negros-western-visayas', true, 1),
  ('11111111-1111-4111-8111-111111111102', 'Central Visayas', 'central-visayas', true, 2)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.provinces (id, region_id, name, slug, is_active, sort_order) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Negros Occidental', 'negros-occidental', true, 1),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Iloilo', 'iloilo', true, 2),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Cebu', 'cebu', true, 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.cities (id, province_id, region_id, name, slug, is_active, sort_order) VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Bacolod City', 'bacolod-city', true, 1),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Silay City', 'silay-city', true, 2),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Talisay City', 'talisay-city', true, 3),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Sipalay City', 'sipalay-city', true, 4),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Iloilo City', 'iloilo-city', true, 5),
  ('33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Cebu City', 'cebu-city', true, 6)
ON CONFLICT (slug) DO NOTHING;
