-- ============================================================================
-- BottomUp Migration 002 — Role-Based Auth, Seed Users & Hardened Server RLS
-- Non-Destructive Incremental Migration (Safe & Idempotent for Live Databases)
-- ============================================================================
BEGIN;

-- 1. Application Users Table (Strict Diner vs Restaurant Owner Separation)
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
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  bio TEXT CHECK (bio IS NULL OR char_length(bio) <= 280),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT app_users_role_restaurant_check CHECK (
    (role = 'diner' AND managed_restaurant_id IS NULL)
    OR (role = 'restaurant_owner' AND managed_restaurant_id IS NOT NULL)
  )
);

ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_app_users_role
  ON public.app_users(role);

CREATE INDEX IF NOT EXISTS idx_app_users_managed_restaurant
  ON public.app_users(managed_restaurant_id)
  WHERE managed_restaurant_id IS NOT NULL;

-- 2. Strict Server-Only Privilege & Forced RLS on public.app_users
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_users FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.app_users TO service_role;

DROP POLICY IF EXISTS "Service role manage app_users" ON public.app_users;
CREATE POLICY "Service role manage app_users"
  ON public.app_users FOR ALL
  TO service_role
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- 3. Lock Down Legacy v1 Public/Anon Policies (Enforce Server-Verified RBAC)
DROP POLICY IF EXISTS "Public read diagnostic_alerts" ON public.diagnostic_alerts;
DROP POLICY IF EXISTS "Public read win_back_campaigns" ON public.win_back_campaigns;
DROP POLICY IF EXISTS "Bounded insert dish_reviews" ON public.dish_reviews;
DROP POLICY IF EXISTS "Bounded insert direct_orders" ON public.direct_orders;
DROP POLICY IF EXISTS "Bounded insert recipe_videos" ON public.recipe_videos;

DROP POLICY IF EXISTS "Service role update diagnostic_alerts" ON public.diagnostic_alerts;
DROP POLICY IF EXISTS "Service role manage diagnostic_alerts" ON public.diagnostic_alerts;
CREATE POLICY "Service role manage diagnostic_alerts"
  ON public.diagnostic_alerts FOR ALL
  TO service_role
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role manage win_back_campaigns" ON public.win_back_campaigns;
CREATE POLICY "Service role manage win_back_campaigns"
  ON public.win_back_campaigns FOR ALL
  TO service_role
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role insert dish_reviews" ON public.dish_reviews;
CREATE POLICY "Service role insert dish_reviews"
  ON public.dish_reviews FOR INSERT
  TO service_role
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role read direct_orders" ON public.direct_orders;
DROP POLICY IF EXISTS "Service role manage direct_orders" ON public.direct_orders;
CREATE POLICY "Service role manage direct_orders"
  ON public.direct_orders FOR ALL
  TO service_role
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role insert recipe_videos" ON public.recipe_videos;
CREATE POLICY "Service role insert recipe_videos"
  ON public.recipe_videos FOR INSERT
  TO service_role
  WITH CHECK (auth.role() = 'service_role');

-- 4. Non-Destructive Reviewer Attribution Column on public.dish_reviews
ALTER TABLE public.dish_reviews
  ADD COLUMN IF NOT EXISTS reviewer_user_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_dish_reviews_reviewer_user_id
  ON public.dish_reviews(reviewer_user_id)
  WHERE reviewer_user_id IS NOT NULL;

-- 5. Deterministic Seed Accounts (Password: BottomUp2026! — scrypt N=16384, r=8, p=1)
INSERT INTO public.app_users (
  id, username, email, display_name, handle, avatar_initials,
  password_hash, role, home_city, managed_restaurant_id, is_active, bio, created_at
) VALUES
  (
    'dummy_diner_1',
    'dummy_diner_1',
    'maya.lin@bottomup.com.au',
    'Maya Lin',
    '@maya_melb',
    'ML',
    'scrypt:16384:8:1:3b989e78b16b03254ea018302896b155:f74a15c52530b009bedff1b1c14b9e5940996ab1db381a8e1c77bf0e6dab9194de044828dbc52d55b23bdc23c29e426694e27678b31e08d5becd0ca5fd90358d',
    'diner',
    'Melbourne',
    NULL,
    TRUE,
    'Carlton & CBD spice hunter tracking Melbourne''s best slow-cooked bowls.',
    '2026-11-01T00:00:00.000Z'
  ),
  (
    'dummy_diner_2',
    'dummy_diner_2',
    'liam.patel@bottomup.com.au',
    'Liam Patel',
    '@liam_syd',
    'LP',
    'scrypt:16384:8:1:d319b5d1782e04aba5622f943d45e675:b68ccdfd518be8dc62c3491e2af55e92b19d7e3f424efcad607c2b1af16691e83de6db4966f2c2557006a9d16178bae0bc7a52db551c63e9405c9acfff4748fc',
    'diner',
    'Sydney',
    NULL,
    TRUE,
    'Inner-Sydney regular comparing Surry Hills, Glebe & Newtown plates.',
    '2026-11-01T00:05:00.000Z'
  ),
  (
    'dummy_restaurant_1',
    'dummy_restaurant_1',
    'kabir@crownspice.com.au',
    'Chef Kabir — Crown St Spice Room',
    '@crown_spice_owner',
    'CK',
    'scrypt:16384:8:1:53c16aa4291a13def2aadd7a0805fadb:3f322081f795559cce96f1f7d9b006c7e4296a2851ae7d884046580def3da72af258ad0e943338df186bc071062fb83b4683240d586c76516f74b1302b3a8e69',
    'restaurant_owner',
    'Sydney',
    'rest-crown-spice',
    TRUE,
    'Owner & Executive Chef at Crown St Spice Room, Surry Hills NSW.',
    '2026-11-01T00:10:00.000Z'
  ),
  (
    'dummy_restaurant_2',
    'dummy_restaurant_2',
    'devika@flinderspavilion.com.au',
    'Chef Devika — Flinders Lane Pavilion',
    '@flinders_pavilion',
    'CD',
    'scrypt:16384:8:1:0655f8743369fd4927bb18f39bd9e390:393050badaf1708e651b9695c499a9072478c4b769b7ecc759a4371ec476785137cd26155b11a68a973c5b1185d0c811fa56952918a1962796107fdc17d9b375',
    'restaurant_owner',
    'Melbourne',
    'rest-flinders-pavilion',
    TRUE,
    'Culinary Director at Flinders Lane Pavilion, Melbourne CBD VIC.',
    '2026-11-01T00:15:00.000Z'
  ),
  (
    'dummy_restaurant_3',
    'dummy_restaurant_3',
    'rohan@oxfordmoderne.com.au',
    'Chef Rohan — Oxford Moderne Indian',
    '@oxford_moderne',
    'CR',
    'scrypt:16384:8:1:03f02e6e840825ca06ddc4a458956a6b:25c0536f7b90b954bab7bcd44b77adb1453cc2096a4a9b99a1c5c436f0c8f75e3bc80f898077184bc03fbaac027544cd3dc99135516ff41c9a6cd52bbff5df9e',
    'restaurant_owner',
    'Sydney',
    'rest-oxford-moderne',
    TRUE,
    'Chef-Partner at Oxford Moderne Indian, Darlinghurst NSW.',
    '2026-11-01T00:20:00.000Z'
  )
ON CONFLICT DO NOTHING;

COMMIT;
