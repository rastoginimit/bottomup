-- ============================================================================
-- BottomUp — Complete PostgreSQL Schema, Haversine Geo Functions & Hardened RLS
-- Australia-First Dish-Level Culinary Discovery, Smart Direct Ordering & B2B
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Core Tables (with URL & Format CHECK Constraints)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.restaurants (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  suburb TEXT NOT NULL,
  city TEXT NOT NULL CHECK (city IN ('Sydney', 'Melbourne')),
  state TEXT NOT NULL CHECK (state IN ('NSW', 'VIC')),
  postcode TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  cuisine_types TEXT[] NOT NULL DEFAULT '{}',
  venue_rating NUMERIC(2,1) NOT NULL CHECK (venue_rating >= 1.0 AND venue_rating <= 5.0),
  venue_review_count INTEGER NOT NULL DEFAULT 0,
  price_tier SMALLINT NOT NULL CHECK (price_tier BETWEEN 1 AND 4),
  hero_gradient TEXT NOT NULL,
  signature_story TEXT NOT NULL,
  direct_order_available BOOLEAN NOT NULL DEFAULT TRUE,
  prep_time_minutes INTEGER NOT NULL DEFAULT 25,
  minimum_direct_order_aud NUMERIC(6,2) NOT NULL DEFAULT 20.00 CHECK (minimum_direct_order_aud >= 0 AND minimum_direct_order_aud <= 120),
  direct_delivery_flat_fee_aud NUMERIC(6,2) NOT NULL DEFAULT 3.90 CHECK (direct_delivery_flat_fee_aud >= 0 AND direct_delivery_flat_fee_aud <= 19.90),
  direct_order_url TEXT CHECK (direct_order_url IS NULL OR direct_order_url ~ '^https://'),
  direct_promo_note TEXT CHECK (direct_promo_note IS NULL OR char_length(direct_promo_note) <= 180),
  abn TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,40}$'),
  email TEXT NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 5 AND 160),
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  handle TEXT NOT NULL UNIQUE CHECK (handle ~ '^@[a-z0-9_]{2,40}$'),
  avatar_initials TEXT NOT NULL CHECK (char_length(avatar_initials) BETWEEN 1 AND 4),
  password_hash TEXT NOT NULL CHECK (password_hash ~ '^scrypt:[0-9]+:[0-9]+:[0-9]+:[0-9a-f]+:[0-9a-f]+$'),
  role TEXT NOT NULL CHECK (role IN ('diner', 'restaurant_owner')),
  home_city TEXT NOT NULL DEFAULT 'Sydney' CHECK (home_city IN ('Sydney', 'Melbourne')),
  managed_restaurant_id TEXT REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  bio TEXT CHECK (bio IS NULL OR char_length(bio) <= 280),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT app_users_role_restaurant_check CHECK (
    (role = 'diner' AND managed_restaurant_id IS NULL)
    OR (role = 'restaurant_owner' AND managed_restaurant_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  canonical_dish_slug TEXT NOT NULL,
  canonical_dish_name TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Starters',
    'Signature Mains',
    'Curries & Bowls',
    'Breads & Sides',
    'Desserts & Drinks'
  )),
  base_price_aud NUMERIC(6,2) NOT NULL CHECK (base_price_aud >= 0),
  dish_rating NUMERIC(2,1) NOT NULL DEFAULT 0.0,
  review_count INTEGER NOT NULL DEFAULT 0,
  taste_avg NUMERIC(2,1) NOT NULL DEFAULT 0.0,
  portion_avg NUMERIC(2,1) NOT NULL DEFAULT 0.0,
  value_avg NUMERIC(2,1) NOT NULL DEFAULT 0.0,
  spice_accuracy_avg NUMERIC(2,1) NOT NULL DEFAULT 0.0,
  spice_level SMALLINT NOT NULL DEFAULT 1 CHECK (spice_level BETWEEN 0 AND 3),
  dietary_tags TEXT[] NOT NULL DEFAULT '{}',
  top_sentiment_tags TEXT[] NOT NULL DEFAULT '{}',
  constructive_tags TEXT[] NOT NULL DEFAULT '{}',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  prep_time_minutes INTEGER NOT NULL DEFAULT 20,
  plate_illustration TEXT NOT NULL DEFAULT 'curry-bowl',
  image_url TEXT CHECK (image_url IS NULL OR image_url ~ '^https://' OR image_url ~ '^/[^/]'),
  recipe_updated_at TIMESTAMPTZ,
  recipe_update_changelog TEXT CHECK (recipe_update_changelog IS NULL OR char_length(recipe_update_changelog) <= 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.dish_reviews (
  id TEXT PRIMARY KEY DEFAULT ('rev_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  menu_item_id TEXT NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  reviewer_user_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
  reviewer_name TEXT NOT NULL CHECK (char_length(reviewer_name) BETWEEN 1 AND 80),
  reviewer_handle TEXT NOT NULL CHECK (char_length(reviewer_handle) BETWEEN 2 AND 60),
  avatar_initials TEXT NOT NULL CHECK (char_length(avatar_initials) BETWEEN 1 AND 4),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  taste_score SMALLINT NOT NULL CHECK (taste_score BETWEEN 1 AND 5),
  portion_score SMALLINT NOT NULL CHECK (portion_score BETWEEN 1 AND 5),
  value_score SMALLINT NOT NULL CHECK (value_score BETWEEN 1 AND 5),
  spice_accuracy_score SMALLINT NOT NULL CHECK (spice_accuracy_score BETWEEN 1 AND 5),
  selected_tags TEXT[] NOT NULL DEFAULT '{}',
  comment TEXT NOT NULL CHECK (char_length(comment) BETWEEN 6 AND 1500),
  ordered_via TEXT NOT NULL CHECK (ordered_via IN (
    'Dine-In',
    'Direct Pickup',
    'BottomUp Direct',
    'UberEats',
    'DoorDash',
    'Menulog'
  )),
  verified_order BOOLEAN NOT NULL DEFAULT TRUE,
  helpful_count INTEGER NOT NULL DEFAULT 0 CHECK (helpful_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Phase 2: Smart Cart, Direct Zero-Commission & Delivery Partner Price Transparency
CREATE TABLE IF NOT EXISTS public.partner_listings (
  id TEXT PRIMARY KEY,
  menu_item_id TEXT NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('BottomUp Direct', 'UberEats', 'DoorDash', 'Menulog')),
  listed_price_aud NUMERIC(6,2) NOT NULL CHECK (listed_price_aud >= 0),
  service_fee_pct NUMERIC(4,2) NOT NULL DEFAULT 0 CHECK (service_fee_pct >= 0 AND service_fee_pct <= 40),
  delivery_fee_aud NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (delivery_fee_aud >= 0),
  small_order_fee_aud NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (small_order_fee_aud >= 0),
  min_basket_aud NUMERIC(6,2) NOT NULL DEFAULT 15.00 CHECK (min_basket_aud >= 0),
  estimated_eta_minutes INTEGER NOT NULL DEFAULT 30,
  deep_link_url TEXT NOT NULL CHECK (deep_link_url ~ '^https://'),
  promo_note TEXT CHECK (promo_note IS NULL OR char_length(promo_note) <= 180),
  UNIQUE (menu_item_id, platform)
);

CREATE TABLE IF NOT EXISTS public.direct_orders (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL CHECK (char_length(customer_name) BETWEEN 1 AND 80),
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('Pickup', 'Direct Delivery')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_aud NUMERIC(8,2) NOT NULL CHECK (subtotal_aud > 0),
  fee_aud NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (fee_aud >= 0),
  total_aud NUMERIC(8,2) NOT NULL CHECK (total_aud >= subtotal_aud),
  saved_vs_aggregator_aud NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (saved_vs_aggregator_aud >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Phase 3: Cook It Yourself — Social Media & YouTube Recipe Video Companion
CREATE TABLE IF NOT EXISTS public.recipe_videos (
  id TEXT PRIMARY KEY,
  canonical_dish_slug TEXT NOT NULL,
  canonical_dish_name TEXT NOT NULL,
  menu_item_id TEXT REFERENCES public.menu_items(id) ON DELETE SET NULL,
  restaurant_id TEXT REFERENCES public.restaurants(id) ON DELETE SET NULL,
  creator_name TEXT NOT NULL CHECK (char_length(creator_name) BETWEEN 1 AND 80),
  creator_handle TEXT NOT NULL CHECK (char_length(creator_handle) BETWEEN 2 AND 60),
  creator_role TEXT NOT NULL CHECK (char_length(creator_role) <= 120),
  creator_type TEXT NOT NULL CHECK (creator_type IN ('Chef', 'Home Cook', 'Foodie Creator')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 5 AND 160),
  video_url TEXT NOT NULL CHECK (video_url ~ '^https://'),
  youtube_video_id TEXT CHECK (youtube_video_id IS NULL OR youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  video_platform TEXT NOT NULL CHECK (video_platform IN ('YouTube', 'YouTube Shorts', 'Instagram Reel', 'TikTok')),
  format_badge TEXT NOT NULL CHECK (format_badge IN ('Full Masterclass', '60s Short', 'Chef Secret')),
  estimated_home_cost_per_serve_aud NUMERIC(6,2) NOT NULL DEFAULT 5.00 CHECK (estimated_home_cost_per_serve_aud BETWEEN 1.00 AND 45.00),
  australian_grocer_tip TEXT NOT NULL DEFAULT '' CHECK (char_length(australian_grocer_tip) <= 400),
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds BETWEEN 15 AND 3600),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy Weeknight', 'Weekend Project', 'Masterclass')),
  prep_time_minutes INTEGER NOT NULL DEFAULT 15 CHECK (prep_time_minutes BETWEEN 2 AND 240),
  cook_time_minutes INTEGER NOT NULL DEFAULT 30 CHECK (cook_time_minutes BETWEEN 2 AND 480),
  servings SMALLINT NOT NULL DEFAULT 4 CHECK (servings BETWEEN 1 AND 12),
  hook_line TEXT NOT NULL CHECK (char_length(hook_line) <= 300),
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps TEXT[] NOT NULL DEFAULT '{}',
  chef_secret_tip TEXT NOT NULL CHECK (char_length(chef_secret_tip) <= 400),
  video_poster_gradient TEXT NOT NULL,
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Phase 4: B2B Restaurant Owner Culinary Intelligence & Win-Back Campaigns
CREATE TABLE IF NOT EXISTS public.diagnostic_alerts (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'warning', 'opportunity')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  title TEXT NOT NULL,
  paradox_delta NUMERIC(3,1) NOT NULL,
  peer_benchmark_rating_5km NUMERIC(2,1) NOT NULL,
  peer_count_5km INTEGER NOT NULL DEFAULT 1,
  top_complaint_tags TEXT[] NOT NULL DEFAULT '{}',
  root_cause_hypothesis TEXT NOT NULL,
  recommended_fix TEXT NOT NULL,
  estimated_monthly_revenue_at_risk_aud NUMERIC(8,2) NOT NULL DEFAULT 0,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.win_back_campaigns (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  diagnostic_alert_id TEXT REFERENCES public.diagnostic_alerts(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(title) <= 180),
  chef_note TEXT NOT NULL CHECK (char_length(chef_note) BETWEEN 10 AND 600),
  voucher_type TEXT NOT NULL DEFAULT 'percentage' CHECK (voucher_type IN ('percentage', 'fixed_aud')),
  voucher_value NUMERIC(6,2) NOT NULL DEFAULT 20.00 CHECK (voucher_value > 0 AND voucher_value <= 50),
  discount_pct SMALLINT NOT NULL DEFAULT 20 CHECK (discount_pct BETWEEN 0 AND 100),
  promo_code TEXT NOT NULL CHECK (promo_code ~ '^[A-Z0-9_-]{3,24}$'),
  target_cohort_description TEXT NOT NULL,
  targeted_reviewer_count INTEGER NOT NULL DEFAULT 0 CHECK (targeted_reviewer_count >= 0),
  redemptions_count INTEGER NOT NULL DEFAULT 0 CHECK (redemptions_count >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'scheduled', 'completed')),
  launched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Indexes for Fast Dish Discovery & Geo Queries
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_restaurants_city ON public.restaurants(city);
CREATE INDEX IF NOT EXISTS idx_app_users_role ON public.app_users(role);
CREATE INDEX IF NOT EXISTS idx_app_users_managed_restaurant ON public.app_users(managed_restaurant_id) WHERE managed_restaurant_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_menu_items_canonical_slug ON public.menu_items(canonical_dish_slug);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant_id ON public.menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_dish_rating ON public.menu_items(dish_rating DESC);
CREATE INDEX IF NOT EXISTS idx_dish_reviews_menu_item_id ON public.dish_reviews(menu_item_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dish_reviews_reviewer_user_id ON public.dish_reviews(reviewer_user_id) WHERE reviewer_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_partner_listings_menu_item ON public.partner_listings(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_recipe_videos_canonical_slug ON public.recipe_videos(canonical_dish_slug);

-- ----------------------------------------------------------------------------
-- 3. Haversine Distance & 5km Dish Benchmark Functions (Pinned search_path)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.haversine_distance_km(
  lat1 DOUBLE PRECISION,
  lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lon2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = public
AS $$
  SELECT 2.0 * 6371.0 * asin(
    sqrt(
      power(sin(radians((lat2 - lat1) / 2.0)), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) *
      power(sin(radians((lon2 - lon1) / 2.0)), 2)
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.get_5km_dish_benchmarks(
  target_canonical_slug TEXT,
  origin_lat DOUBLE PRECISION,
  origin_lng DOUBLE PRECISION,
  radius_km DOUBLE PRECISION DEFAULT 5.0
)
RETURNS TABLE (
  menu_item_id TEXT,
  dish_name TEXT,
  restaurant_id TEXT,
  restaurant_name TEXT,
  suburb TEXT,
  dish_rating NUMERIC(2,1),
  venue_rating NUMERIC(2,1),
  paradox_delta NUMERIC(3,1),
  base_price_aud NUMERIC(6,2),
  distance_km NUMERIC(4,2)
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    mi.id AS menu_item_id,
    mi.name AS dish_name,
    r.id AS restaurant_id,
    r.name AS restaurant_name,
    r.suburb,
    mi.dish_rating,
    r.venue_rating,
    ROUND((mi.dish_rating - r.venue_rating)::numeric, 1) AS paradox_delta,
    mi.base_price_aud,
    ROUND(public.haversine_distance_km(origin_lat, origin_lng, r.lat, r.lng)::numeric, 2) AS distance_km
  FROM public.menu_items mi
  JOIN public.restaurants r ON r.id = mi.restaurant_id
  WHERE mi.canonical_dish_slug = target_canonical_slug
    AND public.haversine_distance_km(origin_lat, origin_lng, r.lat, r.lng) <= radius_km
  ORDER BY mi.dish_rating DESC, distance_km ASC;
$$;

-- ----------------------------------------------------------------------------
-- 4. Automatic Dish Aggregate Trigger (SECURITY DEFINER + Pinned search_path)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.recalculate_menu_item_aggregates()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_item_id TEXT;
BEGIN
  target_item_id := COALESCE(NEW.menu_item_id, OLD.menu_item_id);

  UPDATE public.menu_items mi
  SET
    dish_rating = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 1)
      FROM public.dish_reviews
      WHERE menu_item_id = target_item_id
    ), 0.0),
    review_count = (
      SELECT COUNT(*)
      FROM public.dish_reviews
      WHERE menu_item_id = target_item_id
    ),
    taste_avg = COALESCE((
      SELECT ROUND(AVG(taste_score)::numeric, 1)
      FROM public.dish_reviews
      WHERE menu_item_id = target_item_id
    ), 0.0),
    portion_avg = COALESCE((
      SELECT ROUND(AVG(portion_score)::numeric, 1)
      FROM public.dish_reviews
      WHERE menu_item_id = target_item_id
    ), 0.0),
    value_avg = COALESCE((
      SELECT ROUND(AVG(value_score)::numeric, 1)
      FROM public.dish_reviews
      WHERE menu_item_id = target_item_id
    ), 0.0),
    spice_accuracy_avg = COALESCE((
      SELECT ROUND(AVG(spice_accuracy_score)::numeric, 1)
      FROM public.dish_reviews
      WHERE menu_item_id = target_item_id
    ), 0.0)
  WHERE mi.id = target_item_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_menu_item_aggregates ON public.dish_reviews;
CREATE TRIGGER trg_recalculate_menu_item_aggregates
AFTER INSERT OR UPDATE OR DELETE ON public.dish_reviews
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_menu_item_aggregates();

-- ----------------------------------------------------------------------------
-- 5. Least-Privilege Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dish_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.win_back_campaigns ENABLE ROW LEVEL SECURITY;

-- Public read access for discovery catalog & verified chef upgrades
CREATE POLICY "Public read restaurants"
  ON public.restaurants FOR SELECT USING (true);

CREATE POLICY "Public read menu_items"
  ON public.menu_items FOR SELECT USING (true);

CREATE POLICY "Public read dish_reviews"
  ON public.dish_reviews FOR SELECT USING (true);

CREATE POLICY "Public read partner_listings"
  ON public.partner_listings FOR SELECT USING (true);

CREATE POLICY "Public read approved recipe_videos"
  ON public.recipe_videos FOR SELECT USING (status = 'approved');

CREATE POLICY "Public read diagnostic_alerts"
  ON public.diagnostic_alerts FOR SELECT USING (true);

CREATE POLICY "Public read win_back_campaigns"
  ON public.win_back_campaigns FOR SELECT USING (true);

-- Bounded public diner submissions (subject to table CHECK constraints & server rate limits)
CREATE POLICY "Bounded insert dish_reviews"
  ON public.dish_reviews FOR INSERT
  WITH CHECK (
    rating BETWEEN 1 AND 5
    AND taste_score BETWEEN 1 AND 5
    AND portion_score BETWEEN 1 AND 5
    AND value_score BETWEEN 1 AND 5
    AND spice_accuracy_score BETWEEN 1 AND 5
    AND char_length(comment) BETWEEN 6 AND 1500
    AND char_length(reviewer_name) BETWEEN 1 AND 80
    AND helpful_count <= 1
  );

CREATE POLICY "Bounded insert direct_orders"
  ON public.direct_orders FOR INSERT
  WITH CHECK (
    subtotal_aud > 0
    AND total_aud >= subtotal_aud
    AND char_length(customer_name) BETWEEN 1 AND 80
  );

CREATE POLICY "Bounded insert recipe_videos"
  ON public.recipe_videos FOR INSERT
  WITH CHECK (
    video_url ~ '^https://'
    AND char_length(title) BETWEEN 5 AND 160
    AND likes_count <= 1
  );

-- Privileged mutations restricted strictly to server-verified service_role
CREATE POLICY "Service role manage app_users"
  ON public.app_users FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role manage restaurants"
  ON public.restaurants FOR UPDATE
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role manage menu_items"
  ON public.menu_items FOR UPDATE
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role manage partner_listings"
  ON public.partner_listings FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role read direct_orders"
  ON public.direct_orders FOR SELECT
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role update recipe_videos"
  ON public.recipe_videos FOR UPDATE
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role update diagnostic_alerts"
  ON public.diagnostic_alerts FOR UPDATE
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role manage win_back_campaigns"
  ON public.win_back_campaigns FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
